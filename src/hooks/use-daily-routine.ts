"use client";

import { useState, useCallback, useRef } from "react";
import {
  DailyRoutineResponse,
  DailyRoutinePreferences,
} from "@/types/routine";
import { MONITORED_URBAN_CENTERS } from "@/lib/aq/location-resolver";

export interface UseDailyRoutineState {
  routine: DailyRoutineResponse | null;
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
  preferences: DailyRoutinePreferences;
  generateRoutine: () => Promise<void>;
  retry: () => Promise<void>;
  reset: () => void;
  setSelectedLocation: (loc: {
    id: string;
    label: string;
    city: string;
    latitude: number;
    longitude: number;
  }) => void;
  setPreferences: React.Dispatch<React.SetStateAction<DailyRoutinePreferences>>;
}

export function useDailyRoutine(): UseDailyRoutineState {
  const [routine, setRoutine] = useState<DailyRoutineResponse | null>(null);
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

  const [preferences, setPreferences] = useState<DailyRoutinePreferences>({
    householdType: "family",
    commuteMode: "public_transport",
    outdoorActivityFrequency: "occasional",
    notes: "",
  });

  const lastAttemptRef = useRef<{
    location: typeof selectedLocation;
    preferences: typeof preferences;
  } | null>(null);

  const generateRoutine = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setErrorCode(null);

    lastAttemptRef.current = {
      location: selectedLocation,
      preferences,
    };

    try {
      const res = await fetch("/api/daily-routine", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          location: {
            lat: selectedLocation.latitude,
            lon: selectedLocation.longitude,
            city: selectedLocation.city,
          },
          preferences,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        setError(json.error || `Generation failed with status ${res.status}`);
        setErrorCode(json.code || "REQUEST_FAILED");
        return;
      }

      if (json.success && json.data) {
        setRoutine(json.data);
      } else {
        setError("Invalid response format received from routine service.");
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
    await generateRoutine();
  }, [generateRoutine]);

  const reset = useCallback(() => {
    setRoutine(null);
    setError(null);
    setErrorCode(null);
  }, []);

  return {
    routine,
    isLoading,
    error,
    errorCode,
    selectedLocation,
    preferences,
    generateRoutine,
    retry,
    reset,
    setSelectedLocation,
    setPreferences,
  };
}
