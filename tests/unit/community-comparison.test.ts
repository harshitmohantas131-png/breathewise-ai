import { describe, it, expect } from "vitest";
import {
  compareCommunityLocations,
  CITYWIDE_AGGREGATION_DISCLAIMER,
  SAFETY_RANKING_PROHIBITION_DISCLAIMER,
} from "@/lib/community/comparison-engine";
import { COMMUNITY_MONITORING_LOCATIONS } from "@/lib/community/location-registry";
import { CommunityObservation } from "@/types/community";
import { AirQualityReading } from "@/types/aqi";

describe("Neighborhood Air Quality Comparison Engine", () => {
  const locA = COMMUNITY_MONITORING_LOCATIONS[0]; // Anand Vihar (modelled_coordinate)
  const locB = COMMUNITY_MONITORING_LOCATIONS[1]; // Central Delhi (modelled_coordinate)

  const sampleReadingA: AirQualityReading = {
    scale: "cpcb",
    aqi: 312,
    category: "very-poor",
    dominantPollutant: "pm25",
    location: {
      latitude: 28.6469,
      longitude: 77.316,
      city: "Delhi",
      country: "India",
    },
    timestamp: "2026-11-23T10:00:00.000Z",
    provider: "OpenWeather Air Pollution Model (CAMS Reanalysis)",
    healthRecommendations: {
      generalPopulation: "Active children and adults should avoid prolonged outdoor exertion.",
      sensitiveGroups: "People with respiratory disease should avoid all outdoor exertion.",
      outdoorActivities: "avoid",
      maskRecommended: true,
      airPurifierRecommended: true,
    },
    pollutants: {
      pm25: 165.4,
      pm10: 280.2,
      o3: 45.1,
      no2: 82.5,
      so2: 18.2,
      co: 1450,
      nh3: 28.4,
    },
    metadata: {
      averagingPeriod: "instantaneous",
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
    },
  };

  const sampleReadingB: AirQualityReading = {
    scale: "cpcb",
    aqi: 245,
    category: "poor",
    dominantPollutant: "pm25",
    location: {
      latitude: 28.6139,
      longitude: 77.209,
      city: "New Delhi",
      country: "India",
    },
    timestamp: "2026-11-23T10:00:00.000Z",
    provider: "OpenWeather Air Pollution Model (CAMS Reanalysis)",
    healthRecommendations: {
      generalPopulation: "Active children and adults should reduce prolonged outdoor exertion.",
      sensitiveGroups: "People with respiratory disease should avoid outdoor exertion.",
      outdoorActivities: "limit-prolonged",
      maskRecommended: true,
      airPurifierRecommended: true,
    },
    pollutants: {
      pm25: 110.2,
      pm10: 195.0,
      o3: 52.0,
      no2: 64.0,
      so2: 14.5,
      co: 1100,
      nh3: 20.1,
    },
    metadata: {
      averagingPeriod: "instantaneous",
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
    },
  };

  const nowIso = new Date().toISOString();

  it("handles empty or single observation gracefully without throwing", () => {
    const emptyResult = compareCommunityLocations([]);
    expect(emptyResult.isDirectlyComparable).toBe(false);
    expect(emptyResult.scientificWarnings.length).toBeGreaterThan(0);

    const singleResult = compareCommunityLocations([
      {
        locationId: locA.id,
        location: locA,
        status: "available",
        observedAt: nowIso,
        fetchedAt: nowIso,
        freshnessStatus: "fresh",
        freshnessAgeMinutes: 10,
        reading: sampleReadingA,
        dataQualityNotes: [],
      },
    ]);
    expect(singleResult.isDirectlyComparable).toBe(false);
  });

  it("computes accurate pollutant deltas and percentages between two compatible observations", () => {
    const obsA: CommunityObservation = {
      locationId: locA.id,
      location: locA,
      status: "available",
      observedAt: nowIso,
      fetchedAt: nowIso,
      freshnessStatus: "fresh",
      freshnessAgeMinutes: 10,
      reading: sampleReadingA,
      dataQualityNotes: [],
    };

    const obsB: CommunityObservation = {
      locationId: locB.id,
      location: locB,
      status: "available",
      observedAt: nowIso,
      fetchedAt: nowIso,
      freshnessStatus: "fresh",
      freshnessAgeMinutes: 15,
      reading: sampleReadingB,
      dataQualityNotes: [],
    };

    const result = compareCommunityLocations([obsA, obsB]);

    expect(result.isDirectlyComparable).toBe(true);
    expect(result.scaleCompatibility.compatible).toBe(true);
    expect(result.measurementTypeCompatibility.compatible).toBe(true);
    expect(result.freshnessCompatibility.compatible).toBe(true);

    // Verify PM2.5 delta: 165.4 - 110.2 = 55.2
    const pm25Item = result.pollutantDeltas.find((p) => p.pollutant === "pm25");
    expect(pm25Item).toBeDefined();
    expect(pm25Item?.difference).toBeCloseTo(55.2, 1);
    expect(pm25Item?.higherLocationId).toBe(locA.id);

    // Verify PM10 delta: 280.2 - 195.0 = 85.2
    const pm10Item = result.pollutantDeltas.find((p) => p.pollutant === "pm10");
    expect(pm10Item).toBeDefined();
    expect(pm10Item?.difference).toBeCloseTo(85.2, 1);
  });

  it("detects and flags AQI scale divergence between disparate systems", () => {
    const readingUSEPA: AirQualityReading = {
      ...sampleReadingB,
      scale: "us-epa",
      category: "unhealthy",
    };

    const obsA: CommunityObservation = {
      locationId: locA.id,
      location: locA,
      status: "available",
      observedAt: nowIso,
      fetchedAt: nowIso,
      freshnessStatus: "fresh",
      freshnessAgeMinutes: 10,
      reading: sampleReadingA, // CPCB
      dataQualityNotes: [],
    };

    const obsB: CommunityObservation = {
      locationId: locB.id,
      location: locB,
      status: "available",
      observedAt: nowIso,
      fetchedAt: nowIso,
      freshnessStatus: "fresh",
      freshnessAgeMinutes: 10,
      reading: readingUSEPA, // US EPA
      dataQualityNotes: [],
    };

    const result = compareCommunityLocations([obsA, obsB]);

    expect(result.isDirectlyComparable).toBe(false);
    expect(result.scaleCompatibility.compatible).toBe(false);
    expect(result.scaleCompatibility.warning).toContain("Scale Incompatibility");
    expect(
      result.scientificWarnings.some((w) => w.includes("divergent AQI scales"))
    ).toBe(true);
  });

  it("detects and flags measurement type divergence between physical stations and modelled coordinates", () => {
    const physicalLoc = {
      ...locB,
      id: "delhi-mandir-marg-station",
      classification: "physical_station" as const,
    };

    const obsA: CommunityObservation = {
      locationId: locA.id,
      location: locA, // modelled_coordinate
      status: "available",
      observedAt: nowIso,
      fetchedAt: nowIso,
      freshnessStatus: "fresh",
      freshnessAgeMinutes: 10,
      reading: sampleReadingA,
      dataQualityNotes: [],
    };

    const obsB: CommunityObservation = {
      locationId: physicalLoc.id,
      location: physicalLoc, // physical_station
      status: "available",
      observedAt: nowIso,
      fetchedAt: nowIso,
      freshnessStatus: "fresh",
      freshnessAgeMinutes: 10,
      reading: sampleReadingB,
      dataQualityNotes: [],
    };

    const result = compareCommunityLocations([obsA, obsB]);

    expect(result.isDirectlyComparable).toBe(false);
    expect(result.measurementTypeCompatibility.compatible).toBe(false);
    expect(result.measurementTypeCompatibility.warning).toContain("Methodological Divergence");
    expect(
      result.scientificWarnings.some((w) => w.includes("ground sensor stations and modelled"))
    ).toBe(true);
  });

  it("detects and flags temporal divergence when observation timestamps differ by >120 minutes", () => {
    const twoAndHalfHoursAgo = new Date(Date.now() - 150 * 60000).toISOString();

    const obsA: CommunityObservation = {
      locationId: locA.id,
      location: locA,
      status: "available",
      observedAt: nowIso,
      fetchedAt: nowIso,
      freshnessStatus: "fresh",
      freshnessAgeMinutes: 5,
      reading: sampleReadingA,
      dataQualityNotes: [],
    };

    const obsB: CommunityObservation = {
      locationId: locB.id,
      location: locB,
      status: "available",
      observedAt: twoAndHalfHoursAgo,
      fetchedAt: nowIso,
      freshnessStatus: "stale",
      freshnessAgeMinutes: 150,
      reading: sampleReadingB,
      dataQualityNotes: [],
    };

    const result = compareCommunityLocations([obsA, obsB]);

    expect(result.isDirectlyComparable).toBe(false);
    expect(result.freshnessCompatibility.compatible).toBe(false);
    expect(result.freshnessCompatibility.warning).toContain("Temporal Divergence");
    expect(result.freshnessCompatibility.maxTimestampDeltaMinutes).toBeGreaterThanOrEqual(149);
  });

  it("tracks missing pollutants accurately without fabricating numbers", () => {
    // Reading B with missing NH3 and CO
    const readingWithMissing: AirQualityReading = {
      ...sampleReadingB,
      pollutants: {
        pm25: 110.2,
        pm10: 195.0,
        o3: 52.0,
        no2: 64.0,
        so2: 14.5,
        co: undefined as any,
        nh3: undefined,
      },
    };

    const obsA: CommunityObservation = {
      locationId: locA.id,
      location: locA,
      status: "available",
      observedAt: nowIso,
      fetchedAt: nowIso,
      freshnessStatus: "fresh",
      freshnessAgeMinutes: 10,
      reading: sampleReadingA,
      dataQualityNotes: [],
    };

    const obsB: CommunityObservation = {
      locationId: locB.id,
      location: locB,
      status: "available",
      observedAt: nowIso,
      fetchedAt: nowIso,
      freshnessStatus: "fresh",
      freshnessAgeMinutes: 10,
      reading: readingWithMissing,
      dataQualityNotes: [],
    };

    const result = compareCommunityLocations([obsA, obsB]);

    expect(result.missingPollutantsByLocation[locB.id]).toContain("co");
    expect(result.missingPollutantsByLocation[locB.id]).toContain("nh3");

    const coItem = result.pollutantDeltas.find((p) => p.pollutant === "co");
    expect(coItem?.valuesByLocation[locB.id]).toBeNull();
    expect(coItem?.difference).toBeUndefined(); // Cannot calculate delta with missing data
  });

  it("enforces statutory citywide aggregation and neighborhood safety ranking prohibitions", () => {
    const obsA: CommunityObservation = {
      locationId: locA.id,
      location: locA,
      status: "available",
      observedAt: nowIso,
      fetchedAt: nowIso,
      freshnessStatus: "fresh",
      freshnessAgeMinutes: 10,
      reading: sampleReadingA,
      dataQualityNotes: [],
    };

    const result = compareCommunityLocations([obsA]);

    expect(result.guardrailDisclaimers.noCitywideAggregationNotice).toBe(
      CITYWIDE_AGGREGATION_DISCLAIMER
    );
    expect(result.guardrailDisclaimers.noNeighborhoodSafetyRankingNotice).toBe(
      SAFETY_RANKING_PROHIBITION_DISCLAIMER
    );
  });
});
