import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { categoriesApi, reportsApi } from '../../services/api';
import type {
  Category,
  MapReportMarker,
  ReportPriority,
  ReportStatus,
} from '../../types/models';
import { PaginationBar, PriorityBadge, StatusBadge } from '../../components/common/CommonUi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

interface LeafletMarker {
  on: (event: string, fn: () => void) => LeafletMarker;
  bindTooltip: (content: string) => LeafletMarker;
}

interface LeafletLayerGroup {
  clearLayers: () => void;
  addLayer: (layer: LeafletMarker) => void;
  addTo: (map: LeafletMapInstance) => LeafletLayerGroup;
}

interface LeafletMapInstance {
  setView: (center: [number, number], zoom: number) => LeafletMapInstance;
}

interface LeafletGlobal {
  map: (element: HTMLElement) => LeafletMapInstance;
  tileLayer: (url: string, options: Record<string, unknown>) => { addTo: (map: LeafletMapInstance) => void };
  layerGroup: () => LeafletLayerGroup;
  circleMarker: (coords: [number, number], options: Record<string, unknown>) => LeafletMarker;
}

declare global {
  interface Window {
    L?: LeafletGlobal;
  }
}

const MAP_LIST_PAGE_SIZE = 8;

export const ReportMapPage: React.FC = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const isStaffOrAdmin = hasRole('Administrator', 'MunicipalStaff');
  const isWorkerOnly = !isStaffOrAdmin && hasRole('MaintenanceWorker');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<LeafletMapInstance | null>(null);
  const markersLayerRef = useRef<LeafletLayerGroup | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [markers, setMarkers] = useState<MapReportMarker[]>([]);
  const [selectedMarker, setSelectedMarker] = useState<MapReportMarker | null>(null);
  const [pageNumber, setPageNumber] = useState(1);

  const [status, setStatus] = useState<ReportStatus | ''>('');
  const [categoryId, setCategoryId] = useState('');
  const [priority, setPriority] = useState<ReportPriority | ''>('');
  const [areaOrWard, setAreaOrWard] = useState('');

  useEffect(() => {
    categoriesApi.getAll(false).then(setCategories).catch(() => {});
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

  useEffect(() => {
    if (!mapContainerRef.current || !window.L) return;

    if (!mapInstanceRef.current) {
      const L = window.L;
      const map = L.map(mapContainerRef.current).setView([-26.175, 28.035], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      markersLayerRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
    }

    const L = window.L;
    const layer = markersLayerRef.current;
    if (!layer) return;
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
  }, [markers]);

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
              : 'Geographical distribution of reported issues. Private resident details are never exposed on map markers.'}
          </p>
        </div>
      </div>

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
