import { describe, it, expect } from "vitest";
import {
  COMMUNITY_ACTIONS,
  getAllCommunityActions,
  getCommunityActionById,
  getActionsByCategory,
  getActionsByParticipantGroup,
} from "@/lib/community/action-library";
import { CommunityActionSchema } from "@/lib/validation/community-action-schema";
import { recommendCommunityActions } from "@/lib/community/action-planner";
import { CommunityObservation } from "@/types/community";
import { COMMUNITY_MONITORING_LOCATIONS } from "@/lib/community/location-registry";
import { AirQualityReading } from "@/types/aqi";

describe("Community Action Library & Recommendation Engine", () => {
  const sampleLoc = COMMUNITY_MONITORING_LOCATIONS[0];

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

  it("validates all curated actions against CommunityActionSchema", () => {
    const actions = getAllCommunityActions();
    expect(actions.length).toBeGreaterThanOrEqual(16);

    actions.forEach((action) => {
      const validation = CommunityActionSchema.safeParse(action);
      expect(
        validation.success,
        `Validation failed for action '${action.id}': ${JSON.stringify(
          validation.error?.format()
        )}`
      ).toBe(true);
    });
  });

  it("covers all 4 mandatory action categories", () => {
    const categories = ["transportation", "household_energy", "waste_management", "indoor_air"] as const;

    categories.forEach((cat) => {
      const actions = getActionsByCategory(cat);
      expect(actions.length).toBeGreaterThanOrEqual(4);
    });
  });

  it("filters actions by participant group correctly", () => {
    const rwaActions = getActionsByParticipantGroup("rwa");
    expect(rwaActions.length).toBeGreaterThanOrEqual(10);
    rwaActions.forEach((a) => {
      expect(a.intendedParticipants).toContain("rwa");
    });

    const schoolActions = getActionsByParticipantGroup("educational_institution");
    expect(schoolActions.length).toBeGreaterThanOrEqual(4);
    schoolActions.forEach((a) => {
      expect(a.intendedParticipants).toContain("educational_institution");
    });
  });

  it("retrieves action by ID and returns null for unknown ID", () => {
    const found = getCommunityActionById("comm_transit_metro_campaign");
    expect(found).not.toBeNull();
    expect(found?.title).toContain("Public Transit");

    const notFound = getCommunityActionById("non_existent_action_id");
    expect(notFound).toBeNull();
  });

  it("recommends priority emergency actions during severe pollution episodes", () => {
    const severeReading: AirQualityReading = {
      scale: "cpcb",
      aqi: 420,
      category: "hazardous",
      dominantPollutant: "pm25",
      location: { latitude: 28.6469, longitude: 77.316, city: "Delhi", country: "India" },
      timestamp: new Date().toISOString(),
      provider: "OpenWeather Air Pollution API",
      healthRecommendations: {
        generalPopulation: "Avoid outdoor exertion",
        sensitiveGroups: "Remain indoors",
        outdoorActivities: "avoid",
        maskRecommended: true,
        airPurifierRecommended: true,
      },
      pollutants: {
        pm25: 280,
        pm10: 450,
        o3: 65,
        no2: 85,
        so2: 25,
        co: 1800,
      },
      metadata: standardMetadata,
    };

    const severeObservation: CommunityObservation = {
      locationId: sampleLoc.id,
      location: sampleLoc,
      status: "available",
      observedAt: new Date().toISOString(),
      fetchedAt: new Date().toISOString(),
      freshnessStatus: "fresh",
      freshnessAgeMinutes: 5,
      reading: severeReading,
      dataQualityNotes: [],
    };

    const result = recommendCommunityActions({
      observation: severeObservation,
      targetGroup: "rwa",
      limit: 5,
    });

    expect(result.responseClassification.responseTier).toBe("emergency_response");
    expect(result.actions.length).toBeGreaterThanOrEqual(3);

    // Verify top emergency actions
    const topActionIds = result.actions.map((a) => a.action.id);
    expect(
      topActionIds.includes("comm_anti_open_burning") ||
      topActionIds.includes("comm_air_filtration") ||
      topActionIds.includes("comm_responsible_generator") ||
      topActionIds.includes("comm_idle_reduction")
    ).toBe(true);
  });

  it("recommends baseline stewardship actions during clean conditions", () => {
    const cleanReading: AirQualityReading = {
      scale: "cpcb",
      aqi: 45,
      category: "good",
      dominantPollutant: "pm25",
      location: { latitude: 28.6469, longitude: 77.316, city: "Delhi", country: "India" },
      timestamp: new Date().toISOString(),
      provider: "OpenWeather Air Pollution API",
      healthRecommendations: {
        generalPopulation: "Air quality is good",
        sensitiveGroups: "Enjoy outdoors",
        outdoorActivities: "safe",
        maskRecommended: false,
        airPurifierRecommended: false,
      },
      pollutants: {
        pm25: 15,
        pm10: 30,
        o3: 20,
        no2: 18,
        so2: 8,
        co: 400,
      },
      metadata: standardMetadata,
    };

    const cleanObservation: CommunityObservation = {
      locationId: sampleLoc.id,
      location: sampleLoc,
      status: "available",
      observedAt: new Date().toISOString(),
      fetchedAt: new Date().toISOString(),
      freshnessStatus: "fresh",
      freshnessAgeMinutes: 5,
      reading: cleanReading,
      dataQualityNotes: [],
    };

    const result = recommendCommunityActions({
      observation: cleanObservation,
      limit: 6,
    });

    expect(result.responseClassification.responseTier).toBe("baseline");
    const topActionIds = result.actions.map((a) => a.action.id);
    expect(
      topActionIds.includes("comm_active_micro_mobility") ||
      topActionIds.includes("comm_community_composting") ||
      topActionIds.includes("comm_energy_conservation")
    ).toBe(true);
  });
});
