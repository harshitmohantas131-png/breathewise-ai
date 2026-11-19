import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getTrustedAirQualityContext,
  formatContextForPrompt,
} from "@/lib/ai/air-quality-context";
import { openWeatherProvider } from "@/lib/aq/providers/openweather-provider";

describe("Air Quality Context Assembly", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const mockReading = {
    scale: "cpcb" as const,
    aqi: 348,
    category: "very-poor" as const,
    scaleCategory: {
      cpcb: "very-poor" as const,
      usEpa: "very-unhealthy" as const,
      openWeatherIndex: 5 as const,
    },
    dominantPollutant: "pm25" as const,
    pollutants: {
      pm25: 182.4,
      pm10: 298.1,
      no2: 45.2,
      so2: 18.7,
      co: 1420.0,
      o3: 28.5,
      nh3: 12.3,
    },
    location: {
      latitude: 28.6139,
      longitude: 77.209,
      city: "New Delhi (Central)",
      country: "India",
    },
    timestamp: "2026-11-19T10:00:00.000Z",
    healthRecommendations: {
      generalPopulation: "Limit prolonged outdoor exertion",
      sensitiveGroups: "Avoid all outdoor physical activity",
      outdoorActivities: "avoid" as const,
      maskRecommended: true,
      airPurifierRecommended: true,
    },
    provider: "OpenWeather",
    metadata: {
      averagingPeriod: "instantaneous" as const,
      isOfficial24HrCPCBNAQIAvailable: false,
      rawProviderIndex: 5 as const,
      indicativeSubIndices: {
        cpcbPM25SubIndex: 348,
        cpcbPM10SubIndex: 248,
        usEpaPM25AQI: 232,
      },
      pollutantUnits: {
        pm25: "µg/m³",
        pm10: "µg/m³",
        no2: "µg/m³",
        so2: "µg/m³",
        co: "µg/m³",
        o3: "µg/m³",
        nh3: "µg/m³",
        no: "µg/m³",
      },
    },
  };

  it("assembles verified live context when provider succeeds", async () => {
    vi.spyOn(openWeatherProvider, "getCurrentAirQuality").mockResolvedValueOnce(
      mockReading
    );

    const context = await getTrustedAirQualityContext({
      latitude: 28.6139,
      longitude: 77.209,
    });

    expect(context.isAvailable).toBe(true);
    expect(context.locationLabel).toContain("New Delhi");
    expect(context.openWeatherIndex).toBe(5);
    expect(context.openWeatherCategory).toBe("Very Poor");
    expect(context.pollutants?.pm25).toBe(182.4);
    expect(context.cpcbIndicative?.subIndex).toBe(348);
    expect(context.cpcbIndicative?.isOfficial24HrCPCBNAQIAvailable).toBe(false);
    expect(context.scientificLimitations.length).toBeGreaterThan(0);
  });

  it("handles provider failure gracefully with educational unavailable context", async () => {
    vi.spyOn(openWeatherProvider, "getCurrentAirQuality").mockRejectedValueOnce(
      new Error("OPENWEATHER_API_KEY is not configured in server environment")
    );

    const context = await getTrustedAirQualityContext({
      latitude: 28.6139,
      longitude: 77.209,
    });

    expect(context.isAvailable).toBe(false);
    expect(context.unavailabilityReason).toContain("OPENWEATHER_API_KEY is not configured");
    expect(context.provider).toContain("None");
  });

  it("handles invalid or NaN coordinates by falling back safely", async () => {
    const context = await getTrustedAirQualityContext({
      latitude: NaN,
      longitude: 77.209,
    });

    expect(context.isAvailable).toBe(false);
    expect(context.unavailabilityReason).toContain("Invalid geographic coordinates");
  });

  it("formats context into secure XML block with strict boundaries for prompt injection resistance", () => {
    const verifiedSnapshot = {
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
      scientificLimitations: [
        "OpenWeather readings are instantaneous, not official 24-hr CPCB averages.",
      ],
    };

    const promptText = formatContextForPrompt(verifiedSnapshot);

    expect(promptText).toContain("<trusted_air_quality_context>");
    expect(promptText).toContain("STATUS: VERIFIED_LIVE_TELEMETRY");
    expect(promptText).toContain("RAW_PROVIDER_INDEX: 5 / 5 (Very Poor)");
    expect(promptText).toContain("INDICATIVE_CPCB_SUBINDEX: 348");
    expect(promptText).toContain("PM2.5: 182.4 µg/m³");
    expect(promptText).toContain("</trusted_air_quality_context>");
  });

  it("formats unavailable context safely instructing model not to fabricate numbers", () => {
    const unavailableSnapshot = {
      isAvailable: false,
      unavailabilityReason: "Provider API key missing",
      locationLabel: "Delhi Central",
      latitude: 28.6139,
      longitude: 77.209,
      timestamp: "2026-11-19T10:00:00.000Z",
      provider: "None",
      scientificLimitations: ["Live environmental telemetry is currently unavailable."],
    };

    const promptText = formatContextForPrompt(unavailableSnapshot);

    expect(promptText).toContain("STATUS: UNAVAILABLE");
    expect(promptText).toContain("Do NOT invent or assume current AQI readings");
  });

  it("formatContextObjectForPrompt specifies geographic and temporal bounds strictly", async () => {
    const { formatContextObjectForPrompt } = await import("@/lib/ai/air-quality-context");

    const verifiedSnapshot = {
      isAvailable: true,
      locationLabel: "New Delhi (Central)",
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
      scientificLimitations: [
        "Observation Scope: Local monitoring vicinity only.",
        "Forecast Telemetry: Predictive forecast data is NOT available.",
      ],
      isForecast: false,
    };

    const contextObj = formatContextObjectForPrompt(verifiedSnapshot);

    expect(contextObj.is_forecast_data_available).toBe(false);
    expect(contextObj.geographic_scope).toContain("Local monitoring station vicinity only");
    expect(contextObj.geographic_scope).toContain("NOT representative of entire city");
    expect(contextObj.temporal_scope).toContain("Predictive forecast is NOT available");
    expect(contextObj.temporal_scope).toContain("cannot predict future hours");
  });
});
