import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST as handleActionPlanPost } from "@/app/api/community/action-plan/route";
import {
  GET as handleCampaignsGet,
  POST as handleCampaignsPost,
  PATCH as handleCampaignsPatch,
} from "@/app/api/community/campaigns/route";
import { openWeatherProvider } from "@/lib/aq/providers/openweather-provider";
import {
  communityActionRateLimiter,
  campaignRateLimiter,
} from "@/lib/security/rate-limiter";
import { campaignStore } from "@/lib/community/campaign-manager";
import { AirQualityReading } from "@/types/aqi";

describe("Community Action & Campaign API Integration", () => {
  const sampleReading: AirQualityReading = {
    scale: "cpcb",
    aqi: 245,
    category: "poor",
    dominantPollutant: "pm25",
    location: {
      latitude: 28.6469,
      longitude: 77.316,
      city: "Delhi",
      country: "India",
    },
    timestamp: new Date().toISOString(),
    provider: "OpenWeather Air Pollution API",
    healthRecommendations: {
      generalPopulation: "Poor air quality",
      sensitiveGroups: "Avoid prolonged outdoor exertion",
      outdoorActivities: "avoid",
      maskRecommended: true,
      airPurifierRecommended: true,
    },
    pollutants: {
      pm25: 110.5,
      pm10: 195.0,
      o3: 45.0,
      no2: 60.0,
      so2: 12.0,
      co: 1100,
      nh3: 18.0,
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

  beforeEach(() => {
    communityActionRateLimiter.reset();
    campaignRateLimiter.reset();
    campaignStore.resetToDefaults();
    vi.restoreAllMocks();
  });

  describe("POST /api/community/action-plan", () => {
    it("returns 200 with structured plan and no-store headers for a valid location", async () => {
      vi.spyOn(openWeatherProvider, "getCurrentAirQuality").mockResolvedValueOnce(sampleReading);

      const req = new NextRequest("http://localhost:3000/api/community/action-plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Forwarded-For": "203.0.113.195",
        },
        body: JSON.stringify({
          locationId: "delhi-anand-vihar",
          participantGroup: "rwa",
          preferredCategory: "transportation",
        }),
      });

      const res = await handleActionPlanPost(req);
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate");

      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.actionPlan).toBeDefined();
      expect(data.actionPlan.locationId).toBe("delhi-anand-vihar");
      expect(data.actionPlan.responseClassification.responseTier).toBe("active_curtailment");
      expect(data.actionPlan.recommendedActions.length).toBeGreaterThan(0);
    });

    it("returns 404 when location ID is not in registry", async () => {
      const req = new NextRequest("http://localhost:3000/api/community/action-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId: "unregistered-unknown-location-id",
        }),
      });

      const res = await handleActionPlanPost(req);
      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data.code).toBe("LOCATION_NOT_FOUND");
    });

    it("rejects oversized payloads (>32 KB) with 413", async () => {
      const oversizedString = "A".repeat(33 * 1024);
      const req = new NextRequest("http://localhost:3000/api/community/action-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId: "delhi-anand-vihar",
          customContext: oversizedString,
        }),
      });

      const res = await handleActionPlanPost(req);
      expect(res.status).toBe(413);
      const data = await res.json();
      expect(data.code).toBe("PAYLOAD_TOO_LARGE");
    });

    it("enforces rate limit of 20 requests per minute and returns 429", async () => {
      vi.spyOn(openWeatherProvider, "getCurrentAirQuality").mockResolvedValue(sampleReading);

      const clientIp = "198.51.100.42";
      for (let i = 0; i < 20; i++) {
        const req = new NextRequest("http://localhost:3000/api/community/action-plan", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Forwarded-For": clientIp,
          },
          body: JSON.stringify({ locationId: "delhi-anand-vihar" }),
        });
        const res = await handleActionPlanPost(req);
        expect(res.status).toBe(200);
      }

      // 21st request must trigger 429
      const blockedReq = new NextRequest("http://localhost:3000/api/community/action-plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Forwarded-For": clientIp,
        },
        body: JSON.stringify({ locationId: "delhi-anand-vihar" }),
      });
      const blockedRes = await handleActionPlanPost(blockedReq);
      expect(blockedRes.status).toBe(429);
      expect(blockedRes.headers.get("Retry-After")).toBeDefined();
    });
  });

  describe("/api/community/campaigns", () => {
    it("GET returns array of initial campaigns with 200", async () => {
      const req = new NextRequest("http://localhost:3000/api/community/campaigns");
      const res = await handleCampaignsGet(req);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.campaigns.length).toBeGreaterThanOrEqual(3);
    });

    it("GET filters campaigns by status correctly", async () => {
      const req = new NextRequest("http://localhost:3000/api/community/campaigns?status=ongoing");
      const res = await handleCampaignsGet(req);
      const data = await res.json();
      expect(res.status).toBe(200);
      data.campaigns.forEach((c: any) => {
        expect(c.status).toBe("ongoing");
      });
    });

    it("POST creates a new campaign and calculates deterministic impact", async () => {
      const newCamp = {
        title: "Integration Test Clean-Air Drive",
        objective: "Test campaign creation and impact calculation.",
        targetParticipantGroup: "rwa",
        selectedActionIds: ["comm_transit_metro_campaign", "comm_idle_reduction"],
        startDate: "2026-11-20",
        endDate: "2026-12-20",
        requiredResources: ["Gate posters"],
      };

      const req = new NextRequest("http://localhost:3000/api/community/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newCamp),
      });

      const res = await handleCampaignsPost(req);
      expect(res.status).toBe(201);

      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.campaign.title).toBe(newCamp.title);
      expect(data.campaign.status).toBe("planned");
      expect(data.campaign.estimatedImpact.potentialAvoidedKgCO2e).toBeCloseTo(1.86 + 0.38, 2);
      expect(data.campaign.estimatedImpact.isIndependentlyVerified).toBe(false);
    });

    it("POST rejects invalid schema with 400", async () => {
      const invalid = {
        title: "No", // too short
        targetParticipantGroup: "rwa",
      };

      const req = new NextRequest("http://localhost:3000/api/community/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(invalid),
      });

      const res = await handleCampaignsPost(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.code).toBe("INVALID_REQUEST_SCHEMA");
    });

    it("PATCH updates campaign status successfully", async () => {
      const campaigns = campaignStore.getAll();
      const ongoingCamp = campaigns.find((c) => c.status === "ongoing") || campaigns[0];

      const req = new NextRequest("http://localhost:3000/api/community/campaigns", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: ongoingCamp.id,
          status: "completed",
          notes: "Drive completed successfully.",
        }),
      });

      const res = await handleCampaignsPatch(req);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.campaign.status).toBe("completed");
      expect(data.campaign.notes).toBe("Drive completed successfully.");
      expect(data.persistenceDisclosure).toContain("In-Memory Temporary Store");
    });

    it("PATCH rejects invalid lifecycle transitions with 400 INVALID_STATUS_TRANSITION", async () => {
      // Find or create a completed campaign
      const campaigns = campaignStore.getAll();
      const completedCamp = campaigns.find((c) => c.status === "completed") || campaigns[2];
      expect(completedCamp.status).toBe("completed");

      const req = new NextRequest("http://localhost:3000/api/community/campaigns", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: completedCamp.id,
          status: "planned", // Invalid transition: completed cannot be reopened to planned
        }),
      });

      const res = await handleCampaignsPatch(req);
      expect(res.status).toBe(400);

      const data = await res.json();
      expect(data.code).toBe("INVALID_STATUS_TRANSITION");
      expect(data.error).toContain("Terminal states");
    });

    it("PATCH enforces 32 KB payload limit and returns 413", async () => {
      const oversizedPayload = {
        id: "camp-test",
        status: "ongoing",
        notes: "x".repeat(33 * 1024),
      };

      const req = new NextRequest("http://localhost:3000/api/community/campaigns", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(JSON.stringify(oversizedPayload)).toString(),
        },
        body: JSON.stringify(oversizedPayload),
      });

      const res = await handleCampaignsPatch(req);
      expect(res.status).toBe(413);
      const data = await res.json();
      expect(data.code).toBe("PAYLOAD_TOO_LARGE");
    });

    it("PATCH returns 404 for unknown campaign ID", async () => {
      const req = new NextRequest("http://localhost:3000/api/community/campaigns", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: "camp-unknown-id-9999",
          status: "cancelled",
        }),
      });

      const res = await handleCampaignsPatch(req);
      expect(res.status).toBe(404);
    });
  });
});
