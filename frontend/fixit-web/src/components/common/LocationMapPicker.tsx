import React, { useEffect, useRef } from 'react';

interface LeafletLatLng {
  lat: number;
  lng: number;
}

interface LeafletDraggableMarker {
  setLatLng: (coords: [number, number]) => void;
  getLatLng: () => LeafletLatLng;
  on: (event: string, fn: () => void) => LeafletDraggableMarker;
  addTo: (map: LeafletPickerMap) => LeafletDraggableMarker;
  remove: () => void;
}

interface LeafletCircle {
  setLatLng: (coords: [number, number]) => void;
  setRadius: (radius: number) => void;
  addTo: (map: LeafletPickerMap) => LeafletCircle;
  remove: () => void;
}

interface LeafletPickerMap {
  setView: (center: [number, number], zoom: number) => LeafletPickerMap;
  getZoom: () => number;
  on: (event: string, fn: (e: { latlng: LeafletLatLng }) => void) => void;
  remove: () => void;
}

interface LeafletPickerGlobal {
  map: (element: HTMLElement) => LeafletPickerMap;
  tileLayer: (url: string, options: Record<string, unknown>) => { addTo: (map: LeafletPickerMap) => void };
  marker: (coords: [number, number], options?: Record<string, unknown>) => LeafletDraggableMarker;
  circle: (coords: [number, number], options?: Record<string, unknown>) => LeafletCircle;
}

// Neutral South Africa country-level viewport used ONLY when no pin has been selected yet.
// No marker is placed at these coordinates and they are never stored or submitted as a location.
const NEUTRAL_OVERVIEW_CENTER: [number, number] = [-28.5, 24.5];
const NEUTRAL_OVERVIEW_ZOOM = 5;

export const LocationMapPicker: React.FC<{
  latitude: number | null;
  longitude: number | null;
  accuracyMeters?: number;
  interactive?: boolean;
  onChange?: (lat: number, lng: number) => void;
  className?: string;
}> = ({
  latitude,
  longitude,
  accuracyMeters,
  interactive = true,
  onChange,
  className = 'location-map-canvas',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletPickerMap | null>(null);
  const markerRef = useRef<LeafletDraggableMarker | null>(null);
  const accuracyCircleRef = useRef<LeafletCircle | null>(null);
  const onChangeRef = useRef(onChange);

  const hasValidCoords =
    latitude !== null &&
    longitude !== null &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const ensureMarker = (
    L: LeafletPickerGlobal,
    map: LeafletPickerMap,
    lat: number,
    lng: number
  ) => {
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
      return;
    }

    const marker = L.marker([lat, lng], { draggable: interactive }).addTo(map);
    if (interactive) {
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onChangeRef.current?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });
    }
    markerRef.current = marker;
  };

  useEffect(() => {
    const L = (window as unknown as { L?: LeafletPickerGlobal }).L;
    if (!containerRef.current || !L) return;

    const initialCenter: [number, number] = hasValidCoords
      ? [latitude as number, longitude as number]
      : NEUTRAL_OVERVIEW_CENTER;
    const initialZoom = hasValidCoords ? 16 : NEUTRAL_OVERVIEW_ZOOM;

    const map = L.map(containerRef.current).setView(initialCenter, initialZoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    if (hasValidCoords) {
      ensureMarker(L, map, latitude as number, longitude as number);
    }

    if (interactive) {
      map.on('click', (e) => {
        const clickedLat = Number(e.latlng.lat.toFixed(6));
        const clickedLng = Number(e.latlng.lng.toFixed(6));
        ensureMarker(L, map, clickedLat, clickedLng);
        onChangeRef.current?.(clickedLat, clickedLng);
      });
    }

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      accuracyCircleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive]);

  useEffect(() => {
    const L = (window as unknown as { L?: LeafletPickerGlobal }).L;
    const map = mapRef.current;
    if (!map || !L) return;

    if (!hasValidCoords) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }
      map.setView(NEUTRAL_OVERVIEW_CENTER, NEUTRAL_OVERVIEW_ZOOM);
      return;
    }

    const lat = latitude as number;
    const lng = longitude as number;
    ensureMarker(L, map, lat, lng);

    const currentZoom = map.getZoom();
    map.setView([lat, lng], currentZoom < 14 ? 16 : currentZoom);

    if (accuracyMeters && accuracyMeters > 0 && accuracyMeters <= 2000) {
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.setLatLng([lat, lng]);
        accuracyCircleRef.current.setRadius(accuracyMeters);
      } else {
        accuracyCircleRef.current = L.circle([lat, lng], {
          radius: accuracyMeters,
          color: '#E88B32',
          fillColor: '#E88B32',
          fillOpacity: 0.12,
          weight: 1,
        }).addTo(map);
      }
    } else if (accuracyCircleRef.current) {
      accuracyCircleRef.current.remove();
      accuracyCircleRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latitude, longitude, accuracyMeters, hasValidCoords]);

  return (
    <div className="position-relative">
      <div ref={containerRef} className={className} />
      {interactive && !hasValidCoords && (
        <div
          className="position-absolute bottom-0 start-50 translate-middle-x mb-2 px-3 py-1 rounded-pill shadow-sm small fw-medium"
          style={{
            backgroundColor: 'rgba(37, 43, 43, 0.88)',
            color: '#F7F7F4',
            zIndex: 450,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <i className="bi bi-geo-alt me-1" style={{ color: '#E88B32' }} />
          Click Use My GPS or click the map to place a pin
        </div>
      )}
    </div>
  );
};
