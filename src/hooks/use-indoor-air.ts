"use client";

import { useState, useCallback, useRef } from "react";
import {
  IndoorAirResponse,
  IndoorPreferences,
} from "@/types/indoor-air";
import { MONITORED_URBAN_CENTERS } from "@/lib/aq/location-resolver";

export interface UseIndoorAirState {
  data: IndoorAirResponse | null;
  isLoading: boolean;
  error: string | null;
  errorCode: string | null;
  selectedLocation: {
    id: string;
    label: string;
    city: string;
    latitude: number;
    longitude: number;
  };
  preferences: IndoorPreferences;
  fetchIndoorGuide: () => Promise<void>;
  retry: () => Promise<void>;
  reset: () => void;
  setSelectedLocation: (loc: {
    id: string;
    label: string;
    city: string;
    latitude: number;
    longitude: number;
  }) => void;
  setPreferences: React.Dispatch<React.SetStateAction<IndoorPreferences>>;
}

export function useIndoorAir(): UseIndoorAirState {
  const [data, setData] = useState<IndoorAirResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const [selectedLocation, setSelectedLocation] = useState({
    id: MONITORED_URBAN_CENTERS[0].id,
    label: MONITORED_URBAN_CENTERS[0].label,
    city: MONITORED_URBAN_CENTERS[0].city || MONITORED_URBAN_CENTERS[0].label,
    latitude: MONITORED_URBAN_CENTERS[0].latitude,
    longitude: MONITORED_URBAN_CENTERS[0].longitude,
  });

  const [preferences, setPreferences] = useState<IndoorPreferences>({
    homeType: "apartment",
    ventilationType: "windows_only",
    airPurifierCount: "one",
    primaryConcern: "outdoor_infiltration",
    cookingFrequency: "moderate",
    cleaningFrequency: "daily",
  });

  const lastAttemptRef = useRef<{
    location: typeof selectedLocation;
    preferences: typeof preferences;
  } | null>(null);

  const fetchIndoorGuide = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setErrorCode(null);

    lastAttemptRef.current = {
      location: selectedLocation,
      preferences,
    };

    try {
      const res = await fetch("/api/indoor-air", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          locationLabel: selectedLocation.city || selectedLocation.label,
          latitude: selectedLocation.latitude,
          longitude: selectedLocation.longitude,
          preferences,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        setError(json.error || `Request failed with status ${res.status}`);
        setErrorCode(json.code || "REQUEST_FAILED");
        return;
      }

      if (json.success && json.data) {
        setData(json.data);
      } else {
        setError("Invalid response format received from indoor air service.");
        setErrorCode("INVALID_RESPONSE");
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Network communication failure. Please check your connection.";
      setError(msg);
      setErrorCode("NETWORK_ERROR");
    } finally {
      setIsLoading(false);
    }
  }, [selectedLocation, preferences]);

  const retry = useCallback(async () => {
    await fetchIndoorGuide();
  }, [fetchIndoorGuide]);

  const reset = useCallback(() => {
    setData(null);
    setError(null);
    setErrorCode(null);
  }, []);

  return {
    data,
    isLoading,
    error,
    errorCode,
    selectedLocation,
    preferences,
    fetchIndoorGuide,
    retry,
    reset,
    setSelectedLocation,
    setPreferences,
  };
}

