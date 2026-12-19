import { locationApi } from './api';
import type { ReverseGeocodeResult } from '../types/models';

export type GpsErrorStatus =
  | 'unsupported'
  | 'insecure_context'
  | 'permission_denied'
  | 'unavailable'
  | 'timeout';

export type GpsLocationResult =
  | {
      ok: true;
      latitude: number;
      longitude: number;
      accuracyMeters?: number;
    }
  | {
      ok: false;
      status: GpsErrorStatus;
      title: string;
      message: string;
    };

/**
 * Requests the resident's real current device GPS coordinates using the browser Geolocation API.
 * Never returns hardcoded, fallback, or IP-derived coordinates.
 */
export async function requestDeviceGpsLocation(): Promise<GpsLocationResult> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      ok: false,
      status: 'unsupported',
      title: 'GPS Unsupported',
      message: 'Location services are not available in this environment. You can place the pin manually on the map.',
    };
  }

  if (!('geolocation' in navigator) || !navigator.geolocation) {
    return {
      ok: false,
      status: 'unsupported',
      title: 'GPS Unsupported',
      message: 'This browser does not support GPS geolocation. Please place the pin manually on the map.',
    };
  }

  // Geolocation requires a secure context (HTTPS or localhost) in modern browsers
  if (window.isSecureContext === false) {
    return {
      ok: false,
      status: 'insecure_context',
      title: 'Secure Connection Required',
      message:
        'Browser location access requires HTTPS (or localhost). Open Fixit over HTTPS to use GPS, or place the pin manually on the map.',
    };
  }

  // Check current permission state if Permissions API is supported (never loops)
  if (navigator.permissions?.query) {
    try {
      const perm = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
      if (perm.state === 'denied') {
        return {
          ok: false,
          status: 'permission_denied',
          title: 'Location Permission Denied',
          message:
            'Location permission is required to use GPS. Please allow location access in your browser site settings and try again, or place the pin manually on the map.',
        };
      }
    } catch {
      // Some browsers throw for permissions.query({ name: 'geolocation' }); proceed to getCurrentPosition
    }
  }

  return new Promise<GpsLocationResult>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
          resolve({
            ok: false,
            status: 'unavailable',
            title: 'Location Unavailable',
            message: 'The device returned invalid GPS coordinates. Please retry or select a location manually on the map.',
          });
          return;
        }

        resolve({
          ok: true,
          latitude: lat,
          longitude: lng,
          accuracyMeters: Number.isFinite(position.coords.accuracy)
            ? Math.round(position.coords.accuracy)
            : undefined,
        });
      },
      (error) => {
        switch (error.code) {
          case error.PERMISSION_DENIED:
            resolve({
              ok: false,
              status: 'permission_denied',
              title: 'Location Permission Denied',
              message:
                'Location permission is required to use GPS. Allow location access in your browser and retry, or click the map to place the pin manually.',
            });
            break;
          case error.POSITION_UNAVAILABLE:
            resolve({
              ok: false,
              status: 'unavailable',
              title: 'Location Service Unavailable',
              message:
                'Your device could not determine its location. Ensure device location services / GPS are enabled, then retry or place the pin manually on the map.',
            });
            break;
          case error.TIMEOUT:
            resolve({
              ok: false,
              status: 'timeout',
              title: 'Location Request Timed Out',
              message:
                'Detecting your GPS location took too long. Check that GPS / location services are enabled and click Use My GPS to retry, or place the pin manually.',
            });
            break;
          default:
            resolve({
              ok: false,
              status: 'unavailable',
              title: 'Location Service Unavailable',
              message:
                'Unable to access your device location right now. You can retry or place the pin manually on the map.',
            });
            break;
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  });
}

function formatAddressParts(parts: Array<string | null | undefined>, fallback?: string | null): string | null {
  const unique: string[] = [];
  for (const raw of parts) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    if (!unique.some((p) => p.toLowerCase() === trimmed.toLowerCase())) {
      unique.push(trimmed);
    }
  }
  if (unique.length > 0) {
    return unique.join(', ').slice(0, 300);
  }
  return fallback?.trim() ? fallback.trim().slice(0, 300) : null;
}

