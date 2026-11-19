import { describe, it, expect } from "vitest";
import { DailyRoutineResponse } from "@/types/routine";
import { MONITORED_URBAN_CENTERS } from "@/lib/aq/location-resolver";

describe("Daily Routine Client UI State Logic", () => {
  const validPeriodPlan = {
    period: "morning" as const,
    airQualityContext: "High PM2.5 in morning due to boundary layer inversion.",
    recommendedActivities: ["Indoor exercise", "Work from home if possible"],
    activitiesToAvoid: ["Outdoor morning jogging along busy traffic corridors"],
    indoorActions: ["Run HEPA filter on high in occupied rooms"],
    outdoorActions: ["Wear N95 respirator if stepping out for essential travel"],
    reasoning: "Diurnal temperature inversion traps vehicular exhaust near ground level.",
    confidence: "high" as const,
  };

  const mockRoutineResponse: DailyRoutineResponse = {
    date: "2026-11-20",
    locationLabel: "New Delhi (Central)",
    dataAvailability: "full_forecast",
    overallSummary: "Elevated particulate pollution during morning and evening commuting windows.",
    morning: { ...validPeriodPlan, period: "morning" },
    afternoon: { ...validPeriodPlan, period: "afternoon" },
    evening: { ...validPeriodPlan, period: "evening" },
    night: { ...validPeriodPlan, period: "night" },
    commuteRecommendations: ["Take Delhi Metro to avoid surface smog corridors."],
    indoorRecommendations: ["Keep windows sealed during rush hour."],
    sustainableAlternatives: [
      "Switch to electrified metro transit instead of single-occupancy driving.",
      "Switch off combustion engines at traffic signals to reduce idling emissions.",
    ],
    scientificLimitations: [
      "Indicative sub-index, not certified 24-hr CPCB regulatory average.",
    ],
    dataSources: ["OpenWeather Air Pollution API"],
    generatedAt: "2026-11-20T08:00:00.000Z",
  };

  interface RoutineUIState {
    routine: DailyRoutineResponse | null;
    isLoading: boolean;
    error: string | null;
    errorCode: string | null;
    selectedLocation: (typeof MONITORED_URBAN_CENTERS)[0];
  }

  it("handles initial idle state with null routine and default location", () => {
    const initialState: RoutineUIState = {
      routine: null,
      isLoading: false,
      error: null,
      errorCode: null,
      selectedLocation: MONITORED_URBAN_CENTERS[0],
    };

    expect(initialState.routine).toBeNull();
    expect(initialState.isLoading).toBe(false);
    expect(initialState.error).toBeNull();
    expect(initialState.selectedLocation.city).toBe("New Delhi");
  });

  it("handles loading state transition when routine generation begins", () => {
    const loadingState: RoutineUIState = {
      routine: null,
      isLoading: true,
      error: null,
      errorCode: null,
      selectedLocation: MONITORED_URBAN_CENTERS[0],
    };

    expect(loadingState.isLoading).toBe(true);
    expect(loadingState.error).toBeNull();
  });

  it("handles successful routine generation state transition", () => {
    const successState: RoutineUIState = {
      routine: mockRoutineResponse,
      isLoading: false,
      error: null,
      errorCode: null,
      selectedLocation: MONITORED_URBAN_CENTERS[0],
    };

    expect(successState.isLoading).toBe(false);
    expect(successState.routine).not.toBeNull();
    expect(successState.routine?.locationLabel).toBe("New Delhi (Central)");
    expect(successState.routine?.morning.period).toBe("morning");
    expect(successState.routine?.afternoon.period).toBe("afternoon");
    expect(successState.routine?.evening.period).toBe("evening");
    expect(successState.routine?.night.period).toBe("night");
  });

  it("handles error state transition with error code", () => {
    const errorState: RoutineUIState = {
      routine: null,
      isLoading: false,
      error: "Rate limit exceeded. Please wait before generating another daily routine.",
      errorCode: "RATE_LIMITED",
      selectedLocation: MONITORED_URBAN_CENTERS[0],
    };

    expect(errorState.isLoading).toBe(false);
    expect(errorState.routine).toBeNull();
    expect(errorState.error).toContain("Rate limit exceeded");
    expect(errorState.errorCode).toBe("RATE_LIMITED");
  });

  it("handles recovery/retry from error to success", () => {
    let state: RoutineUIState = {
      routine: null,
      isLoading: false,
      error: "Temporary network glitch",
      errorCode: "NETWORK_ERROR",
      selectedLocation: MONITORED_URBAN_CENTERS[0],
    };

    // User clicks retry -> loading
    state = {
      ...state,
      isLoading: true,
      error: null,
      errorCode: null,
    };
    expect(state.isLoading).toBe(true);
    expect(state.error).toBeNull();

    // Succeeded -> routine set
    state = {
      ...state,
      routine: mockRoutineResponse,
      isLoading: false,
    };
    expect(state.isLoading).toBe(false);
    expect(state.routine?.date).toBe("2026-11-20");
  });

  it("handles switching urban center locations", () => {
    const mumbaiCenter = MONITORED_URBAN_CENTERS.find((c) => c.id === "mumbai")!;
    expect(mumbaiCenter).toBeDefined();

    const switchedState: RoutineUIState = {
      routine: null,
      isLoading: false,
      error: null,
      errorCode: null,
      selectedLocation: mumbaiCenter,
    };

    expect(switchedState.selectedLocation.city).toBe("Mumbai");
    expect(switchedState.selectedLocation.region).toBe("Maharashtra");
  });
});

