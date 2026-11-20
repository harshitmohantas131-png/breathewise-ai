import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { generatePersonalizedIndoorPlan } from "@/lib/ai/indoor-air-planner";
import { resetCachedClient } from "@/lib/ai/gemini-client";
import { EnvironmentalContextSnapshot } from "@/types/assistant";
import { VentilationRecommendation } from "@/types/indoor-air";

const mockGenerateContent = vi.fn();

vi.mock("@google/genai", () => {
  return {
    GoogleGenAI: vi.fn().mockImplementation(() => ({
      models: {
        generateContent: mockGenerateContent,
      },
    })),
    Type: {
      OBJECT: "OBJECT",
      STRING: "STRING",
      NUMBER: "NUMBER",
      INTEGER: "INTEGER",
      BOOLEAN: "BOOLEAN",
      ARRAY: "ARRAY",
    },
  };
});

describe("Gemini Indoor Air Planner Service", () => {
  const originalEnv = process.env;

  const validSnapshot: EnvironmentalContextSnapshot = {
    isAvailable: true,
    locationLabel: "New Delhi (Central)",
    latitude: 28.6139,
    longitude: 77.209,
    timestamp: "2026-11-20T08:00:00.000Z",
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

  const validVentRec: VentilationRecommendation = {
    status: "keep_windows_closed_during_high_pollution",
    headline: "Elevated Outdoor Smog — Keep Windows Closed",
    summary: "Outdoor particulate levels are high. Keep windows closed.",
    rationale: "Outdoor PM2.5 rapidly infiltrates living spaces.",
    outdoorConditionSummary: "Outdoor PM2.5 is 115 µg/m³.",
    cautions: ["Run kitchen exhaust while cooking."],
    indoorBuildupWarning: "Closing windows causes indoor CO2 and fumes to accumulate.",
    generatedAt: "2026-11-20T08:00:00.000Z",
  };

  const validPlanResponseJson = {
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

  beforeEach(() => {
    vi.clearAllMocks();
    resetCachedClient();
    process.env = { ...originalEnv, GEMINI_API_KEY: "test-api-key" };
  });

  afterEach(() => {
    process.env = originalEnv;
    resetCachedClient();
  });

  it("successfully generates a structured indoor protection plan", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify(validPlanResponseJson),
    });

    const result = await generatePersonalizedIndoorPlan({
      contextSnapshot: validSnapshot,
      ventilationRecommendation: validVentRec,
      preferences: {
        homeType: "apartment",
        ventilationType: "windows_only",
        airPurifierCount: "one",
        primaryConcern: "outdoor_infiltration",
      },
    });

    expect(result.plan.summary).toContain("Mitigate indoor exposure");
    expect(result.plan.priorityActions.length).toBe(3);
    expect(result.plan.roomSpecificAdvice.length).toBe(5);
    expect(result.model).toBe("gemini-3.8-flash");
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });

  it("respects dynamic model override from options and env", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify(validPlanResponseJson),
    });

    const result = await generatePersonalizedIndoorPlan({
      contextSnapshot: validSnapshot,
      ventilationRecommendation: validVentRec,
      modelName: "gemini-custom-override",
    });

    expect(result.model).toBe("gemini-custom-override");
    const callArgs = mockGenerateContent.mock.calls[0][0];
    expect(callArgs.model).toBe("gemini-custom-override");
  });

  it("segregates untrusted client data in the prompt payload", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify(validPlanResponseJson),
    });

    await generatePersonalizedIndoorPlan({
      contextSnapshot: validSnapshot,
      ventilationRecommendation: validVentRec,
      preferences: {
        homeType: "apartment",
        ventilationType: "windows_only",
        primaryConcern: "cooking_smoke",
      },
    });

    const promptText = mockGenerateContent.mock.calls[0][0].contents;
    expect(promptText).toContain("trusted_environmental_telemetry");
    expect(promptText).toContain("untrusted_client_data");
    expect(promptText).toContain("cooking_smoke");
  });

  it("handles timeout gracefully", async () => {
    const abortError = new Error("Request aborted");
    abortError.name = "AbortError";
    mockGenerateContent.mockRejectedValueOnce(abortError);

    await expect(
      generatePersonalizedIndoorPlan({
        contextSnapshot: validSnapshot,
        ventilationRecommendation: validVentRec,
        timeoutMs: 100,
      })
    ).rejects.toThrow(/timed out/);
  });

  it("handles missing API key configuration", async () => {
    delete process.env.GEMINI_API_KEY;
    resetCachedClient();

    await expect(
      generatePersonalizedIndoorPlan({
        contextSnapshot: validSnapshot,
        ventilationRecommendation: validVentRec,
      })
    ).rejects.toThrow(/GEMINI_API_KEY is not configured/);
  });

  it("throws error if candidate response is empty", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: "",
    });

    await expect(
      generatePersonalizedIndoorPlan({
        contextSnapshot: validSnapshot,
        ventilationRecommendation: validVentRec,
      })
    ).rejects.toThrow(/empty candidate response/);
  });
});
