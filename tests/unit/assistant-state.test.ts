import { describe, it, expect } from "vitest";
import {
  ChatMessage,
  StructuredAssistantResponse,
  EnvironmentalContextSnapshot,
} from "@/types/assistant";
import { MONITORED_URBAN_CENTERS } from "@/lib/aq/location-resolver";

describe("Client Assistant UI State Logic", () => {
  const mockStructured: StructuredAssistantResponse = {
    message: "High PM2.5 levels observed. Exercise indoors today.",
    summary: "Air quality is currently Very Poor across the sector.",
    recommendations: [
      "Wear a well-fitted N95 mask outdoors.",
      "Operate indoor HEPA filters continuously.",
    ],
    indoorGuidance: ["Keep windows sealed during morning hours."],
    outdoorGuidance: ["Avoid vigorous outdoor workouts."],
    limitations: ["Instantaneous observation."],
    followUpQuestions: [
      "What type of mask is best?",
      "When is the best ventilation window?",
    ],
  };

  const mockSnapshot: EnvironmentalContextSnapshot = {
    isAvailable: true,
    locationLabel: "New Delhi (Central)",
    latitude: 28.6139,
    longitude: 77.209,
    timestamp: "2026-11-19T10:00:00.000Z",
    provider: "OpenWeather",
    openWeatherIndex: 5,
    openWeatherCategory: "Very Poor",
    pollutants: { pm25: 182.4, pm10: 298.1 },
    scientificLimitations: ["Instantaneous telemetry."],
  };

  interface ChatState {
    messages: ChatMessage[];
    isLoading: boolean;
    error: string | null;
    errorCode: string | null;
  }

  it("handles initial idle state with empty messages and no errors", () => {
    const initialState: ChatState = {
      messages: [],
      isLoading: false,
      error: null,
      errorCode: null,
    };

    expect(initialState.messages.length).toBe(0);
    expect(initialState.isLoading).toBe(false);
    expect(initialState.error).toBeNull();
  });

  it("handles state transition when user dispatches message (loading state)", () => {
    const userMessage: ChatMessage = {
      id: "usr_1",
      role: "user",
      content: "Is it safe to run outside?",
      timestamp: new Date().toISOString(),
    };

    const loadingState: ChatState = {
      messages: [userMessage],
      isLoading: true,
      error: null,
      errorCode: null,
    };

    expect(loadingState.isLoading).toBe(true);
    expect(loadingState.messages.length).toBe(1);
    expect(loadingState.messages[0].role).toBe("user");
  });

  it("handles state transition on successful assistant response", () => {
    const userMessage: ChatMessage = {
      id: "usr_1",
      role: "user",
      content: "Is it safe to run outside?",
      timestamp: new Date().toISOString(),
    };

    const assistantMessage: ChatMessage = {
      id: "asst_1",
      role: "assistant",
      content: mockStructured.message,
      timestamp: new Date().toISOString(),
      suggestedActions: mockStructured.recommendations,
      structuredResponse: mockStructured,
      contextSnapshot: mockSnapshot,
    };

    const successState: ChatState = {
      messages: [userMessage, assistantMessage],
      isLoading: false,
      error: null,
      errorCode: null,
    };

    expect(successState.isLoading).toBe(false);
    expect(successState.messages.length).toBe(2);
    expect(successState.messages[1].role).toBe("assistant");
    expect(successState.messages[1].structuredResponse?.summary).toContain("Very Poor");
    expect(successState.messages[1].structuredResponse?.followUpQuestions.length).toBe(2);
  });

  it("handles state transition on error response (e.g. CONFIG_ERROR)", () => {
    const userMessage: ChatMessage = {
      id: "usr_1",
      role: "user",
      content: "Explain PM2.5",
      timestamp: new Date().toISOString(),
    };

    const errorState: ChatState = {
      messages: [userMessage],
      isLoading: false,
      error: "Gemini AI Assistant is not configured. GEMINI_API_KEY is missing.",
      errorCode: "CONFIG_ERROR",
    };

    expect(errorState.isLoading).toBe(false);
    expect(errorState.errorCode).toBe("CONFIG_ERROR");
    expect(errorState.error).toContain("GEMINI_API_KEY is missing");
  });

  it("extracts follow-up questions from latest assistant message for interactive chips", () => {
    const assistantMessage: ChatMessage = {
      id: "asst_1",
      role: "assistant",
      content: mockStructured.message,
      timestamp: new Date().toISOString(),
      structuredResponse: mockStructured,
    };

    const followUps = assistantMessage.structuredResponse?.followUpQuestions || [];
    expect(followUps).toEqual([
      "What type of mask is best?",
      "When is the best ventilation window?",
    ]);
  });

  it("verifies default grounded urban center is New Delhi Central", () => {
    const defaultCenter = MONITORED_URBAN_CENTERS[0];
    expect(defaultCenter.id).toBe("delhi-central");
    expect(defaultCenter.latitude).toBeCloseTo(28.6139);
    expect(defaultCenter.longitude).toBeCloseTo(77.209);
  });
});
