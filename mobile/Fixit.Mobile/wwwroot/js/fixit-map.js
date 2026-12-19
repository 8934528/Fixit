window.fixitMobileMap = (() => {
    const instances = {};
    const NEUTRAL_CENTER = [-28.5, 24.5];
    const NEUTRAL_ZOOM = 5;

    function init(elementId, dotNetRef, initialLat, initialLng) {
        dispose(elementId);
        const container = document.getElementById(elementId);
        if (!container || typeof L === 'undefined') return;

        const hasCoords = typeof initialLat === 'number' && typeof initialLng === 'number' && !Number.isNaN(initialLat) && !Number.isNaN(initialLng);
        const map = L.map(container).setView(
            hasCoords ? [initialLat, initialLng] : NEUTRAL_CENTER,
            hasCoords ? 16 : NEUTRAL_ZOOM
        );

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 19
        }).addTo(map);

        const state = { map, marker: null, accuracyCircle: null, dotNetRef };

        function ensureMarker(lat, lng) {
            if (state.marker) {
                state.marker.setLatLng([lat, lng]);
                return;
            }
            state.marker = L.marker([lat, lng], { draggable: true }).addTo(map);
            state.marker.on('dragend', () => {
                const pos = state.marker.getLatLng();
                if (state.accuracyCircle) {
                    state.accuracyCircle.remove();
                    state.accuracyCircle = null;
                }
                dotNetRef.invokeMethodAsync('OnMapPinMoved', Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
            });
        }

        if (hasCoords) {
            ensureMarker(initialLat, initialLng);
        }

        map.on('click', (e) => {
            const lat = Number(e.latlng.lat.toFixed(6));
            const lng = Number(e.latlng.lng.toFixed(6));
            ensureMarker(lat, lng);
            if (state.accuracyCircle) {
                state.accuracyCircle.remove();
                state.accuracyCircle = null;
            }
            dotNetRef.invokeMethodAsync('OnMapPinMoved', lat, lng);
        });

        instances[elementId] = state;
    }

    function setPin(elementId, lat, lng, accuracyMeters) {
        const state = instances[elementId];
        if (!state || typeof L === 'undefined') return;

        if (lat === null || lng === null || typeof lat !== 'number' || typeof lng !== 'number') {
            if (state.marker) {
                state.marker.remove();
                state.marker = null;
            }
            if (state.accuracyCircle) {
                state.accuracyCircle.remove();
                state.accuracyCircle = null;
            }
            state.map.setView(NEUTRAL_CENTER, NEUTRAL_ZOOM);
            return;
        }

        if (state.marker) {
            state.marker.setLatLng([lat, lng]);
        } else {
            state.marker = L.marker([lat, lng], { draggable: true }).addTo(state.map);
            state.marker.on('dragend', () => {
                const pos = state.marker.getLatLng();
                if (state.accuracyCircle) {
                    state.accuracyCircle.remove();
                    state.accuracyCircle = null;
                }
                state.dotNetRef.invokeMethodAsync('OnMapPinMoved', Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
            });
        }

        const zoom = state.map.getZoom();
        state.map.setView([lat, lng], zoom < 14 ? 16 : zoom);

        if (typeof accuracyMeters === 'number' && accuracyMeters > 0 && accuracyMeters <= 2000) {
            if (state.accuracyCircle) {
                state.accuracyCircle.setLatLng([lat, lng]);
                state.accuracyCircle.setRadius(accuracyMeters);
            } else {
                state.accuracyCircle = L.circle([lat, lng], {
                    radius: accuracyMeters,
                    color: '#E88B32',
                    fillColor: '#E88B32',
                    fillOpacity: 0.12,
                    weight: 1
                }).addTo(state.map);
            }
        } else if (state.accuracyCircle) {
            state.accuracyCircle.remove();
            state.accuracyCircle = null;
        }
    }

    function dispose(elementId) {
        const state = instances[elementId];
        if (!state) return;
        state.map.remove();
        delete instances[elementId];
    }

    return { init, setPin, dispose };
})();