async function reverseGeocodeViaNominatim(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<ReverseGeocodeResult | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}&addressdetails=1&zoom=18&accept-language=en`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    error?: string;
    name?: string;
    display_name?: string;
    address?: Record<string, string | undefined>;
  };
  if (data.error) return null;

  const a = data.address ?? {};
  const houseNumber = a.house_number;
  const road = a.road || a.pedestrian || a.footway || a.path || a.residential || a.street || a.highway;
  const suburb = a.suburb || a.neighbourhood || a.quarter || a.city_district || a.hamlet;
  const cityOrTown = a.city || a.town || a.village || a.municipality || a.county;
  const province = a.state || a.province || a.region;
  const landmark =
    a.amenity || a.building || a.shop || a.leisure || a.tourism || a.historic || a.office ||
    (data.name && data.name !== road && data.name !== suburb && data.name !== cityOrTown ? data.name : undefined);

  const streetAddress = houseNumber && road ? `${houseNumber} ${road}` : road || null;
  const formattedAddress = formatAddressParts(
    [streetAddress, landmark, suburb, cityOrTown, !streetAddress && !suburb && !cityOrTown ? province : undefined],
    data.display_name
  );

  if (!formattedAddress) return null;

  return {
    latitude: lat,
    longitude: lng,
    formattedAddress,
    streetAddress,
    suburb: suburb ?? null,
    cityOrTown: cityOrTown ?? null,
    province: province ?? null,
    postalCode: a.postcode ?? null,
    country: a.country ?? null,
    landmark: landmark ?? null,
    provider: 'OpenStreetMap Nominatim',
    resolved: true,
  };
}

async function reverseGeocodeViaPhoton(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<ReverseGeocodeResult | null> {
  const url = `https://photon.komoot.io/reverse?lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}&lang=en`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    features?: Array<{
      properties?: {
        housenumber?: string;
        street?: string;
        name?: string;
        district?: string;
        locality?: string;
        city?: string;
        county?: string;
        state?: string;
        postcode?: string;
        country?: string;
      };
    }>;
  };

  const props = data.features?.[0]?.properties;
  if (!props) return null;

  const road = props.street;
  const suburb = props.district || props.locality;
  const cityOrTown = props.city || props.county;
  const landmark =
    props.name && props.name !== road && props.name !== suburb && props.name !== cityOrTown
      ? props.name
      : undefined;
  const streetAddress = props.housenumber && road ? `${props.housenumber} ${road}` : road || null;
  const formattedAddress = formatAddressParts(
    [streetAddress, landmark, suburb, cityOrTown, !streetAddress && !suburb && !cityOrTown ? props.state : undefined],
    props.name
  );

  if (!formattedAddress) return null;

  return {
    latitude: lat,
    longitude: lng,
    formattedAddress,
    streetAddress,
    suburb: suburb ?? null,
    cityOrTown: cityOrTown ?? null,
    province: props.state ?? null,
    postalCode: props.postcode ?? null,
    country: props.country ?? null,
    landmark: landmark ?? null,
    provider: 'OpenStreetMap Photon',
    resolved: true,
  };
}

/**
 * Resolves real street address / landmark from coordinates.
 * Tries the Fixit backend reverse-geocoding endpoint first, then falls back to
 * OpenStreetMap Nominatim and Photon if the backend endpoint is unavailable.
 * Never fabricates an address.
 */
export async function reverseGeocodeCoordinates(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<ReverseGeocodeResult> {
  try {
    const backendResult = await locationApi.reverseGeocode(lat, lng, signal);
    if (backendResult.resolved && backendResult.formattedAddress) {
      return backendResult;
    }
  } catch (err) {
    if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
      throw err;
    }
    // Fall through to direct OpenStreetMap providers if backend route is unavailable
  }

  try {
    const nominatim = await reverseGeocodeViaNominatim(lat, lng, signal);
    if (nominatim) return nominatim;
  } catch (err) {
    if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
      throw err;
    }
  }

  const photon = await reverseGeocodeViaPhoton(lat, lng, signal);
  if (photon) return photon;

  return {
    latitude: lat,
    longitude: lng,
    formattedAddress: null,
    streetAddress: null,
    suburb: null,
    cityOrTown: null,
    province: null,
    postalCode: null,
    country: null,
    landmark: null,
    provider: 'OpenStreetMap',
    resolved: false,
  };
}
