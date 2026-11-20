import { describe, it, expect } from "vitest";
import { evaluateVentilationDecision } from "@/lib/indoor/ventilation-engine";
import { EnvironmentalContextSnapshot } from "@/types/assistant";

describe("Deterministic Ventilation Decision Engine", () => {
  const baseAvailableSnapshot: EnvironmentalContextSnapshot = {
    locationLabel: "New Delhi (Central)",
    latitude: 28.6139,
    longitude: 77.209,
    timestamp: "2026-11-20T10:00:00.000Z",
    provider: "OpenWeather",
    isAvailable: true,
    openWeatherIndex: 2,
    openWeatherCategory: "Fair",
    pollutants: {
      pm25: 22,
      pm10: 45,
      no2: 20,
      so2: 8,
      co: 400,
      o3: 30,
    },
    cpcbIndicative: {
      dominantPollutant: "pm25",
      subIndex: 55,
      category: "Satisfactory",
      isOfficial24HrCPCBNAQIAvailable: false,
    },
    scientificLimitations: [],
  };

  it("returns 'insufficient_outdoor_data' when telemetry is unavailable", () => {
    const unavailableSnapshot: EnvironmentalContextSnapshot = {
      ...baseAvailableSnapshot,
      isAvailable: false,
      pollutants: undefined,
      unavailabilityReason: "Service offline",
    };

    const decision = evaluateVentilationDecision({
      contextSnapshot: unavailableSnapshot,
      ventilationType: "windows_only",
    });

    expect(decision.status).toBe("insufficient_outdoor_data");
    expect(decision.headline).toContain("Unavailable");
    expect(decision.indoorBuildupWarning).toContain("Closing exterior windows");
    expect(decision.cautions.length).toBeGreaterThan(0);
  });

  it("returns 'ventilate_when_appropriate' during clean outdoor conditions", () => {
    const decision = evaluateVentilationDecision({
      contextSnapshot: baseAvailableSnapshot,
      ventilationType: "windows_only",
    });

    expect(decision.status).toBe("ventilate_when_appropriate");
    expect(decision.headline).toContain("Favorable");
    expect(decision.rationale).toContain("inversions");
    expect(decision.indoorBuildupWarning).toBeDefined();
  });

  it("returns 'keep_windows_closed_during_high_pollution' for windows_only households during elevated smog", () => {
    const highSmogSnapshot: EnvironmentalContextSnapshot = {
      ...baseAvailableSnapshot,
      openWeatherIndex: 4,
      openWeatherCategory: "Poor",
      pollutants: {
        ...baseAvailableSnapshot.pollutants,
        pm25: 120,
      },
      cpcbIndicative: {
        dominantPollutant: "pm25",
        subIndex: 280,
        category: "Poor",
        isOfficial24HrCPCBNAQIAvailable: false,
      },
    };

    const decision = evaluateVentilationDecision({
      contextSnapshot: highSmogSnapshot,
      ventilationType: "windows_only",
    });

    expect(decision.status).toBe("keep_windows_closed_during_high_pollution");
    expect(decision.headline).toContain("Keep Windows Closed");
    expect(decision.rationale).toContain("Infiltration");
    expect(decision.indoorBuildupWarning).toContain("local exhaust fans");
  });

  it("returns 'use_filtered_ventilation_if_available' for mechanical_ventilation households during elevated smog", () => {
    const highSmogSnapshot: EnvironmentalContextSnapshot = {
      ...baseAvailableSnapshot,
      openWeatherIndex: 5,
      openWeatherCategory: "Very Poor",
      pollutants: {
        ...baseAvailableSnapshot.pollutants,
        pm25: 185,
      },
      cpcbIndicative: {
        dominantPollutant: "pm25",
        subIndex: 360,
        category: "Very Poor",
        isOfficial24HrCPCBNAQIAvailable: false,
      },
    };

    const decision = evaluateVentilationDecision({
      contextSnapshot: highSmogSnapshot,
      ventilationType: "mechanical_ventilation",
    });

    expect(decision.status).toBe("use_filtered_ventilation_if_available");
    expect(decision.headline).toContain("Filtered Mechanical Ventilation");
    expect(decision.rationale).toContain("HEPA or high-MERV");
  });

  it("returns 'use_filtered_ventilation_if_available' for mixed ventilation households during elevated smog", () => {
    const highSmogSnapshot: EnvironmentalContextSnapshot = {
      ...baseAvailableSnapshot,
      openWeatherIndex: 4,
      pollutants: {
        ...baseAvailableSnapshot.pollutants,
        pm25: 95,
      },
    };

    const decision = evaluateVentilationDecision({
      contextSnapshot: highSmogSnapshot,
      ventilationType: "mixed",
    });

    expect(decision.status).toBe("use_filtered_ventilation_if_available");
  });

  it("always provides non-empty outdoorConditionSummary and generatedAt timestamp", () => {
    const decision = evaluateVentilationDecision({
      contextSnapshot: baseAvailableSnapshot,
    });

    expect(decision.outdoorConditionSummary).toContain("Outdoor PM2.5");
    expect(decision.generatedAt).toBeDefined();
    expect(new Date(decision.generatedAt).getTime()).not.toBeNaN();
  });
});

