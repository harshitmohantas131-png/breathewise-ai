import "server-only";

import { IAirQualityProvider } from "../provider-interface";
import {
  AirQualityReading,
  GeoLocation,
  HourlyForecastItem,
  OpenWeatherAQIIndex,
  OpenWeatherPollutionItem,
  PollutantConcentrations,
} from "@/types/aqi";
import {
  OpenWeatherResponseSchema,
  OpenWeatherResponseValidated,
} from "@/lib/validation/aqi-schema";
import {
  calculateCPCBPM25SubIndex,
  calculateCPCBPM10SubIndex,
  calculateUSEPAPM25AQI,
  getCPCBCategory,
  getCPCBHealthAdvice,
  getUSEPAAQICategory,
} from "../aqi-calculator";
import { resolveLocationLabel } from "../location-resolver";
import {
  airQualityCache,
  CURRENT_AQI_TTL_MS,
  FORECAST_AQI_TTL_MS,
} from "../cache";
import { withBoundedRetry, isTransientError } from "@/lib/observability/resilience";

export class OpenWeatherProvider implements IAirQualityProvider {
  readonly providerName = "OpenWeather";
  private readonly baseUrl = "https://api.openweathermap.org/data/2.5/air_pollution";
  private readonly timeoutMs: number;

  constructor(timeoutMs = 8000) {
    this.timeoutMs = timeoutMs;
  }

  /**
   * Retrieves server-side OpenWeather API key securely.
   * Throws a safe, sanitized error if missing.
   */
  private getApiKey(): string {
    const key = process.env.OPENWEATHER_API_KEY;
    if (!key || key.trim() === "") {
      throw new Error(
        "[OpenWeatherProvider] OPENWEATHER_API_KEY is not configured on the server. Please define it in your server environment."
      );
    }
    return key.trim();
  }

