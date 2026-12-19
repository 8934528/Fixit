import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { categoriesApi, reportsApi } from '../../services/api';
import { requestDeviceGpsLocation } from '../../services/locationService';
import { useReverseGeocode } from '../../hooks/useReverseGeocode';
import type {
  Category,
  MapReportMarker,
  ReportPriority,
  ReportStatus,
} from '../../types/models';
import { ActionButton, PaginationBar, PriorityBadge, StatusBadge } from '../../components/common/CommonUi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

interface LeafletLatLng {
  lat: number;
  lng: number;
}

interface LeafletCircleMarker {
  on: (event: string, fn: () => void) => LeafletCircleMarker;
  bindTooltip: (content: string) => LeafletCircleMarker;
}

interface LeafletPinMarker {
  setLatLng: (coords: [number, number]) => void;
  getLatLng: () => LeafletLatLng;
  on: (event: string, fn: () => void) => LeafletPinMarker;
  bindTooltip: (content: string) => LeafletPinMarker;
  addTo: (map: LeafletMapInstance) => LeafletPinMarker;
  remove: () => void;
}

interface LeafletCircle {
  setLatLng: (coords: [number, number]) => void;
  setRadius: (radius: number) => void;
  addTo: (map: LeafletMapInstance) => LeafletCircle;
  remove: () => void;
}

interface LeafletLayerGroup {
  clearLayers: () => void;
  addLayer: (layer: LeafletCircleMarker) => void;
  addTo: (map: LeafletMapInstance) => LeafletLayerGroup;
}

interface LeafletMapInstance {
  setView: (center: [number, number], zoom: number) => LeafletMapInstance;
  getZoom: () => number;
  fitBounds: (bounds: [number, number][], options?: Record<string, unknown>) => void;
  on: (event: string, fn: (e: { latlng: LeafletLatLng }) => void) => void;
  remove: () => void;
}

interface LeafletGlobal {
  map: (element: HTMLElement) => LeafletMapInstance;
  tileLayer: (url: string, options: Record<string, unknown>) => { addTo: (map: LeafletMapInstance) => void };
  layerGroup: () => LeafletLayerGroup;
  circleMarker: (coords: [number, number], options: Record<string, unknown>) => LeafletCircleMarker;
  marker: (coords: [number, number], options?: Record<string, unknown>) => LeafletPinMarker;
  circle: (coords: [number, number], options?: Record<string, unknown>) => LeafletCircle;
}

declare global {
  interface Window {
    L?: LeafletGlobal;
  }
}

const MAP_LIST_PAGE_SIZE = 8;
// Neutral South Africa overview used only when neither GPS nor markers have positioned the map yet
const NEUTRAL_OVERVIEW_CENTER: [number, number] = [-28.5, 24.5];
const NEUTRAL_OVERVIEW_ZOOM = 5;

