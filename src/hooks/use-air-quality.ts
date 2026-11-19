"use client";

import { useState } from "react";
import { AirQualityReading } from "@/types/aqi";

export interface UseAirQualityState {
  data: AirQualityReading | null;
  isLoading: boolean;
  error: string | null;
}

/**
 * Hook foundation for managing air quality data queries.
 * In Level 0, this establishes state contracts and type safety.
 */
export function useAirQuality(): UseAirQualityState & {
  refetch: (coords?: { latitude: number; longitude: number }) => Promise<void>;
} {
  const [state] = useState<UseAirQualityState>({
    data: null,
    isLoading: false,
    error: null,
  });

  const refetch = async () => {
    // Scaffold foundation: Implementation in Level 1
  };

  return {
    ...state,
    refetch,
  };
}

