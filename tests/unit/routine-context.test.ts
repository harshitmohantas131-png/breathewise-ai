import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  convertUtcToIst,
  getDiurnalPeriod,
  aggregateDiurnalForecast,
  getTrustedRoutineContext,
  formatRoutineContextForPrompt,
  IST_OFFSET_MS,
} from "@/lib/ai/routine-context";
import { openWeatherProvider } from "@/lib/aq/providers/openweather-provider";
import { HourlyForecastItem, AirQualityReading } from "@/types/aqi";

describe("Routine Context & Telemetry Aggregation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("convertUtcToIst", () => {
    it("converts a UTC ISO string to IST (UTC+05:30) exactly once", () => {
      // 00:00:00 UTC -> 05:30:00 IST
      const istDate = convertUtcToIst("2026-11-20T00:00:00.000Z");
      expect(istDate).not.toBeNull();
      expect(istDate?.getUTCHours()).toBe(5);
      expect(istDate?.getUTCMinutes()).toBe(30);
    });

    it("handles UNIX timestamp seconds and milliseconds", () => {
      const epochSec = 1763596800; // specific second
      const dateFromSec = convertUtcToIst(epochSec);
      expect(dateFromSec).not.toBeNull();

      const epochMs = epochSec * 1000;
      const dateFromMs = convertUtcToIst(epochMs);
      expect(dateFromMs).not.toBeNull();
      expect(dateFromSec?.getTime()).toBe(dateFromMs?.getTime());
    });

    it("returns null for missing or malformed timestamps", () => {
      expect(convertUtcToIst(null)).toBeNull();
      expect(convertUtcToIst(undefined)).toBeNull();
      expect(convertUtcToIst("")).toBeNull();
      expect(convertUtcToIst("not-a-timestamp")).toBeNull();
    });
  });

  describe("getDiurnalPeriod", () => {
    it("classifies observations near period boundaries with exact IST precision", () => {
      // 05:59:00 IST (00:29 UTC) -> Night
      expect(getDiurnalPeriod("2026-11-20T00:29:00.000Z")).toBe("night");

      // 06:00:00 IST (00:30 UTC) -> Morning boundary start
      expect(getDiurnalPeriod("2026-11-20T00:30:00.000Z")).toBe("morning");

      // 11:59:00 IST (06:29 UTC) -> Morning boundary end
      expect(getDiurnalPeriod("2026-11-20T06:29:00.000Z")).toBe("morning");

      // 12:00:00 IST (06:30 UTC) -> Afternoon boundary start
      expect(getDiurnalPeriod("2026-11-20T06:30:00.000Z")).toBe("afternoon");

      // 16:59:00 IST (11:29 UTC) -> Afternoon boundary end
      expect(getDiurnalPeriod("2026-11-20T11:29:00.000Z")).toBe("afternoon");

      // 17:00:00 IST (11:30 UTC) -> Evening boundary start
      expect(getDiurnalPeriod("2026-11-20T11:30:00.000Z")).toBe("evening");

      // 20:59:00 IST (15:29 UTC) -> Evening boundary end
      expect(getDiurnalPeriod("2026-11-20T15:29:00.000Z")).toBe("evening");

      // 21:00:00 IST (15:30 UTC) -> Night boundary start
      expect(getDiurnalPeriod("2026-11-20T15:30:00.000Z")).toBe("night");
    });

    it("handles nighttime intervals crossing midnight cleanly", () => {
      // 22:00 IST (16:30 UTC) -> Night (pre-midnight)
      expect(getDiurnalPeriod("2026-11-20T16:30:00.000Z")).toBe("night");

      // 23:59 IST (18:29 UTC) -> Night (pre-midnight)
      expect(getDiurnalPeriod("2026-11-20T18:29:00.000Z")).toBe("night");

      // 00:00 IST (18:30 UTC) -> Night (at midnight)
      expect(getDiurnalPeriod("2026-11-20T18:30:00.000Z")).toBe("night");

      // 03:30 IST (22:00 UTC) -> Night (post-midnight)
      expect(getDiurnalPeriod("2026-11-20T22:00:00.000Z")).toBe("night");

      // 05:00 IST (23:30 UTC) -> Night (post-midnight)
      expect(getDiurnalPeriod("2026-11-20T23:30:00.000Z")).toBe("night");
    });

    it("returns null on missing or malformed timestamp string", () => {
      expect(getDiurnalPeriod("malformed")).toBeNull();
      expect(getDiurnalPeriod("")).toBeNull();
      expect(getDiurnalPeriod(null as any)).toBeNull();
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
      expect(morningBin?.isAvailable).toBe(true);
      expect(morningBin?.avgProviderIndex).toBeDefined();
      expect(morningBin?.maxPm25).toBeGreaterThan(0);

      expect(afternoonBin).toBeDefined();
      expect(afternoonBin?.isAvailable).toBe(true);

      expect(eveningBin).toBeDefined();
      expect(eveningBin?.isAvailable).toBe(true);

      expect(nightBin).toBeDefined();
      expect(nightBin?.isAvailable).toBe(true);
    });

    it("aggregates pre-midnight and post-midnight night observations together", () => {
      const nightItems: HourlyForecastItem[] = [
        // 22:00 IST (16:30 UTC) - pre-midnight
        {
          timestamp: "2026-11-20T16:30:00.000Z",
          aqi: 4,
          category: "poor",
          dominantPollutant: "pm25",
          providerIndex: 4,
          pollutants: { pm25: 140, pm10: 220, no2: 40, so2: 10, co: 800, o3: 20 },
        },
        // 02:00 IST (20:30 UTC) - post-midnight
        {
          timestamp: "2026-11-20T20:30:00.000Z",
          aqi: 5,
          category: "very-poor",
          dominantPollutant: "pm25",
          providerIndex: 5,
          pollutants: { pm25: 180, pm10: 260, no2: 50, so2: 12, co: 900, o3: 15 },
        },
      ];

      const bins = aggregateDiurnalForecast(nightItems);
      const nightBin = bins.find((b) => b.period === "night");

      expect(nightBin).toBeDefined();
      expect(nightBin?.forecastCount).toBe(2);
      expect(nightBin?.isAvailable).toBe(true);
      expect(nightBin?.maxPm25).toBe(180);
      expect(nightBin?.avgProviderIndex).toBe(4.5);
    });

    it("handles empty items gracefully and marks isAvailable false with no fabricated data", () => {
      const bins = aggregateDiurnalForecast([], 77.209);
      expect(bins).toHaveLength(4);
      bins.forEach((bin) => {
        expect(bin.forecastCount).toBe(0);
        expect(bin.isAvailable).toBe(false);
        expect(bin.timestamps).toHaveLength(0);
        expect(bin.maxPm25).toBeUndefined();
        expect(bin.avgProviderIndex).toBeUndefined();
        expect(bin.summary).toContain("No verified forecast observations available");
      });
    });

    it("filters out observations with malformed or missing timestamps", () => {
      const invalidItems: HourlyForecastItem[] = [
        {
          timestamp: "garbage-date",
          aqi: 2,
          category: "moderate",
          dominantPollutant: "pm25",
        },
        {
          timestamp: "",
          aqi: 3,
          category: "moderate",
          dominantPollutant: "pm25",
        },
      ];

      const bins = aggregateDiurnalForecast(invalidItems);
      bins.forEach((b) => {
        expect(b.forecastCount).toBe(0);
        expect(b.isAvailable).toBe(false);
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
