import { describe, it, expect } from "vitest";
import {
  evaluateVentilationDecision,
  validateTelemetryFreshness,
  DEFAULT_MAX_TELEMETRY_AGE_MS,
} from "@/lib/indoor/ventilation-engine";
import { EnvironmentalContextSnapshot } from "@/types/assistant";

describe("Deterministic Ventilation Decision Engine — Level 4.1 Hardened", () => {
  const referenceTime = new Date("2026-11-23T12:00:00.000Z").getTime();

  const baseAvailableSnapshot: EnvironmentalContextSnapshot = {
    locationLabel: "New Delhi (Central)",
    latitude: 28.6139,
    longitude: 77.209,
    timestamp: "2026-11-23T11:30:00.000Z", // 30 minutes old (fresh)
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

  describe("Telemetry Validity, Freshness, and Staleness Detection", () => {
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
        referenceTimeMs: referenceTime,
      });

      expect(decision.status).toBe("insufficient_outdoor_data");
      expect(decision.headline).toContain("Unavailable or Stale");
      expect(decision.indoorBuildupWarning).toContain("Closing exterior windows");
      expect(decision.cautions.length).toBeGreaterThan(0);
    });

    it("rejects missing, non-numeric, or negative PM2.5 readings", () => {
      const negativeSnapshot: EnvironmentalContextSnapshot = {
        ...baseAvailableSnapshot,
        pollutants: { ...baseAvailableSnapshot.pollutants, pm25: -5 },
      };

      const checkNegative = validateTelemetryFreshness(
        negativeSnapshot,
        referenceTime
      );
      expect(checkNegative.isValid).toBe(false);
      expect(checkNegative.reason).toContain("missing, non-numeric, or negative");

      const decisionNegative = evaluateVentilationDecision({
        contextSnapshot: negativeSnapshot,
        referenceTimeMs: referenceTime,
      });
      expect(decisionNegative.status).toBe("insufficient_outdoor_data");

      const nanSnapshot: EnvironmentalContextSnapshot = {
        ...baseAvailableSnapshot,
        pollutants: { ...baseAvailableSnapshot.pollutants, pm25: NaN },
      };
      expect(validateTelemetryFreshness(nanSnapshot, referenceTime).isValid).toBe(
        false
      );
    });

    it("flags stale telemetry (> 3 hours old) as insufficient_outdoor_data", () => {
      const fourHoursAgo = new Date(
        referenceTime - 4 * 60 * 60 * 1000
      ).toISOString();

      const staleSnapshot: EnvironmentalContextSnapshot = {
        ...baseAvailableSnapshot,
        timestamp: fourHoursAgo,
      };

      const freshness = validateTelemetryFreshness(
        staleSnapshot,
        referenceTime,
        DEFAULT_MAX_TELEMETRY_AGE_MS
      );
      expect(freshness.isValid).toBe(false);
      expect(freshness.reason).toContain("stale");

      const decision = evaluateVentilationDecision({
        contextSnapshot: staleSnapshot,
        referenceTimeMs: referenceTime,
      });
      expect(decision.status).toBe("insufficient_outdoor_data");
      expect(decision.rationale).toContain("stale");
      // Must clarify that the 3-hour limit is an internal BreatheWiseAI application design policy
      expect(decision.outdoorConditionSummary).toContain(
        "conservative BreatheWiseAI application design policy"
      );
      expect(decision.outdoorConditionSummary).toContain(
        "not an official regulatory threshold set by WHO, CPCB, or US EPA"
      );
    });

    it("rejects timestamps from the distant future", () => {
      const futureTimestamp = new Date(
        referenceTime + 30 * 60 * 1000
      ).toISOString();

      const futureSnapshot: EnvironmentalContextSnapshot = {
        ...baseAvailableSnapshot,
        timestamp: futureTimestamp,
      };

      const freshness = validateTelemetryFreshness(
        futureSnapshot,
        referenceTime
      );
      expect(freshness.isValid).toBe(false);
      expect(freshness.reason).toContain("future");
    });
  });

  describe("Scale Separation & Favorable Conditions", () => {
    it("returns 'ventilate_when_appropriate' during clean outdoor conditions across all metrics", () => {
      const decision = evaluateVentilationDecision({
        contextSnapshot: baseAvailableSnapshot,
        ventilationType: "windows_only",
        referenceTimeMs: referenceTime,
      });

      expect(decision.status).toBe("ventilate_when_appropriate");
      expect(decision.headline).toContain("Natural Ventilation Permitted");
      expect(decision.rationale).toContain("inversions");
      expect(decision.indoorBuildupWarning).toBeDefined();
    });

    it("rigorously separates OpenWeather (1-5), CPCB (0-500), and PM2.5 in condition summary", () => {
      const decision = evaluateVentilationDecision({
        contextSnapshot: baseAvailableSnapshot,
        referenceTimeMs: referenceTime,
      });

      expect(decision.outdoorConditionSummary).toContain("Outdoor PM2.5: 22.0 µg/m³");
      expect(decision.outdoorConditionSummary).toContain(
        "OpenWeather qualitative scale: 2/5 (Fair)"
      );
      expect(decision.outdoorConditionSummary).toContain(
        "CPCB indicative sub-index: 55/500 (Satisfactory)"
      );
    });
  });

  describe("Elevated Pollution & Anti-Indefinite-Sealing Guardrails", () => {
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
        referenceTimeMs: referenceTime,
      });

      expect(decision.status).toBe("keep_windows_closed_during_high_pollution");
      expect(decision.headline).toContain("Restrict Natural Window Infiltration");

      // Verify that advice explicitly prohibits sealing the home indefinitely
      expect(decision.rationale).toContain(
        "rather than sealing the structure indefinitely"
      );
      const indefiniteSealingCaution = decision.cautions.find((c) =>
        c.includes("DO NOT SEAL THE HOME INDEFINITELY")
      );
      expect(indefiniteSealingCaution).toBeDefined();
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
        referenceTimeMs: referenceTime,
      });

      expect(decision.status).toBe("use_filtered_ventilation_if_available");
      expect(decision.headline).toContain("Filtered Mechanical Ventilation");
      expect(decision.rationale).toContain("HEPA or high-MERV");
      expect(decision.cautions.some((c) => c.includes("Do not seal the home indefinitely"))).toBe(
        true
      );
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
        referenceTimeMs: referenceTime,
      });

      expect(decision.status).toBe("use_filtered_ventilation_if_available");
    });
  });
});
