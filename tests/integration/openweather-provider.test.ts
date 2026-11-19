import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { OpenWeatherProvider } from "@/lib/aq/providers/openweather-provider";
import { airQualityCache } from "@/lib/aq/cache";

describe("OpenWeatherProvider Integration (Mocked Fetch)", () => {
  let provider: OpenWeatherProvider;
  const originalEnv = process.env.OPENWEATHER_API_KEY;

  beforeEach(() => {
    airQualityCache.clear();
    process.env.OPENWEATHER_API_KEY = "test-mock-api-key-12345";
    provider = new OpenWeatherProvider(1000);
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env.OPENWEATHER_API_KEY = originalEnv;
    vi.restoreAllMocks();
  });

  const mockSuccessPayload = {
    coord: { lon: 77.209, lat: 28.6139 },
    list: [
      {
        main: { aqi: 4 },
        components: {
          co: 205.5,
          no: 0.1,
          no2: 18.2,
          o3: 65.4,
          so2: 1.2,
          pm2_5: 92.5,
          pm10: 140.0,
          nh3: 4.8,
        },
        dt: 1605182400,
      },
    ],
  };

  it("successfully fetches and normalizes current air quality", async () => {
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockSuccessPayload,
    } as unknown as Response);

    const reading = await provider.getCurrentAirQuality({
      latitude: 28.6139,
      longitude: 77.209,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(reading.provider).toBe("OpenWeather");
    expect(reading.scale).toBe("openweather");
    expect(reading.aqi).toBe(4);
    expect(reading.pollutants.pm25).toBe(92.5);
    expect(reading.pollutants.pm10).toBe(140.0);
    expect(reading.location.city).toBe("New Delhi");
  });

  it("utilizes cache on subsequent calls with identical coordinates", async () => {
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockSuccessPayload,
    } as unknown as Response);

    // First call: fetches from upstream
    const reading1 = await provider.getCurrentAirQuality({
      latitude: 28.6139,
      longitude: 77.209,
    });

    // Second call: served from cache
    const reading2 = await provider.getCurrentAirQuality({
      latitude: 28.6139,
      longitude: 77.209,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(reading1.timestamp).toBe(reading2.timestamp);
    expect(reading2.aqi).toBe(4);
  });

  it("handles HTTP 401 unauthorized upstream response safely without leaking credentials", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ cod: 401, message: "Invalid API key" }),
    } as unknown as Response);

    await expect(
      provider.getCurrentAirQuality({ latitude: 28.6139, longitude: 77.209 })
    ).rejects.toThrow("Upstream authentication failed (HTTP 401)");
  });

  it("handles HTTP 429 rate limit upstream response safely", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({ cod: 429, message: "Too many requests" }),
    } as unknown as Response);

    await expect(
      provider.getCurrentAirQuality({ latitude: 28.6139, longitude: 77.209 })
    ).rejects.toThrow("Upstream rate limit exceeded (HTTP 429)");
  });

  it("handles malformed provider payloads gracefully", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        coord: { lon: 77.2, lat: 28.6 },
        list: [], // Empty list fails OpenWeatherResponseSchema min(1) validation
      }),
    } as unknown as Response);

    await expect(
      provider.getCurrentAirQuality({ latitude: 28.6139, longitude: 77.209 })
    ).rejects.toThrow("Malformed provider payload");
  });

  it("handles request timeout via AbortError safely", async () => {
    const abortError = new Error("The operation was aborted");
    abortError.name = "AbortError";

    vi.spyOn(global, "fetch").mockRejectedValueOnce(abortError);

    await expect(
      provider.getCurrentAirQuality({ latitude: 28.6139, longitude: 77.209 })
    ).rejects.toThrow("Upstream request timed out");
  });

  it("throws clear error when OPENWEATHER_API_KEY is not defined", async () => {
    delete process.env.OPENWEATHER_API_KEY;

    await expect(
      provider.getCurrentAirQuality({ latitude: 28.6139, longitude: 77.209 })
    ).rejects.toThrow("OPENWEATHER_API_KEY is not configured on the server");
  });
});