  /**
   * Safe fetch with AbortSignal timeout, bounded retry resilience, and sanitized error handling.
   */
  private async fetchFromProvider(url: URL): Promise<unknown> {
    return withBoundedRetry(
      async () => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

        try {
          const response = await fetch(url.toString(), {
            signal: controller.signal,
            headers: {
              Accept: "application/json",
            },
            cache: "no-store", // We manage deterministic application caching explicitly via airQualityCache
          });

          if (!response.ok) {
            let errorDetails = `HTTP ${response.status}`;
            try {
              const errBody = await response.json();
              if (errBody && typeof errBody === "object" && "message" in errBody) {
                errorDetails += `: ${errBody.message}`;
              }
            } catch {
              // If non-JSON body, keep status code
            }

            if (response.status === 401) {
              throw new Error(
                "[OpenWeatherProvider] Upstream authentication failed (HTTP 401). Verify that OPENWEATHER_API_KEY is valid and activated."
              );
            } else if (response.status === 429) {
              throw new Error(
                "[OpenWeatherProvider] Upstream rate limit exceeded (HTTP 429). Please retry later."
              );
            } else {
              throw new Error(`[OpenWeatherProvider] Provider returned error: ${errorDetails}`);
            }
          }

          return await response.json();
        } catch (err: unknown) {
          if (err instanceof Error) {
            if (err.name === "AbortError") {
              throw new Error(
                `[OpenWeatherProvider] Upstream request timed out after ${this.timeoutMs}ms.`
              );
            }
            // Re-throw if already formatted
            if (err.message.startsWith("[OpenWeatherProvider]")) {
              throw err;
            }
            throw new Error(`[OpenWeatherProvider] Upstream communication failed: ${err.message}`);
          }
          throw new Error("[OpenWeatherProvider] Unexpected network error occurred.");
        } finally {
          clearTimeout(timeoutId);
        }
      },
      {
        maxRetries: 2,
        baseDelayMs: 200,
        maxDelayMs: 1500,
        maxCumulativeDurationMs: this.timeoutMs * 2,
        isIdempotent: true,
        operationName: "OpenWeatherFetch",
        shouldRetry: (err) => {
          if (
            err instanceof Error &&
            (err.name === "AbortError" || err.message.toLowerCase().includes("timed out"))
          ) {
            return false;
          }
          return isTransientError(err);
        },
      }
    );
  }

  /**
   * Fetches current air quality metrics for a coordinate pair.
   */
  async getCurrentAirQuality(coords: {
    latitude: number;
    longitude: number;
  }): Promise<AirQualityReading> {
    const cacheKey = airQualityCache.generateKey(
      this.providerName,
      "current",
      coords.latitude,
      coords.longitude
    );

    const cached = airQualityCache.get<AirQualityReading>(cacheKey);
    if (cached) {
      return cached;
    }

    const apiKey = this.getApiKey();
    const url = new URL(this.baseUrl);
    url.searchParams.set("lat", coords.latitude.toString());
    url.searchParams.set("lon", coords.longitude.toString());
    url.searchParams.set("appid", apiKey);

    const rawData = await this.fetchFromProvider(url);
    const parsed = OpenWeatherResponseSchema.safeParse(rawData);

    if (!parsed.success) {
      throw new Error(
        `[OpenWeatherProvider] Malformed provider payload: ${parsed.error.issues.map((i) => i.message).join(", ")}`
      );
    }

    const reading = this.normalizeCurrentReading(parsed.data, coords);
    airQualityCache.set(cacheKey, reading, CURRENT_AQI_TTL_MS);
    return reading;
  }

  /**
   * Fetches hourly air quality forecast.
   */
  async getHourlyForecast(
    coords: { latitude: number; longitude: number },
    hours = 24
  ): Promise<HourlyForecastItem[]> {
    const cacheKey = airQualityCache.generateKey(
      this.providerName,
      "forecast",
      coords.latitude,
      coords.longitude
    );

    const cached = airQualityCache.get<HourlyForecastItem[]>(cacheKey);
    if (cached) {
      return cached.slice(0, hours);
    }

    const apiKey = this.getApiKey();
    const url = new URL(`${this.baseUrl}/forecast`);
    url.searchParams.set("lat", coords.latitude.toString());
    url.searchParams.set("lon", coords.longitude.toString());
    url.searchParams.set("appid", apiKey);

    const rawData = await this.fetchFromProvider(url);
    const parsed = OpenWeatherResponseSchema.safeParse(rawData);

    if (!parsed.success) {
      throw new Error(
        `[OpenWeatherProvider] Malformed forecast payload: ${parsed.error.issues.map((i) => i.message).join(", ")}`
      );
    }

    const forecastItems = this.normalizeForecastItems(parsed.data, hours);
    airQualityCache.set(cacheKey, forecastItems, FORECAST_AQI_TTL_MS);
    return forecastItems.slice(0, hours);
  }

  /**
   * Resolves location name without third-party paid geocoders.
   */
  async resolveLocation(coords: {
    latitude: number;
    longitude: number;
  }): Promise<GeoLocation> {
    return resolveLocationLabel(coords);
  }

  /**
   * Transforms validated OpenWeather payload into domain AirQualityReading.
   */
  public normalizeCurrentReading(
    data: OpenWeatherResponseValidated,
    coords: { latitude: number; longitude: number }
  ): AirQualityReading {
    const item = data.list[0];
    const pollutants = this.extractPollutants(item.components);
    const dominantPollutant = this.calculateDominantPollutant(pollutants);

    const rawProviderIndex = item.main.aqi as OpenWeatherAQIIndex;
    const timestamp = new Date(item.dt * 1000).toISOString();
    const location = resolveLocationLabel(coords);

    // Indicative calculations strictly distinguished from official 24-hr CPCB NAQI
    const indicativeCPCBPM25 = calculateCPCBPM25SubIndex(pollutants.pm25);
    const indicativeCPCBPM10 = calculateCPCBPM10SubIndex(pollutants.pm10);
    const indicativeUSEPA = calculateUSEPAPM25AQI(pollutants.pm25);

    const cpcbCategory = getCPCBCategory(indicativeCPCBPM25);
    const epaCategory = getUSEPAAQICategory(indicativeUSEPA);
    const healthRecommendations = getCPCBHealthAdvice(cpcbCategory);

    return {
      scale: "openweather",
      aqi: rawProviderIndex, // Raw 1-5 provider rating preserved
      category: cpcbCategory,
      scaleCategory: {
        openWeatherIndex: rawProviderIndex,
        cpcb: cpcbCategory,
        usEpa: epaCategory,
      },
      dominantPollutant,
      pollutants,
      location,
      timestamp,
      healthRecommendations,
      provider: this.providerName,
      metadata: {
        averagingPeriod: "instantaneous",
        isOfficial24HrCPCBNAQIAvailable: false,
        cpcbUnavailabilityReason:
          "Official CPCB NAQI requires 24-hour time-weighted averaging for at least 3 pollutants with PM10/PM2.5. OpenWeather provides instantaneous readings only.",
        indicativeSubIndices: {
          cpcbPM25SubIndex: indicativeCPCBPM25,
          cpcbPM10SubIndex: indicativeCPCBPM10,
          usEpaPM25AQI: indicativeUSEPA,
        },
        rawProviderIndex,
        pollutantUnits: {
          pm25: "µg/m³",
          pm10: "µg/m³",
          o3: "µg/m³",
          no2: "µg/m³",
          so2: "µg/m³",
          co: "µg/m³",
          nh3: "µg/m³",
          no: "µg/m³",
        },
      },
    };
  }

  /**
   * Normalizes OpenWeather forecast observations into HourlyForecastItem array.
   */
  public normalizeForecastItems(
    data: OpenWeatherResponseValidated,
    maxItems = 24
  ): HourlyForecastItem[] {
    return data.list.slice(0, maxItems).map((item: OpenWeatherPollutionItem) => {
      const pollutants = this.extractPollutants(item.components);
      const dominantPollutant = this.calculateDominantPollutant(pollutants);
      const rawIndex = item.main.aqi as OpenWeatherAQIIndex;
      const indicativePM25 = calculateCPCBPM25SubIndex(pollutants.pm25);
      const category = getCPCBCategory(indicativePM25);

      return {
        timestamp: new Date(item.dt * 1000).toISOString(),
        scale: "openweather",
        aqi: rawIndex,
        category,
        dominantPollutant,
        providerIndex: rawIndex,
        pollutants,
        isForecast: true,
      };
    });
  }

  private extractPollutants(
    components: OpenWeatherResponseValidated["list"][0]["components"]
  ): PollutantConcentrations {
    return {
      pm25: Number(components.pm2_5.toFixed(2)),
      pm10: Number(components.pm10.toFixed(2)),
      o3: Number(components.o3.toFixed(2)),
      no2: Number(components.no2.toFixed(2)),
      so2: Number(components.so2.toFixed(2)),
      co: Number(components.co.toFixed(2)),
      nh3: components.nh3 !== undefined ? Number(components.nh3.toFixed(2)) : undefined,
      no: components.no !== undefined ? Number(components.no.toFixed(2)) : undefined,
    };
  }

  private calculateDominantPollutant(
    pollutants: PollutantConcentrations
  ): keyof PollutantConcentrations {
    // In severe winter smog, PM2.5 is overwhelmingly the primary public health driver
    if (pollutants.pm25 > 30) return "pm25";
    if (pollutants.pm10 > 50) return "pm10";
    if (pollutants.no2 > 80) return "no2";
    if (pollutants.o3 > 100) return "o3";
    return "pm25";
  }
}

// Global server-side provider instance
export const openWeatherProvider = new OpenWeatherProvider();
