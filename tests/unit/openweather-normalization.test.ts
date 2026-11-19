import { describe, it, expect } from "vitest";
import { OpenWeatherProvider } from "@/lib/aq/providers/openweather-provider";
import { OpenWeatherResponseValidated } from "@/lib/validation/aqi-schema";

describe("OpenWeather Response Normalization", () => {
  const provider = new OpenWeatherProvider();

  const sampleCurrentPayload: OpenWeatherResponseValidated = {
    coord: { lon: 77.209, lat: 28.6139 },
    list: [
      {
        main: { aqi: 4 }, // 4 = Poor in OpenWeather's 1-5 scale
        components: {
          co: 201.94,
          no: 0.01,
          no2: 15.59,
          o3: 68.67,
          so2: 0.64,
          pm2_5: 85.34,
          pm10: 128.45,
          nh3: 5.26,
        },
        dt: 1605182400, // 2020-11-12T12:00:00.000Z
      },
    ],
  };

  it("normalizes current pollution response into domain AirQualityReading", () => {
    const reading = provider.normalizeCurrentReading(sampleCurrentPayload, {
      latitude: 28.6139,
      longitude: 77.209,
    });

    expect(reading.provider).toBe("OpenWeather");
    expect(reading.scale).toBe("openweather");
    expect(reading.aqi).toBe(4); // Preserves OpenWeather 1-5 index
    expect(reading.dominantPollutant).toBe("pm25");

    // Pollutant concentrations & units
    expect(reading.pollutants.pm25).toBe(85.34);
    expect(reading.pollutants.pm10).toBe(128.45);
    expect(reading.pollutants.co).toBe(201.94);
    expect(reading.pollutants.no2).toBe(15.59);
    expect(reading.pollutants.so2).toBe(0.64);
    expect(reading.pollutants.o3).toBe(68.67);
    expect(reading.pollutants.nh3).toBe(5.26);

    // Timestamp conversion
    expect(reading.timestamp).toBe(new Date(1605182400 * 1000).toISOString());

    // Location matching
    expect(reading.location.city).toBe("New Delhi");
    expect(reading.location.country).toBe("India");

    // Scientific metadata & CPCB distinction
    expect(reading.metadata?.averagingPeriod).toBe("instantaneous");
    expect(reading.metadata?.isOfficial24HrCPCBNAQIAvailable).toBe(false);
    expect(reading.metadata?.cpcbUnavailabilityReason).toContain(
      "Official CPCB NAQI requires 24-hour time-weighted averaging"
    );

    // Indicative sub-indices calculated from instantaneous concentrations
    expect(reading.metadata?.indicativeSubIndices?.cpcbPM25SubIndex).toBeGreaterThan(0);
    expect(reading.metadata?.indicativeSubIndices?.usEpaPM25AQI).toBeGreaterThan(0);
  });

  it("handles missing optional pollutants (nh3, no) gracefully without fabricating values", () => {
    const payloadWithoutOptional: OpenWeatherResponseValidated = {
      coord: { lon: 75.5762, lat: 31.326 },
      list: [
        {
          main: { aqi: 2 }, // 2 = Fair
          components: {
            co: 150.0,
            no2: 20.0,
            o3: 45.0,
            so2: 5.0,
            pm2_5: 25.0,
            pm10: 45.0,
          },
          dt: 1605182400,
        },
      ],
    };

    const reading = provider.normalizeCurrentReading(payloadWithoutOptional, {
      latitude: 31.326,
      longitude: 75.5762,
    });

    expect(reading.pollutants.pm25).toBe(25.0);
    expect(reading.pollutants.nh3).toBeUndefined();
    expect(reading.pollutants.no).toBeUndefined();
    expect(reading.metadata?.rawProviderIndex).toBe(2);
  });

  it("normalizes forecast items and tags them with isForecast=true", () => {
    const sampleForecastPayload: OpenWeatherResponseValidated = {
      coord: { lon: 77.209, lat: 28.6139 },
      list: [
        {
          main: { aqi: 3 },
          components: {
            co: 180,
            no2: 30,
            o3: 50,
            so2: 10,
            pm2_5: 55,
            pm10: 90,
          },
          dt: 1605182400,
        },
        {
          main: { aqi: 4 },
          components: {
            co: 220,
            no2: 45,
            o3: 65,
            so2: 15,
            pm2_5: 95,
            pm10: 160,
          },
          dt: 1605186000,
        },
      ],
    };

    const forecast = provider.normalizeForecastItems(sampleForecastPayload, 2);
    expect(forecast).toHaveLength(2);

    expect(forecast[0].isForecast).toBe(true);
    expect(forecast[0].providerIndex).toBe(3);
    expect(forecast[0].aqi).toBe(3);
    expect(forecast[0].timestamp).toBe(new Date(1605182400 * 1000).toISOString());

    expect(forecast[1].isForecast).toBe(true);
    expect(forecast[1].providerIndex).toBe(4);
    expect(forecast[1].timestamp).toBe(new Date(1605186000 * 1000).toISOString());
  });
});

