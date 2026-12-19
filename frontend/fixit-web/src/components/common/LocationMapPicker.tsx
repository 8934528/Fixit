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
}

interface LeafletPickerMap {
  setView: (center: [number, number], zoom: number) => LeafletPickerMap;
  on: (event: string, fn: (e: { latlng: LeafletLatLng }) => void) => void;
  remove: () => void;
}

interface LeafletPickerGlobal {
  map: (element: HTMLElement) => LeafletPickerMap;
  tileLayer: (url: string, options: Record<string, unknown>) => { addTo: (map: LeafletPickerMap) => void };
  marker: (coords: [number, number], options?: Record<string, unknown>) => LeafletDraggableMarker;
}

export const LocationMapPicker: React.FC<{
  latitude: number;
  longitude: number;
  interactive?: boolean;
  onChange?: (lat: number, lng: number) => void;
  className?: string;
}> = ({
  latitude,
  longitude,
  interactive = true,
  onChange,
  className = 'location-map-canvas',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletPickerMap | null>(null);
  const markerRef = useRef<LeafletDraggableMarker | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const L = (window as unknown as { L?: LeafletPickerGlobal }).L;
    if (!containerRef.current || !L) return;

    const map = L.map(containerRef.current).setView([latitude, longitude], 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([latitude, longitude], { draggable: interactive }).addTo(map);

    if (interactive) {
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onChangeRef.current?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });

      map.on('click', (e) => {
        marker.setLatLng([e.latlng.lat, e.latlng.lng]);
        onChangeRef.current?.(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      });
    }

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive]);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    markerRef.current.setLatLng([latitude, longitude]);
    mapRef.current.setView([latitude, longitude], 15);
  }, [latitude, longitude]);

  return <div ref={containerRef} className={className} />;
};
