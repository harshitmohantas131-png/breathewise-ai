import { describe, it, expect } from "vitest";
import { IAirQualityProvider } from "@/lib/aq/provider-interface";
import {
  AirQualityReading,
  GeoLocation,
  HourlyForecastItem,
} from "@/types/aqi";
import {
  GeoLocationSchema,
  PollutantConcentrationsSchema,
} from "@/lib/validation/aqi-schema";

// Mock implementation to verify the provider contract
class MockAirQualityProvider implements IAirQualityProvider {
  readonly providerName = "MockAQIProvider";

  async getCurrentAirQuality(coords: {
    latitude: number;
    longitude: number;
  }): Promise<AirQualityReading> {
    return {
      scale: "us-epa",
      aqi: 165,
      category: "unhealthy",
      dominantPollutant: "pm25",
      pollutants: {
        pm25: 82.5,
        pm10: 145.2,
        o3: 24,
        no2: 45,
        so2: 12,
        co: 1.2,
      },
      location: {
        latitude: coords.latitude,
        longitude: coords.longitude,
        city: "Testville",
        country: "Testland",
      },
      timestamp: "2026-11-19T10:00:00Z",
      healthRecommendations: {
        generalPopulation: "Limit heavy outdoor exertion",
        sensitiveGroups: "Avoid outdoor exertion",
        outdoorActivities: "avoid",
        maskRecommended: true,
        airPurifierRecommended: true,
      },
      provider: this.providerName,
    };
  }

  async getHourlyForecast(
    coords: { latitude: number; longitude: number },
    hours = 3
  ): Promise<HourlyForecastItem[]> {
    return Array.from({ length: hours }, (_, i) => ({
      timestamp: `2026-11-19T${10 + i}:00:00Z`,
      aqi: 160 + i * 5,
      category: "unhealthy",
      dominantPollutant: "pm25",
    }));
  }

  async resolveLocation(coords: {
    latitude: number;
    longitude: number;
  }): Promise<GeoLocation> {
    return {
      latitude: coords.latitude,
      longitude: coords.longitude,
      city: "Testville",
      country: "Testland",
    };
  }
}

describe("Air Quality Provider Contract & Validation", () => {
  const provider = new MockAirQualityProvider();

  it("conforms to IAirQualityProvider contract and validates schema", async () => {
    const reading = await provider.getCurrentAirQuality({
      latitude: 28.6139,
      longitude: 77.209,
    });

    expect(reading.provider).toBe("MockAQIProvider");
    expect(reading.aqi).toBe(165);

    // Validate location with Zod schema
    const parsedLocation = GeoLocationSchema.safeParse(reading.location);
    expect(parsedLocation.success).toBe(true);

    // Validate pollutants with Zod schema
    const parsedPollutants = PollutantConcentrationsSchema.safeParse(
      reading.pollutants
    );
    expect(parsedPollutants.success).toBe(true);
  });

  it("returns hourly forecasts matching requested length", async () => {
    const forecast = await provider.getHourlyForecast(
      { latitude: 28.6139, longitude: 77.209 },
      4
    );
    expect(forecast).toHaveLength(4);
    expect(forecast[0].aqi).toBe(160);
  });
});