export const ReportMapPage: React.FC = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const isStaffOrAdmin = hasRole('Administrator', 'MunicipalStaff');
  const isWorkerOnly = !isStaffOrAdmin && hasRole('MaintenanceWorker');
  const isResident = hasRole('Resident') && !isStaffOrAdmin && !isWorkerOnly;

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<LeafletMapInstance | null>(null);
  const markersLayerRef = useRef<LeafletLayerGroup | null>(null);
  const userPinRef = useRef<LeafletPinMarker | null>(null);
  const accuracyCircleRef = useRef<LeafletCircle | null>(null);
  const hasFittedInitialMarkersRef = useRef(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [markers, setMarkers] = useState<MapReportMarker[]>([]);
  const [selectedMarker, setSelectedMarker] = useState<MapReportMarker | null>(null);
  const [pageNumber, setPageNumber] = useState(1);

  const [status, setStatus] = useState<ReportStatus | ''>('');
  const [categoryId, setCategoryId] = useState('');
  const [priority, setPriority] = useState<ReportPriority | ''>('');
  const [areaOrWard, setAreaOrWard] = useState('');

  // Interactive pin & real GPS location state (never initialized with fake coordinates)
  const [pinLatitude, setPinLatitude] = useState<number | null>(null);
  const [pinLongitude, setPinLongitude] = useState<number | null>(null);
  const [pinAccuracyMeters, setPinAccuracyMeters] = useState<number | undefined>(undefined);
  const [pinAddress, setPinAddress] = useState('');
  const [pinSuburb, setPinSuburb] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsFeedback, setGpsFeedback] = useState<{ title: string; message: string; canRetry: boolean } | null>(null);

  const reverseGeocode = useReverseGeocode((result) => {
    if (result.formattedAddress) {
      setPinAddress(result.formattedAddress);
    }
    if (result.suburb) {
      setPinSuburb(result.suburb);
    }
  });

  const placeOrMovePinRef = useRef<(lat: number, lng: number, immediate: boolean, accuracy?: number) => void>(
    () => {}
  );

  const placeOrMovePin = useCallback(
    (lat: number, lng: number, immediate: boolean, accuracy?: number) => {
      const roundedLat = Number(lat.toFixed(6));
      const roundedLng = Number(lng.toFixed(6));
      setPinLatitude(roundedLat);
      setPinLongitude(roundedLng);
      setPinAccuracyMeters(accuracy);
      setPinAddress('');
      setPinSuburb('');
      setGpsFeedback(null);
      reverseGeocode.trigger(roundedLat, roundedLng, { immediate });
    },
    [reverseGeocode]
  );

  useEffect(() => {
    placeOrMovePinRef.current = placeOrMovePin;
  }, [placeOrMovePin]);

  useEffect(() => {
    categoriesApi
      .getAll(false)
      .then((list) => setCategories([...list].sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => {});
  }, []);

  const loadMarkers = useCallback(() => {
    reportsApi
      .getMapMarkers({
        status: status || undefined,
        categoryId: categoryId || undefined,
        priority: priority || undefined,
        areaOrWard: areaOrWard.trim() || undefined,
      })
      .then((list) => {
        setMarkers(list);
        setPageNumber(1);
        if (list.length > 0) {
          setSelectedMarker((prev) => prev ?? list[0]);
        }
      })
      .catch((err) =>
        showToast('Map Error', err instanceof Error ? err.message : 'Failed to load map markers', 'error')
      );
  }, [areaOrWard, categoryId, priority, showToast, status]);

  useEffect(() => {
    loadMarkers();
  }, [loadMarkers]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || !window.L || mapInstanceRef.current) return;

    const L = window.L;
    const map = L.map(mapContainerRef.current).setView(NEUTRAL_OVERVIEW_CENTER, NEUTRAL_OVERVIEW_ZOOM);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e) => {
      placeOrMovePinRef.current(e.latlng.lat, e.latlng.lng, false, undefined);
    });

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      userPinRef.current = null;
      accuracyCircleRef.current = null;
    };
  }, []);

  // Render report markers without reverting the user's pin or viewport
  useEffect(() => {
    const L = window.L;
    const layer = markersLayerRef.current;
    const map = mapInstanceRef.current;
    if (!L || !layer || !map) return;

    layer.clearLayers();

    markers.forEach((m) => {
      const isResolved = m.status === 'Resolved';
      const isCriticalOrHigh = m.priority === 'Critical' || m.priority === 'High';

      const marker = L.circleMarker([m.latitude, m.longitude], {
        radius: isCriticalOrHigh ? 10 : 8,
        fillColor: isResolved ? '#252B2B' : '#E88B32',
        color: '#252B2B',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9,
      });

      marker.on('click', () => {
        setSelectedMarker(m);
      });

      marker.bindTooltip(`${m.referenceNumber}: ${m.title}`);
      layer.addLayer(marker);
    });

    // Only fit to loaded markers once on initial load if the user hasn't placed a GPS/manual pin
    if (!hasFittedInitialMarkersRef.current && markers.length > 0 && pinLatitude === null && pinLongitude === null) {
      hasFittedInitialMarkersRef.current = true;
      if (markers.length === 1) {
        map.setView([markers[0].latitude, markers[0].longitude], 14);
      } else {
        map.fitBounds(
          markers.map((m) => [m.latitude, m.longitude] as [number, number]),
          { padding: [32, 32], maxZoom: 15 }
        );
      }
    }
  }, [markers, pinLatitude, pinLongitude]);

  // Synchronize interactive user pin & accuracy ring with map
  useEffect(() => {
    const L = window.L;
    const map = mapInstanceRef.current;
    if (!L || !map) return;

    if (pinLatitude === null || pinLongitude === null) {
      if (userPinRef.current) {
        userPinRef.current.remove();
        userPinRef.current = null;
      }
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }
      return;
    }

    if (userPinRef.current) {
      userPinRef.current.setLatLng([pinLatitude, pinLongitude]);
    } else {
      const pin = L.marker([pinLatitude, pinLongitude], { draggable: true }).addTo(map);
      pin.bindTooltip('Selected location pin (drag to adjust)');
      pin.on('dragend', () => {
        const pos = pin.getLatLng();
        placeOrMovePinRef.current(pos.lat, pos.lng, false, undefined);
      });
      userPinRef.current = pin;
    }

    const currentZoom = map.getZoom();
    map.setView([pinLatitude, pinLongitude], currentZoom < 14 ? 16 : currentZoom);

    if (pinAccuracyMeters && pinAccuracyMeters > 0 && pinAccuracyMeters <= 2000) {
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.setLatLng([pinLatitude, pinLongitude]);
        accuracyCircleRef.current.setRadius(pinAccuracyMeters);
      } else {
        accuracyCircleRef.current = L.circle([pinLatitude, pinLongitude], {
          radius: pinAccuracyMeters,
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
  }, [pinLatitude, pinLongitude, pinAccuracyMeters]);

  const handleUseMyGps = async () => {
    setGpsLoading(true);
    setGpsFeedback(null);
    try {
      const result = await requestDeviceGpsLocation();
      if (result.ok) {
        placeOrMovePin(result.latitude, result.longitude, true, result.accuracyMeters);
        showToast('GPS Location Detected', 'Map centered on your real current location.', 'success');
        return;
      }

      setGpsFeedback({
        title: result.title,
        message: result.message,
        canRetry:
          result.status === 'timeout' ||
          result.status === 'unavailable' ||
          result.status === 'permission_denied',
      });
      showToast(result.title, result.message, result.status === 'permission_denied' ? 'error' : 'info');
    } finally {
      setGpsLoading(false);
    }
  };

  const handleReportAtPin = () => {
    if (pinLatitude === null || pinLongitude === null) return;
    navigate('/resident/report', {
      state: {
        latitude: pinLatitude,
        longitude: pinLongitude,
        addressDescription: pinAddress,
        areaOrWard: pinSuburb,
      },
    });
  };

  const totalPages = Math.max(1, Math.ceil(markers.length / MAP_LIST_PAGE_SIZE));
  const safePage = Math.min(pageNumber, totalPages);
  const pagedMarkers = markers.slice(
    (safePage - 1) * MAP_LIST_PAGE_SIZE,
    safePage * MAP_LIST_PAGE_SIZE
  );

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="mb-1">
            {isWorkerOnly ? 'Assigned Task Locations Map' : 'Interactive Community Report Map'}
          </h1>
          <p className="text-muted small mb-0">
            {isWorkerOnly
              ? 'Geographical locations of maintenance tasks assigned to you and your team.'
              : 'Click Use My GPS or click anywhere on the map to place a pin and detect its street address.'}
          </p>
        </div>
        <ActionButton
          variant="outline"
          size="sm"
          icon="bi-crosshair"
          loading={gpsLoading}
          loadingLabel="Detecting GPS..."
          onClick={() => void handleUseMyGps()}
        >
          Use My GPS
        </ActionButton>
      </div>

      {gpsFeedback && (
        <div className="alert alert-warning py-2 px-3 small d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <div>
            <strong>{gpsFeedback.title}:</strong> {gpsFeedback.message}
          </div>
          {gpsFeedback.canRetry && (
            <button
              type="button"
              className="btn btn-sm btn-outline-charcoal"
              onClick={() => void handleUseMyGps()}
            >
              <i className="bi bi-arrow-clockwise me-1" /> Retry GPS
            </button>
          )}
        </div>
      )}

      {/* Map Filter Bar */}
      <div className="card mb-3">
        <div className="card-body py-2">
          <div className="row g-2 align-items-center">
            <div className="col-sm-6 col-md-3">
              <select
                className="form-select form-select-sm"
                value={status}
                onChange={(e) => setStatus(e.target.value as ReportStatus | '')}
              >
                <option value="">All Statuses</option>
                {!isWorkerOnly && <option value="Submitted">Submitted</option>}
                {!isWorkerOnly && <option value="Verified">Verified</option>}
                <option value="Assigned">Assigned</option>
                <option value="InProgress">In Progress</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>
            <div className="col-sm-6 col-md-3">
              <select
                className="form-select form-select-sm"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-sm-6 col-md-2">
              <select
                className="form-select form-select-sm"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ReportPriority | '')}
              >
                <option value="">All Priorities</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <div className="col-sm-6 col-md-3">
              <input
                type="text"
                className="form-control form-control-sm"
                value={areaOrWard}
                onChange={(e) => setAreaOrWard(e.target.value)}
                placeholder="Ward or Area filter..."
              />
            </div>
            <div className="col-md-1">
              <button
                type="button"
                className="btn btn-sm btn-orange w-100"
                onClick={loadMarkers}
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-8">
          <div className="card overflow-hidden">
            <div
              ref={mapContainerRef}
              style={{ height: '520px', width: '100%', borderRadius: '7px' }}
            />
          </div>
        </div>

        <div className="col-lg-4">
          {/* Selected Pin / GPS Location Card */}
          <div className="card mb-3">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>
                <i className="bi bi-geo-alt-fill me-1 fixit-accent-icon" />
                Selected Map Pin
              </span>
              {pinLatitude !== null && pinLongitude !== null && (
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 text-decoration-none text-muted"
                  onClick={() => {
                    setPinLatitude(null);
                    setPinLongitude(null);
                    setPinAccuracyMeters(undefined);
                    setPinAddress('');
                    setPinSuburb('');
                    reverseGeocode.reset();
                  }}
                >
                  Clear pin
                </button>
              )}
            </div>
            <div className="card-body">
              {pinLatitude === null || pinLongitude === null ? (
                <p className="text-muted small mb-0">
                  Click <strong>Use My GPS</strong> or click anywhere on the map to place a pin and detect its street address.
                </p>
              ) : (
                <div>
                  <div className="small font-monospace text-muted mb-2">
                    {pinLatitude.toFixed(6)}, {pinLongitude.toFixed(6)}
                    {pinAccuracyMeters ? ` (±${pinAccuracyMeters} m)` : ''}
                  </div>
                  <div className="mb-2">
                    <label className="form-label small fw-semibold mb-1">
                      Street Address or Landmark
                    </label>
                    {reverseGeocode.resolving ? (
                      <div className="small text-muted">
                        <span className="spinner-border spinner-border-sm me-1" />
                        Detecting address for pin...
                      </div>
                    ) : (
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={pinAddress}
                        onChange={(e) => setPinAddress(e.target.value)}
                        placeholder="Address unavailable — enter manually"
                      />
                    )}
                    {reverseGeocode.error && (
                      <div className="form-text text-warning-emphasis">{reverseGeocode.error}</div>
                    )}
                  </div>
                  {isResident && (
                    <button
                      type="button"
                      className="btn btn-sm btn-orange w-100 mt-1"
                      onClick={handleReportAtPin}
                    >
                      <i className="bi bi-plus-circle me-1" /> Report Issue at This Pin
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="card mb-3">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Selected Marker Summary</span>
              <span className="fixit-badge fixit-badge-neutral">{markers.length} plotted</span>
            </div>
            <div className="card-body">
              {!selectedMarker ? (
                <p className="text-muted small mb-0">
                  Select a marker on the map or from the list below to inspect its summary.
                </p>
              ) : (
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="fw-bold">{selectedMarker.referenceNumber}</span>
                    <StatusBadge status={selectedMarker.status} />
                  </div>
                  <h2 className="h6 mb-2">{selectedMarker.title}</h2>
                  <div className="mb-2">
                    <PriorityBadge priority={selectedMarker.priority} />
                    <span className="fixit-badge fixit-badge-neutral ms-2">
                      {selectedMarker.categoryName}
                    </span>
                  </div>
                  <div className="small text-muted mb-1">
                    <i className="bi bi-geo-alt me-1" />
                    {selectedMarker.addressDescription}
                  </div>
                  <div className="small font-monospace text-muted mb-3">
                    GPS: {selectedMarker.latitude}, {selectedMarker.longitude}
                  </div>
                  <Link
                    to={`/reports/${selectedMarker.id}`}
                    className="btn btn-sm btn-orange w-100"
                  >
                    <i className="bi bi-box-arrow-up-right me-1" /> Open Report
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-header">Plotted Locations</div>
            <div className="list-group list-group-flush">
              {pagedMarkers.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`list-group-item list-group-item-action text-start ${
                    selectedMarker?.id === m.id ? 'bg-light fw-semibold' : ''
                  }`}
                  onClick={() => {
                    setSelectedMarker(m);
                    if (mapInstanceRef.current) {
                      mapInstanceRef.current.setView([m.latitude, m.longitude], 15);
                    }
                  }}
                >
                  <div className="d-flex justify-content-between small">
                    <span>{m.referenceNumber}</span>
                    <span>{m.status}</span>
                  </div>
                  <div className="small text-truncate">{m.title}</div>
                </button>
              ))}
            </div>
            <div className="card-body border-top py-2">
              <PaginationBar
                pageNumber={safePage}
                totalPages={totalPages}
                totalCount={markers.length}
                onPageChange={(p) => setPageNumber(p)}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
