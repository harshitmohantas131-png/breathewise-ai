import { describe, it, expect } from "vitest";
import {
  CommunityLocationSchema,
  CommunityAirQualityRequestSchema,
  MonitoringClassificationSchema,
  DataFreshnessStatusSchema,
} from "@/lib/validation/community-schema";
import {
  COMMUNITY_MONITORING_LOCATIONS,
  getCommunityLocationById,
  getAllCommunityLocations,
  evaluateDataFreshness,
} from "@/lib/community/location-registry";

describe("Community Air Quality Intelligence Domain & Schemas", () => {
  describe("CommunityLocationSchema", () => {
    it("validates all registered community locations successfully", () => {
      expect(COMMUNITY_MONITORING_LOCATIONS.length).toBeGreaterThan(0);

      COMMUNITY_MONITORING_LOCATIONS.forEach((loc) => {
        const result = CommunityLocationSchema.safeParse(loc);
        expect(result.success).toBe(true);
      });
    });

    it("strictly classifies OpenWeather coordinate points as modelled_coordinate (never physical stations)", () => {
      const openWeatherLocations = COMMUNITY_MONITORING_LOCATIONS.filter((l) =>
        l.provider.toLowerCase().includes("openweather")
      );

      expect(openWeatherLocations.length).toBeGreaterThan(0);
      openWeatherLocations.forEach((loc) => {
        expect(loc.classification).toBe("modelled_coordinate");
        expect(loc.name).toContain("Reference Point");
      });
    });

    it("enforces Level 6.0.1 audit rules: no unsupported CAMS, 0.25° resolution, or hourly reanalysis claims", () => {
      COMMUNITY_MONITORING_LOCATIONS.forEach((loc) => {
        // 1. No unsupported CAMS claims
        expect(loc.provider).not.toContain("CAMS");
        expect(loc.provenance.sourceName).not.toContain("CAMS");
        expect(loc.provenance.description).not.toContain("CAMS");
        expect(loc.provenance.limitations).not.toContain("CAMS");

        // 2. No unsupported 0.25° or 25km spatial resolution claims
        expect(loc.provenance.limitations).not.toContain("0.25°");
        expect(loc.provenance.limitations).not.toContain("25 km");
        expect(loc.provenance.spatialResolution).not.toContain("0.25°");

        // 3. No unsupported hourly reanalysis claims
        expect(loc.provenance.updateFrequency).not.toMatch(/hourly reanalysis/i);

        // 4. Spatial resolution and update frequency explicitly represented as undisclosed
        expect(loc.provenance.spatialResolution).toMatch(/undisclosed/i);
        expect(loc.provenance.updateFrequency).toMatch(/undisclosed/i);

        // 5. Does not imply representing an entire neighborhood
        expect(loc.provenance.limitations).toContain("application-selected reference point");
        expect(loc.provenance.limitations).toContain("does not represent a physical ground monitoring station or the entire neighborhood");
      });
    });

    it("rejects locations with out-of-bounds geographic coordinates", () => {
      const badLat = {
        ...COMMUNITY_MONITORING_LOCATIONS[0],
        latitude: 95.0, // Invalid latitude
      };
      expect(CommunityLocationSchema.safeParse(badLat).success).toBe(false);

      const badLon = {
        ...COMMUNITY_MONITORING_LOCATIONS[0],
        longitude: 200.0, // Invalid longitude
      };
      expect(CommunityLocationSchema.safeParse(badLon).success).toBe(false);
    });

    it("rejects unknown monitoring classification types", () => {
      const badClassification = {
        ...COMMUNITY_MONITORING_LOCATIONS[0],
        classification: "satellite_crowdsourced_guess" as any,
      };
      expect(CommunityLocationSchema.safeParse(badClassification).success).toBe(false);
    });

    it("validates MonitoringClassificationSchema explicitly", () => {
      expect(MonitoringClassificationSchema.safeParse("physical_station").success).toBe(true);
      expect(MonitoringClassificationSchema.safeParse("modelled_coordinate").success).toBe(true);
      expect(MonitoringClassificationSchema.safeParse("unverified_sensor").success).toBe(false);
    });
  });

  describe("CommunityAirQualityRequestSchema", () => {
    it("accepts valid locationIds array and scale", () => {
      const valid = CommunityAirQualityRequestSchema.safeParse({
        locationIds: ["delhi-anand-vihar", "delhi-central"],
        scale: "cpcb",
      });
      expect(valid.success).toBe(true);
      if (valid.success) {
        expect(valid.data.scale).toBe("cpcb");
      }
    });

    it("rejects more than 20 locationIds to prevent unbounded server load", () => {
      const tooManyIds = Array.from({ length: 25 }, (_, i) => `loc-${i}`);
      const result = CommunityAirQualityRequestSchema.safeParse({
        locationIds: tooManyIds,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain("Cannot query more than 20");
      }
    });

    it("rejects empty string in locationIds array", () => {
      const result = CommunityAirQualityRequestSchema.safeParse({
        locationIds: [""],
      });
      expect(result.success).toBe(false);
    });
  });

  describe("Location Registry & Freshness Helpers", () => {
    it("retrieves location by ID or returns null if not found", () => {
      const loc = getCommunityLocationById("delhi-anand-vihar");
      expect(loc).not.toBeNull();
      expect(loc?.neighborhood).toBe("Anand Vihar");

      const notFound = getCommunityLocationById("non-existent-loc");
      expect(notFound).toBeNull();
    });

    it("evaluates data freshness accurately based on observation age", () => {
      const now = Date.now();

      // Fresh: 20 minutes ago
      const freshIso = new Date(now - 20 * 60000).toISOString();
      const freshResult = evaluateDataFreshness(freshIso);
      expect(freshResult.status).toBe("fresh");
      expect(freshResult.ageMinutes).toBe(20);

      // Stale: 90 minutes ago
      const staleIso = new Date(now - 90 * 60000).toISOString();
      const staleResult = evaluateDataFreshness(staleIso);
      expect(staleResult.status).toBe("stale");
      expect(staleResult.ageMinutes).toBe(90);

      // Outdated: 240 minutes (4 hours) ago
      const outdatedIso = new Date(now - 240 * 60000).toISOString();
      const outdatedResult = evaluateDataFreshness(outdatedIso);
      expect(outdatedResult.status).toBe("outdated");
      expect(outdatedResult.ageMinutes).toBe(240);

      // Malformed timestamp
      const malformed = evaluateDataFreshness("invalid-date-string");
      expect(malformed.status).toBe("unknown");
      expect(malformed.ageMinutes).toBe(-1);
    });
  });
});
