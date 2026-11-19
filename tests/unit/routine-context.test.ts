import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getDiurnalPeriod,
  aggregateDiurnalForecast,
  getTrustedRoutineContext,
  formatRoutineContextForPrompt,
} from "@/lib/ai/routine-context";
import { openWeatherProvider } from "@/lib/aq/providers/openweather-provider";
import { HourlyForecastItem, AirQualityReading } from "@/types/aqi";

describe("Routine Context & Telemetry Aggregation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("getDiurnalPeriod", () => {
    // In Delhi (77.2°E), IST offset is +5.5 hours
    it("classifies local 08:30 as morning", () => {
      // 03:00 UTC + 5.5 hours = 08:30 IST -> morning
      const period = getDiurnalPeriod("2026-11-20T03:00:00.000Z", 77.209);
      expect(period).toBe("morning");
    });

    it("classifies local 14:00 as afternoon", () => {
      // 08:30 UTC + 5.5 hours = 14:00 IST -> afternoon
      const period = getDiurnalPeriod("2026-11-20T08:30:00.000Z", 77.209);
      expect(period).toBe("afternoon");
    });

    it("classifies local 18:30 as evening", () => {
      // 13:00 UTC + 5.5 hours = 18:30 IST -> evening
      const period = getDiurnalPeriod("2026-11-20T13:00:00.000Z", 77.209);
      expect(period).toBe("evening");
    });

    it("classifies local 23:30 as night", () => {
      // 18:00 UTC + 5.5 hours = 23:30 IST -> night
      const period = getDiurnalPeriod("2026-11-20T18:00:00.000Z", 77.209);
      expect(period).toBe("night");
    });

    it("classifies local 04:00 as night", () => {
      // 22:30 UTC + 5.5 hours = 04:00 IST -> night
      const period = getDiurnalPeriod("2026-11-20T22:30:00.000Z", 77.209);
      expect(period).toBe("night");
    });
  });

  describe("aggregateDiurnalForecast", () => {
    it("groups 24 hourly forecast items into 4 diurnal bins with metrics", () => {
      const mockItems: HourlyForecastItem[] = [];
      const baseTime = new Date("2026-11-20T00:00:00.000Z").getTime();

      for (let h = 0; h < 24; h++) {
        mockItems.push({
          timestamp: new Date(baseTime + h * 3600 * 1000).toISOString(),
          aqi: (h % 5) + 1,
          category: "moderate",
          dominantPollutant: h % 2 === 0 ? "pm25" : "pm10",
          providerIndex: (((h % 5) + 1) as unknown) as any,
          pollutants: {
            pm25: 50 + h * 5,
            pm10: 100 + h * 5,
            no2: 30,
            so2: 10,
            co: 500,
            o3: 40,
            nh3: 5,
            no: 2,
          },
        });
      }

      const bins = aggregateDiurnalForecast(mockItems, 77.209);
      expect(bins).toHaveLength(4);

      const morningBin = bins.find((b) => b.period === "morning");
      const afternoonBin = bins.find((b) => b.period === "afternoon");
      const eveningBin = bins.find((b) => b.period === "evening");
      const nightBin = bins.find((b) => b.period === "night");

      expect(morningBin).toBeDefined();
      expect(morningBin?.forecastCount).toBeGreaterThan(0);
      expect(morningBin?.avgProviderIndex).toBeDefined();
      expect(morningBin?.maxPm25).toBeGreaterThan(0);

      expect(afternoonBin).toBeDefined();
      expect(afternoonBin?.forecastCount).toBeGreaterThan(0);

      expect(eveningBin).toBeDefined();
      expect(eveningBin?.forecastCount).toBeGreaterThan(0);

      expect(nightBin).toBeDefined();
      expect(nightBin?.forecastCount).toBeGreaterThan(0);
    });

    it("handles empty items gracefully without crashing", () => {
      const bins = aggregateDiurnalForecast([], 77.209);
      expect(bins).toHaveLength(4);
      bins.forEach((bin) => {
        expect(bin.forecastCount).toBe(0);
        expect(bin.timestamps).toHaveLength(0);
        expect(bin.summary).toContain("No specific hourly forecast observations");
      });
    });
  });

  describe("getTrustedRoutineContext", () => {
    const mockReading: AirQualityReading = {
      scale: "openweather",
      aqi: 4,
      category: "poor",
      scaleCategory: {
        openWeatherIndex: 4,
        cpcb: "poor",
        usEpa: "unhealthy",
      },
      dominantPollutant: "pm25",
      pollutants: {
        pm25: 110.5,
        pm10: 180.2,
        no2: 45.1,
        so2: 12.3,
        co: 900,
        o3: 35.6,
        nh3: 8.2,
        no: 4.1,
      },
      timestamp: "2026-11-20T08:00:00.000Z",
      location: {
        city: "New Delhi",
        region: "National Capital Region",
        country: "India",
        latitude: 28.6139,
        longitude: 77.209,
      },
      healthRecommendations: {
        generalPopulation: "Limit prolonged outdoor exertion",
        sensitiveGroups: "Avoid prolonged outdoor exertion",
        outdoorActivities: "limit-prolonged",
        maskRecommended: true,
        airPurifierRecommended: true,
      },
      provider: "OpenWeather",
      metadata: {
        averagingPeriod: "instantaneous",
        isOfficial24HrCPCBNAQIAvailable: false,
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
        rawProviderIndex: 4,
        indicativeSubIndices: {
          cpcbPM25SubIndex: 260,
          usEpaPM25AQI: 180,
        },
      },
    };

    const mockForecast: HourlyForecastItem[] = [
      {
        timestamp: "2026-11-20T03:00:00.000Z",
        aqi: 4,
        category: "poor",
        dominantPollutant: "pm25",
        providerIndex: 4,
        pollutants: {
          pm25: 115,
          pm10: 190,
          no2: 40,
          so2: 10,
          co: 800,
          o3: 30,
        },
      },
    ];

    it("returns dataAvailability 'full_forecast' when both current and forecast succeed", async () => {
      vi.spyOn(openWeatherProvider, "getCurrentAirQuality").mockResolvedValue(
        mockReading
      );
      vi.spyOn(openWeatherProvider, "getHourlyForecast").mockResolvedValue(
        mockForecast
      );

      const context = await getTrustedRoutineContext({
        latitude: 28.6139,
        longitude: 77.209,
      });

      expect(context.isAvailable).toBe(true);
      expect(context.dataAvailability).toBe("full_forecast");
      expect(context.diurnalForecast).toBeDefined();
      expect(context.currentTelemetry?.openWeatherIndex).toBe(4);
      expect(context.currentTelemetry?.pm25).toBe(110.5);
    });

    it("falls back to 'current_only' when forecast telemetry fails", async () => {
      vi.spyOn(openWeatherProvider, "getCurrentAirQuality").mockResolvedValue(
        mockReading
      );
      vi.spyOn(openWeatherProvider, "getHourlyForecast").mockRejectedValue(
        new Error("Forecast 503 Service Unavailable")
      );

      const context = await getTrustedRoutineContext({
        latitude: 28.6139,
        longitude: 77.209,
      });

      expect(context.isAvailable).toBe(true);
      expect(context.dataAvailability).toBe("current_only");
      expect(context.diurnalForecast).toBeUndefined();
      expect(context.scientificLimitations.some((l) => l.includes("Forecast Telemetry Unavailable"))).toBe(true);
    });

    it("returns 'telemetry_unavailable' when both current and forecast fail", async () => {
      vi.spyOn(openWeatherProvider, "getCurrentAirQuality").mockRejectedValue(
        new Error("Current API Key Invalid")
      );
      vi.spyOn(openWeatherProvider, "getHourlyForecast").mockRejectedValue(
        new Error("Forecast API Key Invalid")
      );

      const context = await getTrustedRoutineContext({
        latitude: 28.6139,
        longitude: 77.209,
      });

      expect(context.isAvailable).toBe(false);
      expect(context.dataAvailability).toBe("telemetry_unavailable");
      expect(context.currentTelemetry).toBeUndefined();
      expect(context.diurnalForecast).toBeUndefined();
    });

    it("handles invalid coordinates by falling back to default reference point", async () => {
      vi.spyOn(openWeatherProvider, "getCurrentAirQuality").mockResolvedValue(
        mockReading
      );
      vi.spyOn(openWeatherProvider, "getHourlyForecast").mockResolvedValue(
        mockForecast
      );

      const context = await getTrustedRoutineContext({
        latitude: 999, // Invalid
        longitude: 77.209,
      });

      expect(context.dataAvailability).toBe("telemetry_unavailable");
      expect(context.unavailabilityReason).toContain("Invalid geographic coordinates");
    });
  });

  describe("formatRoutineContextForPrompt", () => {
    it("formats snapshot cleanly for Gemini input document", () => {
      const snapshot = {
        isAvailable: true,
        dataAvailability: "full_forecast" as const,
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
          pm25: 110,
          pm10: 180,
          no2: 40,
          so2: 10,
          co: 800,
          o3: 30,
        },
        scientificLimitations: [
          "Instantaneous reading, not 24-hr CPCB regulatory average.",
        ],
      };

      const formatted = formatRoutineContextForPrompt(snapshot);
      expect(formatted.data_availability_status).toBe("full_forecast");
      expect(formatted.is_forecast_data_available).toBe(true);
      expect(formatted.current_surface_telemetry).toBeDefined();
    });
  });
});
