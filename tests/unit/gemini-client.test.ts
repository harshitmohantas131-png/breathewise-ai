import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  getGeminiClient,
  resetCachedClient,
  DEFAULT_GEMINI_MODEL,
  generateAssistantResponse,
} from "@/lib/ai/gemini-client";
import { GoogleGenAI } from "@google/genai";
import { EnvironmentalContextSnapshot } from "@/types/assistant";

describe("Gemini Server Client & Assistant Generator", () => {
  const originalEnv = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;

  beforeEach(() => {
    resetCachedClient();
    process.env.GEMINI_API_KEY = "mock-gemini-test-key";
    process.env.GEMINI_MODEL = "gemini-2.0-flash";
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalEnv;
    process.env.GEMINI_MODEL = originalModel;
    resetCachedClient();
    vi.restoreAllMocks();
  });

  const mockContext: EnvironmentalContextSnapshot = {
    isAvailable: true,
    locationLabel: "Delhi Central",
    latitude: 28.6139,
    longitude: 77.209,
    timestamp: "2026-11-19T10:00:00.000Z",
    provider: "OpenWeather",
    openWeatherIndex: 5,
    openWeatherCategory: "Very Poor",
    pollutants: { pm25: 182.4, pm10: 298.1 },
    cpcbIndicative: {
      dominantPollutant: "pm25",
      subIndex: 348,
      category: "Very Poor",
      isOfficial24HrCPCBNAQIAvailable: false,
    },
    usEpaAqi: { aqi: 232, category: "Very Unhealthy" },
    scientificLimitations: ["Instantaneous observation."],
  };

  const validModelResponseText = JSON.stringify({
    message: "High PM2.5 levels observed. Exercise indoors today.",
    summary: "Air quality is Very Poor due to meteorological inversions.",
    recommendations: ["Wear an N95 mask outside", "Seal room windows during peak traffic"],
    indoorGuidance: ["Operate HEPA filtration"],
    outdoorGuidance: ["Reschedule morning run to mid-afternoon"],
    limitations: ["Observation is instantaneous, not official 24-hr CPCB NAQI"],
    followUpQuestions: ["What mask type is recommended?", "When will smog clear?"],
  });

  it("throws clear error when GEMINI_API_KEY is not defined in server environment", () => {
    delete process.env.GEMINI_API_KEY;
    resetCachedClient();

    expect(() => getGeminiClient()).toThrow("GEMINI_API_KEY is not configured");
  });

  it("instantiates and caches GoogleGenAI client singleton when key is set", () => {
    const client1 = getGeminiClient();
    const client2 = getGeminiClient();

    expect(client1).toBeInstanceOf(GoogleGenAI);
    expect(client1).toBe(client2);
  });

  it("successfully invokes Gemini and validates structured response", async () => {
    const client = getGeminiClient();
    vi.spyOn(client.models, "generateContent").mockResolvedValueOnce({
      text: validModelResponseText,
    } as unknown as Awaited<ReturnType<typeof client.models.generateContent>>);

    const result = await generateAssistantResponse({
      userMessage: "Should I go for a jog right now?",
      contextSnapshot: mockContext,
    });

    expect(result.structuredResponse.summary).toContain("Air quality is Very Poor");
    expect(result.structuredResponse.recommendations.length).toBe(2);
    expect(result.model).toBe("gemini-2.0-flash");
    expect(result.timestamp).toBeDefined();
  });

  it("handles request timeout properly", async () => {
    const client = getGeminiClient();
    vi.spyOn(client.models, "generateContent").mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          const error = new Error("The operation was aborted");
          error.name = "AbortError";
          setTimeout(() => reject(error), 20);
        })
    );

    await expect(
      generateAssistantResponse({
        userMessage: "Hello",
        contextSnapshot: mockContext,
        timeoutMs: 10,
      })
    ).rejects.toThrow(/timed out/);
  });

  it("maps authentication errors cleanly", async () => {
    const client = getGeminiClient();
    vi.spyOn(client.models, "generateContent").mockRejectedValueOnce(
      new Error("API_KEY_INVALID: Requested entity was not found")
    );

    await expect(
      generateAssistantResponse({
        userMessage: "Hello",
        contextSnapshot: mockContext,
      })
    ).rejects.toThrow("Gemini API authentication failed");
  });

  it("maps upstream rate limiting (RESOURCE_EXHAUSTED) cleanly", async () => {
    const client = getGeminiClient();
    vi.spyOn(client.models, "generateContent").mockRejectedValueOnce(
      new Error("429 RESOURCE_EXHAUSTED: Rate limit exceeded")
    );

    await expect(
      generateAssistantResponse({
        userMessage: "Hello",
        contextSnapshot: mockContext,
      })
    ).rejects.toThrow("Gemini API rate limit exceeded");
  });

  it("fails safely when model returns malformed non-JSON text", async () => {
    const client = getGeminiClient();
    vi.spyOn(client.models, "generateContent").mockResolvedValueOnce({
      text: "Sorry, I cannot answer right now.",
    } as unknown as Awaited<ReturnType<typeof client.models.generateContent>>);

    await expect(
      generateAssistantResponse({
        userMessage: "Hello",
        contextSnapshot: mockContext,
      })
    ).rejects.toThrow("Model response validation failed");
  });
});
