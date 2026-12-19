import { useCallback, useEffect, useRef, useState } from 'react';
import { reverseGeocodeCoordinates } from '../services/locationService';
import type { ReverseGeocodeResult } from '../types/models';

export interface ReverseGeocodeState {
  resolving: boolean;
  error: string | null;
  lastResult: ReverseGeocodeResult | null;
  trigger: (lat: number, lng: number, options?: { immediate?: boolean }) => void;
  reset: () => void;
}

/**
 * Debounced reverse-geocoding hook for map pins and GPS locks.
 * Cancels in-flight requests whenever coordinates change so stale addresses never overwrite newer positions.
 */
export function useReverseGeocode(
  onResolved: (result: ReverseGeocodeResult) => void,
  debounceMs = 450
): ReverseGeocodeState {
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<ReverseGeocodeResult | null>(null);

  const timerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const onResolvedRef = useRef(onResolved);

  useEffect(() => {
    onResolvedRef.current = onResolved;
  }, [onResolved]);

  const cancelPending = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => cancelPending();
  }, [cancelPending]);

  const execute = useCallback(async (lat: number, lng: number) => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setResolving(true);
    setError(null);

    try {
      const result = await reverseGeocodeCoordinates(lat, lng, controller.signal);
      if (controller.signal.aborted) return;

      setLastResult(result);
      if (result.resolved && result.formattedAddress) {
        onResolvedRef.current(result);
      } else {
        setError('No street address was found for this exact pin. You can enter a description manually.');
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError('Unable to look up the street address right now. Coordinates are saved — you can type the address manually.');
    } finally {
      if (!controller.signal.aborted) {
        setResolving(false);
      }
    }
  }, []);

  const trigger = useCallback(
    (lat: number, lng: number, options?: { immediate?: boolean }) => {
      cancelPending();
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      if (options?.immediate) {
        void execute(lat, lng);
      } else {
        setResolving(true);
        setError(null);
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          void execute(lat, lng);
        }, debounceMs);
      }
    },
    [cancelPending, debounceMs, execute]
  );

  const reset = useCallback(() => {
    cancelPending();
    setResolving(false);
    setError(null);
    setLastResult(null);
  }, [cancelPending]);

  return { resolving, error, lastResult, trigger, reset };
}
