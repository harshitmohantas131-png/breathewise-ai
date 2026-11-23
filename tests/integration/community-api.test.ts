import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/community/air-quality/route";
import { openWeatherProvider } from "@/lib/aq/providers/openweather-provider";
import { communityRateLimiter } from "@/lib/security/rate-limiter";
import { AirQualityReading } from "@/types/aqi";

describe("Community Air Quality Intelligence API Route", () => {
  const originalEnv = process.env.OPENWEATHER_API_KEY;

  const sampleReading: AirQualityReading = {
    scale: "cpcb",
    aqi: 285,
    category: "poor",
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
      generalPopulation: "Active children and adults should reduce prolonged outdoor exertion.",
      sensitiveGroups: "People with respiratory disease should avoid outdoor exertion.",
      outdoorActivities: "limit-prolonged",
      maskRecommended: true,
      airPurifierRecommended: true,
    },
    pollutants: {
      pm25: 142.5,
      pm10: 240.0,
      o3: 48.0,
      no2: 68.0,
      so2: 15.0,
      co: 1200,
      nh3: 22.0,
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
    process.env.OPENWEATHER_API_KEY = "test-mock-api-key";
    communityRateLimiter.reset();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env.OPENWEATHER_API_KEY = originalEnv;
    vi.restoreAllMocks();
  });

  describe("GET /api/community/air-quality", () => {
    it("returns 200 with all community locations and no-store headers", async () => {
      vi.spyOn(openWeatherProvider, "getCurrentAirQuality").mockResolvedValue(sampleReading);

      const req = new NextRequest("http://localhost:3000/api/community/air-quality", {
        headers: { "x-forwarded-for": "10.0.0.1" },
      });

      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toContain("no-store");
      expect(json.success).toBe(true);
      expect(json.totalLocations).toBeGreaterThan(0);
      expect(json.availableCount).toBe(json.totalLocations);
      expect(json.disclaimer).toContain("Community Air Quality Intelligence");

      // Verify each observation strictly keeps classification
      json.observations.forEach((obs: any) => {
        expect(obs.location.classification).toBe("modelled_coordinate");
        expect(obs.status).toBe("available");
        expect(obs.reading).not.toBeNull();
      });
    });

    it("filters to specified locationIds when query param is provided", async () => {
      vi.spyOn(openWeatherProvider, "getCurrentAirQuality").mockResolvedValue(sampleReading);

      const req = new NextRequest(
        "http://localhost:3000/api/community/air-quality?locationIds=delhi-anand-vihar,delhi-central",
        { headers: { "x-forwarded-for": "10.0.0.2" } }
      );

      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.totalLocations).toBe(2);
      expect(json.observations[0].locationId).toBe("delhi-anand-vihar");
      expect(json.observations[1].locationId).toBe("delhi-central");
    });

    it("rejects unsupported location IDs with 400 Bad Request", async () => {
      const req = new NextRequest(
        "http://localhost:3000/api/community/air-quality?locationIds=non-existent-spot",
        { headers: { "x-forwarded-for": "10.0.0.3" } }
      );

      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.code).toBe("UNSUPPORTED_LOCATIONS");
      expect(json.error).toContain("Unsupported community monitoring location");
    });

    it("handles partial upstream failures gracefully without crashing", async () => {
      // Mock failure for Anand Vihar, success for other locations
      vi.spyOn(openWeatherProvider, "getCurrentAirQuality").mockImplementation(
        async (coords) => {
          if (coords.latitude === 28.6469) {
            throw new Error("Upstream timeout on Anand Vihar sensor coordinate.");
          }
          return sampleReading;
        }
      );

      const req = new NextRequest(
        "http://localhost:3000/api/community/air-quality?locationIds=delhi-anand-vihar,delhi-central",
        { headers: { "x-forwarded-for": "10.0.0.4" } }
      );

      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.totalLocations).toBe(2);
      expect(json.availableCount).toBe(1);
      expect(json.unavailableCount).toBe(1);

      const failedObs = json.observations.find(
        (o: any) => o.locationId === "delhi-anand-vihar"
      );
      expect(failedObs.status).toBe("unavailable");
      expect(failedObs.reading).toBeNull(); // Never replace with invented values
      expect(failedObs.errorMessage).toContain("Upstream timeout");

      const successObs = json.observations.find(
        (o: any) => o.locationId === "delhi-central"
      );
      expect(successObs.status).toBe("available");
      expect(successObs.reading.aqi).toBe(285);
    });

    it("enforces rate limit of 30 requests per minute and returns 429", async () => {
      vi.spyOn(openWeatherProvider, "getCurrentAirQuality").mockResolvedValue(sampleReading);

      // Consume quota of 30 requests
      for (let i = 0; i < 30; i++) {
        const req = new NextRequest("http://localhost:3000/api/community/air-quality", {
          headers: { "x-forwarded-for": "198.51.100.99" },
        });
        const res = await GET(req);
        expect(res.status).toBe(200);
      }

      // 31st request should receive 429 RATE_LIMITED
      const reqOverLimit = new NextRequest(
        "http://localhost:3000/api/community/air-quality",
        { headers: { "x-forwarded-for": "198.51.100.99" } }
      );
      const resOverLimit = await GET(reqOverLimit);
      const json = await resOverLimit.json();

      expect(resOverLimit.status).toBe(429);
      expect(json.code).toBe("RATE_LIMITED");
      expect(resOverLimit.headers.get("retry-after")).toBeDefined();
    });
  });

  describe("POST /api/community/air-quality", () => {
    it("accepts valid JSON payload and returns observations", async () => {
      vi.spyOn(openWeatherProvider, "getCurrentAirQuality").mockResolvedValue(sampleReading);

      const req = new NextRequest("http://localhost:3000/api/community/air-quality", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "10.0.0.10",
        },
        body: JSON.stringify({
          locationIds: ["delhi-dwarka"],
        }),
      });

      const res = await POST(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.totalLocations).toBe(1);
      expect(json.observations[0].locationId).toBe("delhi-dwarka");
    });

    it("rejects payloads exceeding 32 KB with 413 Payload Too Large", async () => {
      const hugeString = "x".repeat(35 * 1024);
      const req = new NextRequest("http://localhost:3000/api/community/air-quality", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "10.0.0.11",
        },
        body: hugeString,
      });

      const res = await POST(req);
      const json = await res.json();

      expect(res.status).toBe(413);
      expect(json.code).toBe("PAYLOAD_TOO_LARGE");
    });

    it("rejects malformed JSON on POST with 400 Bad Request", async () => {
      const req = new NextRequest("http://localhost:3000/api/community/air-quality", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "10.0.0.12",
        },
        body: "{ malformed json",
      });

      const res = await POST(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.code).toBe("INVALID_JSON");
    });
  });
});
