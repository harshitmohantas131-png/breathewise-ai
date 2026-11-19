"use client";

import { useEffect, useState, useCallback } from "react";
import { AirQualityReading } from "@/types/aqi";
import { siteConfig } from "@/config/site";

export interface UseAirQualityState {
  data: AirQualityReading | null;
  isLoading: boolean;
  error: string | null;
  errorCode: string | null;
}

export function useAirQuality(initialCoords?: {
  latitude: number;
  longitude: number;
}): UseAirQualityState & {
  refetch: (coords?: { latitude: number; longitude: number }) => Promise<void>;
} {
  const [coords, setCoords] = useState(
    initialCoords || {
      latitude: siteConfig.defaultLocation.latitude,
      longitude: siteConfig.defaultLocation.longitude,
    }
  );

  const [state, setState] = useState<UseAirQualityState>({
    data: null,
    isLoading: true,
    error: null,
    errorCode: null,
  });

  const fetchReading = useCallback(async (targetCoords: { latitude: number; longitude: number }) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null, errorCode: null }));

    try {
      const res = await fetch(
        `/api/air-quality/current?lat=${targetCoords.latitude}&lon=${targetCoords.longitude}`,
        {
          headers: {
            Accept: "application/json",
          },
        }
      );

      const json = await res.json();

      if (!res.ok) {
        setState({
          data: null,
          isLoading: false,
          error: json.error || `HTTP error ${res.status}`,
          errorCode: json.code || "REQUEST_FAILED",
        });
        return;
      }

      setState({
        data: json.data as AirQualityReading,
        isLoading: false,
        error: null,
        errorCode: null,
      });
    } catch (err: unknown) {
      setState({
        data: null,
        isLoading: false,
        error: err instanceof Error ? err.message : "Network error occurred while fetching telemetry.",
        errorCode: "NETWORK_ERROR",
      });
    }
  }, []);

  useEffect(() => {
    fetchReading(coords);
  }, [coords, fetchReading]);

  const refetch = async (newCoords?: { latitude: number; longitude: number }) => {
    if (newCoords) {
      setCoords(newCoords);
      await fetchReading(newCoords);
    } else {
      await fetchReading(coords);
    }
  };

  return {
    ...state,
    refetch,
  };
}
