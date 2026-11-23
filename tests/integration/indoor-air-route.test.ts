import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { POST as indoorAirHandler } from "@/app/api/indoor-air/route";
import { indoorAirRateLimiter } from "@/lib/security/rate-limiter";
import * as airQualityContextModule from "@/lib/ai/air-quality-context";
import * as indoorPlannerModule from "@/lib/ai/indoor-air-planner";
import { EnvironmentalContextSnapshot } from "@/types/assistant";
import { PersonalizedIndoorPlan } from "@/types/indoor-air";

describe("POST /api/indoor-air Integration Route", () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    indoorAirRateLimiter.reset();
    process.env.GEMINI_API_KEY = "test-gemini-key";
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalGeminiKey;
    indoorAirRateLimiter.reset();
    vi.restoreAllMocks();
  });

  const mockSnapshot: EnvironmentalContextSnapshot = {
    isAvailable: true,
    locationLabel: "New Delhi (Central)",
    latitude: 28.6139,
    longitude: 77.209,
    timestamp: new Date().toISOString(),
    provider: "OpenWeather",
    openWeatherIndex: 4,
    openWeatherCategory: "Poor",
    pollutants: {
      pm25: 115,
      pm10: 190,
      no2: 45,
      co: 900,
    },
    cpcbIndicative: {
      dominantPollutant: "pm25",
      subIndex: 260,
      category: "Poor",
      isOfficial24HrCPCBNAQIAvailable: false,
    },
    scientificLimitations: [
      "OpenWeather readings are instantaneous surface measurements.",
    ],
  };

  const mockPlan: PersonalizedIndoorPlan = {
    summary:
      "Mitigate indoor exposure by maintaining window seals and operating portable HEPA filtration.",
    priorityActions: [
      "Keep living room and bedroom windows closed during peak smog hours.",
      "Run bedroom True HEPA air purifier on medium/sleep speed.",
      "Switch on kitchen exhaust chimney before cooking and keep running for 10 minutes after.",
    ],
    roomSpecificAdvice: [
      {
        room: "living_room",
        roomName: "Living Room & Entryway",
        advice: "Establish a shoes-off policy and keep balcony doors shut.",
      },
      {
        room: "bedroom",
        roomName: "Bedrooms",
        advice: "Keep windows shut and operate purifier continuously overnight.",
      },
      {
        room: "kitchen",
        roomName: "Kitchen",
        advice: "Operate kitchen chimney venting outdoors while cooking.",
      },
      {
        room: "bathroom",
        roomName: "Bathroom",
        advice: "Run exhaust fan to purge moisture and prevent mold.",
      },
      {
        room: "study_kids_room",
        roomName: "Study & Children's Room",
        advice: "Run certified HEPA filter with zero ozone emissions.",
      },
    ],
    purifierOptimizationPlan: [
      "Place purifiers at least 1-2 feet away from walls for unobstructed airflow.",
      "Target at least 4 ACH in high-occupancy rooms.",
    ],
    maintenanceChecklist: [
      "Wash mesh pre-filters every 2-4 weeks.",
      "Inspect True HEPA filters every 6 months.",
    ],
    limitations: [
      "Outdoor monitoring stations do not measure indoor air quality directly.",
      "HEPA filters do not capture carbon monoxide or volatile gases.",
    ],
    generatedAt: "2026-11-20T08:00:00.000Z",
  };

  it("returns 200 with full IndoorAirResponse contract on valid request", async () => {
    vi.spyOn(airQualityContextModule, "getTrustedAirQualityContext").mockResolvedValueOnce(mockSnapshot);
    vi.spyOn(indoorPlannerModule, "generatePersonalizedIndoorPlan").mockResolvedValueOnce({
      plan: mockPlan,
      model: "gemini-3.8-flash",
      timestamp: "2026-11-20T08:00:00.000Z",
    });

    const request = new NextRequest("http://localhost:3000/api/indoor-air", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        locationLabel: "New Delhi (Central)",
        latitude: 28.6139,
        longitude: 77.209,
        preferences: {
          homeType: "apartment",
          ventilationType: "windows_only",
        },
      }),
    });

    const response = await indoorAirHandler(request);
    expect(response.status).toBe(200);

    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.data.locationLabel).toBe("New Delhi (Central)");
    expect(json.data.telemetryAvailable).toBe(true);
    expect(json.data.ventilationRecommendation.status).toBe("keep_windows_closed_during_high_pollution");
    expect(json.data.roomGuides.length).toBe(5);
    expect(json.data.purifierEducation.ozoneGeneratorWarning).toContain("CRITICAL HEALTH WARNING");
    expect(json.data.scientificAttributions.length).toBeGreaterThan(0);
    expect(json.data.personalizedPlan.summary).toBe(mockPlan.summary);

    // Verify cache control header
    expect(response.headers.get("Cache-Control")).toContain("no-store");
  });

  it("enforces 32 KB request size limit via Content-Length header", async () => {
    const request = new NextRequest("http://localhost:3000/api/indoor-air", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": "35000",
      },
      body: JSON.stringify({ test: "large" }),
    });

    const response = await indoorAirHandler(request);
    expect(response.status).toBe(413);

    const json = await response.json();
    expect(json.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("enforces 32 KB request size limit on raw body payload", async () => {
    const hugePadding = "a".repeat(33 * 1024);
    const request = new NextRequest("http://localhost:3000/api/indoor-air", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ padding: hugePadding }),
    });

    const response = await indoorAirHandler(request);
    expect(response.status).toBe(413);

    const json = await response.json();
    expect(json.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("enforces IP rate limiting and returns 429 after 15 requests", async () => {
    vi.spyOn(airQualityContextModule, "getTrustedAirQualityContext").mockResolvedValue(mockSnapshot);
    vi.spyOn(indoorPlannerModule, "generatePersonalizedIndoorPlan").mockResolvedValue({
      plan: mockPlan,
      model: "gemini-3.8-flash",
      timestamp: "2026-11-20T08:00:00.000Z",
    });

    // Make 15 requests
    for (let i = 0; i < 15; i++) {
      const req = new NextRequest("http://localhost:3000/api/indoor-air", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "CF-Connecting-IP": "203.0.113.195",
        },
        body: JSON.stringify({ locationLabel: "Delhi" }),
      });
      const res = await indoorAirHandler(req);
      expect(res.status).toBe(200);
    }

    // 16th request must be rate limited
    const rateLimitedReq = new NextRequest("http://localhost:3000/api/indoor-air", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "CF-Connecting-IP": "203.0.113.195",
      },
      body: JSON.stringify({ locationLabel: "Delhi" }),
    });

    const res = await indoorAirHandler(rateLimitedReq);
    expect(res.status).toBe(429);

    const json = await res.json();
    expect(json.code).toBe("RATE_LIMITED");
    expect(res.headers.get("Retry-After")).toBeDefined();
  });

  it("rejects malformed JSON payload with 400 INVALID_JSON", async () => {
    const request = new NextRequest("http://localhost:3000/api/indoor-air", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{ not json: ",
    });

    const response = await indoorAirHandler(request);
    expect(response.status).toBe(400);

    const json = await response.json();
    expect(json.code).toBe("INVALID_JSON");
  });

  it("rejects invalid input schema with 400 VALIDATION_FAILED", async () => {
    const request = new NextRequest("http://localhost:3000/api/indoor-air", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        latitude: 999, // invalid latitude
      }),
    });

    const response = await indoorAirHandler(request);
    expect(response.status).toBe(400);

    const json = await response.json();
    expect(json.code).toBe("VALIDATION_FAILED");
  });

  it("handles upstream Gemini timeout with 504 TIMEOUT", async () => {
    vi.spyOn(airQualityContextModule, "getTrustedAirQualityContext").mockResolvedValueOnce(mockSnapshot);
    vi.spyOn(indoorPlannerModule, "generatePersonalizedIndoorPlan").mockRejectedValueOnce(
      new Error("Gemini indoor air planner timed out after 15000ms.")
    );

    const request = new NextRequest("http://localhost:3000/api/indoor-air", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locationLabel: "Delhi" }),
    });

    const response = await indoorAirHandler(request);
    expect(response.status).toBe(504);

    const json = await response.json();
    expect(json.code).toBe("TIMEOUT");
  });

  it("evaluates stale telemetry (>3 hours) as insufficient_outdoor_data in ventilation recommendation", async () => {
    const staleSnapshot: EnvironmentalContextSnapshot = {
      ...mockSnapshot,
      timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(), // 5 hours old
    };

    vi.spyOn(airQualityContextModule, "getTrustedAirQualityContext").mockResolvedValueOnce(staleSnapshot);
    vi.spyOn(indoorPlannerModule, "generatePersonalizedIndoorPlan").mockResolvedValueOnce({
      plan: mockPlan,
      model: "gemini-3.8-flash",
      timestamp: new Date().toISOString(),
    });

    const request = new NextRequest("http://localhost:3000/api/indoor-air", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locationLabel: "Delhi" }),
    });

    const response = await indoorAirHandler(request);
    expect(response.status).toBe(200);

    const json = await response.json();
    expect(json.data.ventilationRecommendation.status).toBe("insufficient_outdoor_data");
    expect(json.data.ventilationRecommendation.rationale).toContain("stale");
  });

  it("handles unconfigured GEMINI_API_KEY with 500 CONFIG_ERROR", async () => {
    vi.spyOn(airQualityContextModule, "getTrustedAirQualityContext").mockResolvedValueOnce(mockSnapshot);
    vi.spyOn(indoorPlannerModule, "generatePersonalizedIndoorPlan").mockRejectedValueOnce(
      new Error("GEMINI_API_KEY is not configured in server environment.")
    );

    const request = new NextRequest("http://localhost:3000/api/indoor-air", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locationLabel: "Delhi" }),
    });

    const response = await indoorAirHandler(request);
    expect(response.status).toBe(500);

    const json = await response.json();
    expect(json.code).toBe("CONFIG_ERROR");
  });
});

