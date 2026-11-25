import { describe, it, expect } from "vitest";
import { classifyPollutionResponse } from "@/lib/community/pollution-response";
import { CommunityObservation } from "@/types/community";
import { COMMUNITY_MONITORING_LOCATIONS } from "@/lib/community/location-registry";
import { AirQualityReading, PollutantConcentrations } from "@/types/aqi";

describe("Pollution Response Classification Engine", () => {
  const sampleLoc = COMMUNITY_MONITORING_LOCATIONS[0];
  const nowIso = new Date().toISOString();

  const standardPollutants: PollutantConcentrations = {
    pm25: 25,
    pm10: 50,
    o3: 40,
    no2: 30,
    so2: 10,
    co: 500,
    nh3: 15,
    no: 5,
  };

  const standardMetadata = {
    averagingPeriod: "instantaneous" as const,
    isOfficial24HrCPCBNAQIAvailable: false,
    pollutantUnits: {
      pm25: "µg/m³",
      pm10: "µg/m³",
      o3: "µg/m³",
      no2: "µg/m³",
      so2: "µg/m³",
      co: "µg/m³",
      nh3: "µg/m³",
      no: "µg/m³",
    },
  };

  function createSampleObservation(
    reading: AirQualityReading | null,
    freshnessAgeMinutes: number = 10,
    freshnessStatus: "fresh" | "stale" | "outdated" | "unknown" = "fresh"
  ): CommunityObservation {
    return {
      locationId: sampleLoc.id,
      location: sampleLoc,
      status: reading ? "available" : "unavailable",
      observedAt: nowIso,
      fetchedAt: nowIso,
      freshnessStatus,
      freshnessAgeMinutes,
      reading,
      dataQualityNotes: [],
    };
  }

  describe("CPCB Scale Evaluation (0-500)", () => {
    it("maps Good (<=100) to baseline", () => {
      const reading: AirQualityReading = {
        scale: "cpcb",
        aqi: 65,
        category: "moderate",
        dominantPollutant: "pm25",
        location: { latitude: 28.6, longitude: 77.2, city: "Delhi", country: "India" },
        timestamp: nowIso,
        provider: "OpenWeather Air Pollution API",
        healthRecommendations: {
          generalPopulation: "Satisfactory air",
          sensitiveGroups: "Minor discomfort",
          outdoorActivities: "safe",
          maskRecommended: false,
          airPurifierRecommended: false,
        },
        pollutants: { ...standardPollutants, pm25: 25 },
        metadata: standardMetadata,
      };

      const result = classifyPollutionResponse(createSampleObservation(reading));
      expect(result.responseTier).toBe("baseline");
      expect(result.headline).toContain("Baseline");
      expect(result.confidence).toBe("high");
    });

    it("maps Moderate (101-200) to preventive_advisory", () => {
      const reading: AirQualityReading = {
        scale: "cpcb",
        aqi: 160,
        category: "moderate",
        dominantPollutant: "pm25",
        location: { latitude: 28.6, longitude: 77.2, city: "Delhi", country: "India" },
        timestamp: nowIso,
        provider: "OpenWeather Air Pollution API",
        healthRecommendations: {
          generalPopulation: "Moderate",
          sensitiveGroups: "Breathing discomfort to sensitive",
          outdoorActivities: "limit-prolonged",
          maskRecommended: true,
          airPurifierRecommended: false,
        },
        pollutants: { ...standardPollutants, pm25: 70 },
        metadata: standardMetadata,
      };

      const result = classifyPollutionResponse(createSampleObservation(reading));
      expect(result.responseTier).toBe("preventive_advisory");
    });

    it("maps Poor (201-300) to active_curtailment", () => {
      const reading: AirQualityReading = {
        scale: "cpcb",
        aqi: 260,
        category: "unhealthy",
        dominantPollutant: "pm25",
        location: { latitude: 28.6, longitude: 77.2, city: "Delhi", country: "India" },
        timestamp: nowIso,
        provider: "OpenWeather Air Pollution API",
        healthRecommendations: {
          generalPopulation: "Poor air quality",
          sensitiveGroups: "Discomfort to people with heart/lung disease",
          outdoorActivities: "avoid",
          maskRecommended: true,
          airPurifierRecommended: true,
        },
        pollutants: { ...standardPollutants, pm25: 110 },
        metadata: standardMetadata,
      };

      const result = classifyPollutionResponse(createSampleObservation(reading));
      expect(result.responseTier).toBe("active_curtailment");
      expect(result.headline).toContain("Tier 3 Active Curtailment");
    });

    it("maps Very Poor and Severe (>300) to emergency_response", () => {
      const reading: AirQualityReading = {
        scale: "cpcb",
        aqi: 385,
        category: "very-unhealthy",
        dominantPollutant: "pm25",
        location: { latitude: 28.6, longitude: 77.2, city: "Delhi", country: "India" },
        timestamp: nowIso,
        provider: "OpenWeather Air Pollution API",
        healthRecommendations: {
          generalPopulation: "Respiratory illness warning",
          sensitiveGroups: "Avoid all outdoor physical exertion",
          outdoorActivities: "avoid",
          maskRecommended: true,
          airPurifierRecommended: true,
        },
        pollutants: { ...standardPollutants, pm25: 220 },
        metadata: standardMetadata,
      };

      const result = classifyPollutionResponse(createSampleObservation(reading));
      expect(result.responseTier).toBe("emergency_response");
      expect(result.headline).toContain("Tier 4 Emergency Response");
    });
  });

  describe("US EPA Scale Evaluation (0-500)", () => {
    it("maps US EPA Good (<=50) to baseline", () => {
      const reading: AirQualityReading = {
        scale: "us-epa",
        aqi: 35,
        category: "good",
        dominantPollutant: "pm25",
        location: { latitude: 28.6, longitude: 77.2, city: "Delhi", country: "India" },
        timestamp: nowIso,
        provider: "US EPA AirNow",
        healthRecommendations: {
          generalPopulation: "Good",
          sensitiveGroups: "Good",
          outdoorActivities: "safe",
          maskRecommended: false,
          airPurifierRecommended: false,
        },
        pollutants: { ...standardPollutants, pm25: 8.5 },
        metadata: standardMetadata,
      };

      const result = classifyPollutionResponse(createSampleObservation(reading));
      expect(result.responseTier).toBe("baseline");
    });

    it("maps US EPA Unhealthy (151-200) to active_curtailment", () => {
      const reading: AirQualityReading = {
        scale: "us-epa",
        aqi: 175,
        category: "unhealthy",
        dominantPollutant: "pm25",
        location: { latitude: 28.6, longitude: 77.2, city: "Delhi", country: "India" },
        timestamp: nowIso,
        provider: "US EPA AirNow",
        healthRecommendations: {
          generalPopulation: "Unhealthy for general population",
          sensitiveGroups: "Serious health effects",
          outdoorActivities: "avoid",
          maskRecommended: true,
          airPurifierRecommended: true,
        },
        pollutants: { ...standardPollutants, pm25: 102 },
        metadata: standardMetadata,
      };

      const result = classifyPollutionResponse(createSampleObservation(reading));
      expect(result.responseTier).toBe("active_curtailment");
    });
  });

  describe("OpenWeather Ordinal Qualitative Scale (1-5)", () => {
    it("handles OpenWeather ordinal 1 as baseline and 2 as preventive_advisory", () => {
      const reading1: AirQualityReading = {
        scale: "openweather",
        aqi: 1,
        category: "good",
        dominantPollutant: "pm25",
        location: { latitude: 28.6, longitude: 77.2, city: "Delhi", country: "India" },
        timestamp: nowIso,
        provider: "OpenWeather Air Pollution API",
        healthRecommendations: {
          generalPopulation: "Good",
          sensitiveGroups: "Good",
          outdoorActivities: "safe",
          maskRecommended: false,
          airPurifierRecommended: false,
        },
        pollutants: { ...standardPollutants, pm25: 12 },
        metadata: standardMetadata,
      };
      expect(classifyPollutionResponse(createSampleObservation(reading1)).responseTier).toBe("baseline");

      const reading2: AirQualityReading = {
        ...reading1,
        aqi: 2,
        category: "moderate",
      };
      expect(classifyPollutionResponse(createSampleObservation(reading2)).responseTier).toBe("preventive_advisory");
    });

    it("handles OpenWeather ordinal 4 (Poor) as active_curtailment and 5 (Very Poor) as emergency_response", () => {
      const reading4: AirQualityReading = {
        scale: "openweather",
        aqi: 4,
        category: "unhealthy",
        dominantPollutant: "pm25",
        location: { latitude: 28.6, longitude: 77.2, city: "Delhi", country: "India" },
        timestamp: nowIso,
        provider: "OpenWeather Air Pollution API",
        healthRecommendations: {
          generalPopulation: "Poor",
          sensitiveGroups: "Poor",
          outdoorActivities: "avoid",
          maskRecommended: true,
          airPurifierRecommended: true,
        },
        pollutants: { ...standardPollutants, pm25: 75 },
        metadata: standardMetadata,
      };
      expect(classifyPollutionResponse(createSampleObservation(reading4)).responseTier).toBe("active_curtailment");

      const reading5: AirQualityReading = {
        ...reading4,
        aqi: 5,
        category: "very-unhealthy",
      };
      expect(classifyPollutionResponse(createSampleObservation(reading5)).responseTier).toBe("emergency_response");
    });

    it("never treats OpenWeather 1-5 scale as a 0-500 scale", () => {
      const reading5: AirQualityReading = {
        scale: "openweather",
        aqi: 5,
        category: "very-unhealthy",
        dominantPollutant: "pm25",
        location: { latitude: 28.6, longitude: 77.2, city: "Delhi", country: "India" },
        timestamp: nowIso,
        provider: "OpenWeather Air Pollution API",
        healthRecommendations: {
          generalPopulation: "Very Poor",
          sensitiveGroups: "Very Poor",
          outdoorActivities: "avoid",
          maskRecommended: true,
          airPurifierRecommended: true,
        },
        pollutants: { ...standardPollutants, pm25: 180 },
        metadata: standardMetadata,
      };

      const result = classifyPollutionResponse(createSampleObservation(reading5));
      expect(result.responseTier).not.toBe("baseline");
      expect(result.responseTier).toBe("emergency_response");
    });
  });

  describe("Telemetry Freshness & Missing Data Handling", () => {
    it("handles null or unavailable observations gracefully with unknown tier and zero confidence", () => {
      const resultNull = classifyPollutionResponse(null);
      expect(resultNull.responseTier).toBe("unknown");
      expect(resultNull.confidence).toBe("none");
      expect(resultNull.headline).toContain("Telemetry Unavailable");

      const resultUnavailable = classifyPollutionResponse(createSampleObservation(null));
      expect(resultUnavailable.responseTier).toBe("unknown");
      expect(resultUnavailable.confidence).toBe("none");
    });

    it("adjusts confidence to medium when telemetry is stale (60-180m)", () => {
      const reading: AirQualityReading = {
        scale: "cpcb",
        aqi: 220,
        category: "unhealthy",
        dominantPollutant: "pm25",
        location: { latitude: 28.6, longitude: 77.2, city: "Delhi", country: "India" },
        timestamp: nowIso,
        provider: "OpenWeather Air Pollution API",
        healthRecommendations: {
          generalPopulation: "Poor",
          sensitiveGroups: "Poor",
          outdoorActivities: "avoid",
          maskRecommended: true,
          airPurifierRecommended: true,
        },
        pollutants: { ...standardPollutants, pm25: 95 },
        metadata: standardMetadata,
      };

      const staleObs = createSampleObservation(reading, 90, "stale");
      const result = classifyPollutionResponse(staleObs);
      expect(result.confidence).toBe("medium");
      expect(result.recommendedCommunityPriorities[0]).toContain("stale");
    });

    it("adjusts confidence to low when telemetry is outdated (>180m)", () => {
      const reading: AirQualityReading = {
        scale: "cpcb",
        aqi: 220,
        category: "unhealthy",
        dominantPollutant: "pm25",
        location: { latitude: 28.6, longitude: 77.2, city: "Delhi", country: "India" },
        timestamp: nowIso,
        provider: "OpenWeather Air Pollution API",
        healthRecommendations: {
          generalPopulation: "Poor",
          sensitiveGroups: "Poor",
          outdoorActivities: "avoid",
          maskRecommended: true,
          airPurifierRecommended: true,
        },
        pollutants: { ...standardPollutants, pm25: 95 },
        metadata: standardMetadata,
      };

      const outdatedObs = createSampleObservation(reading, 240, "outdated");
      const result = classifyPollutionResponse(outdatedObs);
      expect(result.confidence).toBe("low");
      expect(result.recommendedCommunityPriorities[0]).toContain("outdated");
    });

    it("always includes the statutory non-replacement disclaimer", () => {
      const result = classifyPollutionResponse(null);
      expect(result.statutoryDisclaimer).toContain("not a substitute for statutory notifications");
      expect(result.statutoryDisclaimer).toContain("application-defined guidance classifications");
      expect(result.statutoryDisclaimer).toContain("does not issue statutory emergency declarations");
    });

    it("clearly separates measured pollution severity from precautionary guidance", () => {
      const reading: AirQualityReading = {
        scale: "cpcb",
        aqi: 75,
        category: "moderate",
        dominantPollutant: "pm25",
        location: { latitude: 28.6, longitude: 77.2, city: "Delhi", country: "India" },
        timestamp: nowIso,
        provider: "OpenWeather Air Pollution API",
        healthRecommendations: {
          generalPopulation: "Moderate",
          sensitiveGroups: "Minor discomfort",
          outdoorActivities: "safe",
          maskRecommended: false,
          airPurifierRecommended: false,
        },
        pollutants: { ...standardPollutants, pm25: 28 },
        metadata: standardMetadata,
      };

      // 1. Fresh observation (15m old): measured telemetry
      const freshResult = classifyPollutionResponse(createSampleObservation(reading, 15, "fresh"));
      expect(freshResult.isPrecautionaryGuidance).toBe(false);
      expect(freshResult.guidanceReason).toBe("measured_telemetry");
      expect(freshResult.operationalTierDefinition).toContain("Application-defined Tier 1");

      // 2. Stale observation (75m old): precautionary guidance due to staleness
      const staleResult = classifyPollutionResponse(createSampleObservation(reading, 75, "stale"));
      expect(staleResult.isPrecautionaryGuidance).toBe(true);
      expect(staleResult.guidanceReason).toBe("stale_telemetry_precaution");
      expect(staleResult.recommendedCommunityPriorities[0]).toContain("Precaution");

      // 3. Unavailable observation: precautionary guidance due to missing data
      const missingResult = classifyPollutionResponse(null);
      expect(missingResult.isPrecautionaryGuidance).toBe(true);
      expect(missingResult.guidanceReason).toBe("missing_telemetry_precaution");
      expect(missingResult.operationalTierDefinition).toContain("Precautionary Tier");
    });
  });
});
