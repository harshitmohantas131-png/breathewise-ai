import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { generateDailyRoutine } from "@/lib/ai/routine-planner";
import { resetCachedClient } from "@/lib/ai/gemini-client";
import { DailyRoutineContextSnapshot } from "@/types/routine";

// Mock @google/genai module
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

describe("Gemini Daily Routine Planner Service", () => {
  const originalEnv = process.env;

  const validSnapshot: DailyRoutineContextSnapshot = {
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
    period: "morning",
    airQualityContext: "High PM2.5 in morning due to boundary layer inversion.",
    recommendedActivities: ["Indoor exercise", "Work from home if possible"],
    activitiesToAvoid: ["Outdoor morning jogging"],
    indoorActions: ["Run HEPA filter on high"],
    outdoorActions: ["Wear N95 respirator if stepping out"],
    reasoning: "Diurnal inversion traps vehicle exhaust near ground.",
    confidence: "high",
  };

  const validRoutineResponseJson = {
    date: "2026-11-20",
    locationLabel: "New Delhi (Central)",
    dataAvailability: "full_forecast",
    overallSummary: "Elevated particulate pollution in morning and evening windows.",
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

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    process.env.GEMINI_API_KEY = "test-mock-gemini-key";
    resetCachedClient();
  });

  afterEach(() => {
    process.env = originalEnv;
    resetCachedClient();
  });

  it("throws clear error when GEMINI_API_KEY is not configured", async () => {
    delete process.env.GEMINI_API_KEY;
    resetCachedClient();

    await expect(
      generateDailyRoutine({
        contextSnapshot: validSnapshot,
      })
    ).rejects.toThrow("GEMINI_API_KEY is not configured in the server environment");
  });

  it("generates and validates a structured daily routine plan", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify(validRoutineResponseJson),
    });

    const result = await generateDailyRoutine({
      contextSnapshot: validSnapshot,
      preferences: {
        householdType: "family",
        commuteMode: "public_transport",
      },
    });

    expect(result.routine).toBeDefined();
    expect(result.routine.date).toBe("2026-11-20");
    expect(result.routine.locationLabel).toBe("New Delhi (Central)");
    expect(result.routine.morning.period).toBe("morning");
    expect(result.routine.sustainableAlternatives).toHaveLength(2);
  });

  it("passes practical preferences safely inside untrusted_client_data", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify(validRoutineResponseJson),
    });

    await generateDailyRoutine({
      contextSnapshot: validSnapshot,
      preferences: {
        householdType: "family",
        commuteMode: "public_transport",
        outdoorActivityFrequency: "occasional",
      },
    });

    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    const callArgs = mockGenerateContent.mock.calls[0][0];
    const promptText = callArgs.contents;

    // Verify practical preferences are present and structured
    expect(promptText).toContain('"household_type": "family"');
    expect(promptText).toContain('"commute_mode": "public_transport"');
    expect(promptText).toContain('"outdoor_activity_frequency": "occasional"');
    // Verify no health notes field is accepted or serialized
    expect(promptText).not.toContain('"notes"');
  });

  it("throws validation error when model produces malformed or missing fields", async () => {
    const invalidJson = { ...validRoutineResponseJson } as Record<string, unknown>;
    delete invalidJson.morning; // Missing required diurnal section

    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify(invalidJson),
    });

    await expect(
      generateDailyRoutine({
        contextSnapshot: validSnapshot,
      })
    ).rejects.toThrow("Routine model response contract validation failed");
  });

  it("rejects model outputs that invent unsupported quantitative emission claims", async () => {
    const fabricatedJson = {
      ...validRoutineResponseJson,
      sustainableAlternatives: [
        "Taking the metro saved 4.2 kg of CO2 today.",
      ],
    };

    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify(fabricatedJson),
    });

    await expect(
      generateDailyRoutine({
        contextSnapshot: validSnapshot,
      })
    ).rejects.toThrow("Model produced unsupported quantitative emission claims");
  });

  it("maps rate-limit errors safely", async () => {
    mockGenerateContent.mockRejectedValueOnce(
      new Error("429 RESOURCE_EXHAUSTED: Quota exceeded")
    );

    await expect(
      generateDailyRoutine({
        contextSnapshot: validSnapshot,
      })
    ).rejects.toThrow("Gemini API rate limit exceeded");
  });

  it("maps invalid authentication errors safely", async () => {
    mockGenerateContent.mockRejectedValueOnce(
      new Error("401 API_KEY_INVALID: Key not valid")
    );

    await expect(
      generateDailyRoutine({
        contextSnapshot: validSnapshot,
      })
    ).rejects.toThrow("Gemini API authentication failed");
  });
});

