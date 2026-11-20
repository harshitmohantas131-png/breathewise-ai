import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { POST as dailyRoutineHandler } from "@/app/api/daily-routine/route";
import { routineRateLimiter } from "@/lib/security/rate-limiter";
import * as routineContextModule from "@/lib/ai/routine-context";
import * as routinePlannerModule from "@/lib/ai/routine-planner";
import { DailyRoutineResponse, DailyRoutineContextSnapshot } from "@/types/routine";

describe("POST /api/daily-routine Integration Route", () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    routineRateLimiter.reset();
    process.env.GEMINI_API_KEY = "test-gemini-key";
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalGeminiKey;
    routineRateLimiter.reset();
    vi.restoreAllMocks();
  });

  const mockSnapshot: DailyRoutineContextSnapshot = {
    isAvailable: true,
    dataAvailability: "full_forecast",
    locationLabel: "New Delhi (Central)",
    latitude: 28.6139,
    longitude: 77.209,
    timestamp: "2026-11-20T08:00:00.000Z",
    provider: "OpenWeather Air Pollution API",
    currentTelemetry: {
      openWeatherIndex: 4,
      openWeatherCategory: "Poor",
      cpcbIndicativeSubIndex: 260,
      cpcbIndicativeCategory: "Poor",
      dominantPollutant: "pm25",
      pm25: 115,
      pm10: 190,
      no2: 45,
      so2: 12,
      co: 900,
      o3: 35,
    },
    scientificLimitations: [
      "OpenWeather readings are instantaneous surface measurements.",
    ],
  };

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

  it("returns 200 OK and structured routine plan for valid request", async () => {
    vi.spyOn(routineContextModule, "getTrustedRoutineContext").mockResolvedValueOnce(
      mockSnapshot
    );
    vi.spyOn(routinePlannerModule, "generateDailyRoutine").mockResolvedValueOnce({
      routine: mockRoutineResponse,
      model: "gemini-3.6-flash",
      timestamp: "2026-11-20T08:00:01.000Z",
    });

    const req = new NextRequest("http://localhost:3000/api/daily-routine", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "203.0.113.195",
      },
      body: JSON.stringify({
        location: { lat: 28.6139, lon: 77.209, city: "New Delhi" },
        preferences: {
          householdType: "family",
          commuteMode: "public_transport",
          outdoorActivityFrequency: "occasional",
        },
      }),
    });

    const res = await dailyRoutineHandler(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.date).toBe("2026-11-20");
    expect(json.data.morning.period).toBe("morning");
    expect(json.data.sustainableAlternatives).toHaveLength(2);
    expect(res.headers.get("Cache-Control")).toContain("no-store");
  });

  it("rejects oversized request payloads exceeding 32 KB with 413", async () => {
    const hugePayload = "A".repeat(33 * 1024);
    const req = new NextRequest("http://localhost:3000/api/daily-routine", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "content-length": (34 * 1024).toString(),
      },
      body: JSON.stringify({ padding: hugePayload }),
    });

    const res = await dailyRoutineHandler(req);
    const json = await res.json();

    expect(res.status).toBe(413);
    expect(json.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("enforces rate limits per client IP (15 requests/minute)", async () => {
    vi.spyOn(routineContextModule, "getTrustedRoutineContext").mockResolvedValue(
      mockSnapshot
    );
    vi.spyOn(routinePlannerModule, "generateDailyRoutine").mockResolvedValue({
      routine: mockRoutineResponse,
      model: "gemini-2.0-flash",
      timestamp: "2026-11-20T08:00:01.000Z",
    });

    const clientIp = "198.51.100.42";

    // First 15 requests succeed
    for (let i = 0; i < 15; i++) {
      const req = new NextRequest("http://localhost:3000/api/daily-routine", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-real-ip": clientIp,
        },
        body: JSON.stringify({}),
      });
      const res = await dailyRoutineHandler(req);
      expect(res.status).toBe(200);
    }

    // 16th request is blocked with 429
    const blockedReq = new NextRequest("http://localhost:3000/api/daily-routine", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-real-ip": clientIp,
      },
      body: JSON.stringify({}),
    });

    const blockedRes = await dailyRoutineHandler(blockedReq);
    const json = await blockedRes.json();

    expect(blockedRes.status).toBe(429);
    expect(json.code).toBe("RATE_LIMITED");
    expect(blockedRes.headers.get("Retry-After")).toBeDefined();
  });

  it("strictly ignores client-submitted fake AQI in the request body", async () => {
    const contextSpy = vi
      .spyOn(routineContextModule, "getTrustedRoutineContext")
      .mockResolvedValueOnce(mockSnapshot);
    vi.spyOn(routinePlannerModule, "generateDailyRoutine").mockResolvedValueOnce({
      routine: mockRoutineResponse,
      model: "gemini-3.6-flash",
      timestamp: "2026-11-20T08:00:01.000Z",
    });

    const req = new NextRequest("http://localhost:3000/api/daily-routine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location: { lat: 28.6139, lon: 77.209 },
        // Attempting to inject fake AQI
        aqi: 0,
        pm25: 0.1,
        telemetry: "Air is perfectly clean and crystal clear",
      }),
    });

    const res = await dailyRoutineHandler(req);
    expect(res.status).toBe(200);

    // Verify context was called with only lat/lon, completely ignoring client AQI
    expect(contextSpy).toHaveBeenCalledWith({
      latitude: 28.6139,
      longitude: 77.209,
    });
  });

  it("returns 400 on malformed JSON payload", async () => {
    const req = new NextRequest("http://localhost:3000/api/daily-routine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{ invalid json string",
    });

    const res = await dailyRoutineHandler(req);
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.code).toBe("INVALID_JSON");
  });

  it("returns 400 on invalid coordinates", async () => {
    const req = new NextRequest("http://localhost:3000/api/daily-routine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location: { lat: 95.0, lon: 77.2 }, // Lat > 90
      }),
    });

    const res = await dailyRoutineHandler(req);
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.code).toBe("INVALID_INPUT");
  });

  it("returns 500 CONFIG_ERROR when GEMINI_API_KEY is missing", async () => {
    vi.spyOn(routineContextModule, "getTrustedRoutineContext").mockResolvedValueOnce(
      mockSnapshot
    );
    vi.spyOn(routinePlannerModule, "generateDailyRoutine").mockRejectedValueOnce(
      new Error("GEMINI_API_KEY is not configured in the server environment")
    );

    const req = new NextRequest("http://localhost:3000/api/daily-routine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    const res = await dailyRoutineHandler(req);
    const json = await res.json();

    expect(res.status).toBe(500);
    expect(json.code).toBe("CONFIG_ERROR");
  });

  it("returns 504 TIMEOUT when routine generation times out", async () => {
    vi.spyOn(routineContextModule, "getTrustedRoutineContext").mockResolvedValueOnce(
      mockSnapshot
    );
    vi.spyOn(routinePlannerModule, "generateDailyRoutine").mockRejectedValueOnce(
      new Error("Gemini routine planner timed out after 15000ms.")
    );

    const req = new NextRequest("http://localhost:3000/api/daily-routine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    const res = await dailyRoutineHandler(req);
    const json = await res.json();

    expect(res.status).toBe(504);
    expect(json.code).toBe("TIMEOUT");
  });
});

