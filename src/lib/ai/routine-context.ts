import "server-only";
import { openWeatherProvider } from "@/lib/aq/providers/openweather-provider";
import { resolveLocationLabel } from "@/lib/aq/location-resolver";
import { siteConfig } from "@/config/site";
import { HourlyForecastItem, AirQualityReading, OpenWeatherAQIIndex } from "@/types/aqi";
import {
  DailyPeriod,
  DataAvailabilityStatus,
  DiurnalForecastBin,
  DailyRoutineContextSnapshot,
} from "@/types/routine";

export interface RoutineContextOptions {
  latitude?: number;
  longitude?: number;
}

/**
 * India Standard Time (IST) offset in milliseconds: UTC+05:30 (+19800000 ms).
 * Indian urban monitoring centers use IST uniformly without daylight saving shifts.
 */
export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Converts a UTC timestamp (ISO string or epoch ms) to an IST Date object.
 * Performs the UTC-to-IST conversion exactly once.
 * Returns null if the timestamp is missing, malformed, or invalid.
 */
export function convertUtcToIst(
  timestamp: string | number | null | undefined
): Date | null {
  if (!timestamp) return null;
  const utcDate =
    typeof timestamp === "number"
      ? new Date(timestamp < 1e11 ? timestamp * 1000 : timestamp)
      : new Date(timestamp);
  if (isNaN(utcDate.getTime())) return null;
  return new Date(utcDate.getTime() + IST_OFFSET_MS);
}

/**
 * Maps an observation timestamp to one of the four diurnal periods strictly based on IST.
 *
 * Diurnal Time Boundaries in IST (UTC+05:30):
 * - morning:   06:00 to 11:59:59 IST (hours 6 <= h < 12)
 * - afternoon: 12:00 to 16:59:59 IST (hours 12 <= h < 17)
 * - evening:   17:00 to 20:59:59 IST (hours 17 <= h < 21)
 * - night:     21:00 to 05:59:59 IST (spans midnight: hours 21..23 on day D, and 0..5 on day D+1)
 *
 * Returns null if the timestamp is missing or malformed.
 */
export function getDiurnalPeriod(
  timestamp: string | Date | null | undefined,
  _longitude?: number
): DailyPeriod | null {
  const istDate =
    timestamp instanceof Date ? timestamp : convertUtcToIst(timestamp);
  if (!istDate) return null;

  // Adding IST_OFFSET_MS to UTC ms means getUTCHours() yields the exact IST hour
  const istHour = istDate.getUTCHours();

  if (istHour >= 6 && istHour < 12) return "morning";
  if (istHour >= 12 && istHour < 17) return "afternoon";
  if (istHour >= 17 && istHour < 21) return "evening";
  return "night"; // Spans midnight: 21, 22, 23, and 0, 1, 2, 3, 4, 5
}

/**
 * Aggregates 24 hourly forecast items into diurnal bins using strictly converted IST timestamps.
 */
export function aggregateDiurnalForecast(
  forecastItems: HourlyForecastItem[],
  _longitude?: number
): DiurnalForecastBin[] {
  const periods: DailyPeriod[] = ["morning", "afternoon", "evening", "night"];

  const periodConfig: Record<
    DailyPeriod,
    { label: string; hoursRange: string }
  > = {
    morning: { label: "Morning", hoursRange: "06:00 – 12:00 IST" },
    afternoon: { label: "Afternoon", hoursRange: "12:00 – 17:00 IST" },
    evening: { label: "Evening", hoursRange: "17:00 – 21:00 IST" },
    night: { label: "Night", hoursRange: "21:00 – 06:00 IST (spans midnight)" },
  };

  const bins: Record<DailyPeriod, HourlyForecastItem[]> = {
    morning: [],
    afternoon: [],
    evening: [],
    night: [],
  };

  for (const item of forecastItems) {
    if (!item || !item.timestamp) continue;
    const period = getDiurnalPeriod(item.timestamp);
    if (period) {
      bins[period].push(item);
    }
  }

  return periods.map((period) => {
    const items = bins[period];
    const cfg = periodConfig[period];

    if (items.length === 0) {
      return {
        period,
        label: cfg.label,
        hoursRange: cfg.hoursRange,
        forecastCount: 0,
        isAvailable: false,
        timestamps: [],
        summary: `No verified forecast observations available for the ${cfg.label} window (${cfg.hoursRange}). General diurnal guidelines apply.`,
      };
    }

    const providerIndices = items
      .map((i) => i.providerIndex)
      .filter((idx): idx is OpenWeatherAQIIndex => idx !== undefined);
    const avgProviderIndex =
      providerIndices.length > 0
        ? Math.round(
            (providerIndices.reduce((acc, val) => acc + val, 0) /
              providerIndices.length) *
              10
          ) / 10
        : undefined;

    const pm25Values = items
      .map((i) => i.pollutants?.pm25)
      .filter((v): v is number => typeof v === "number" && !isNaN(v));
    const maxPm25 =
      pm25Values.length > 0 ? Math.max(...pm25Values) : undefined;

    // Determine most frequent dominant pollutant
    const dominantCounts: Record<string, number> = {};
    for (const i of items) {
      const dom = i.dominantPollutant || "PM2.5";
      dominantCounts[dom] = (dominantCounts[dom] || 0) + 1;
    }
    const dominantPollutant = Object.entries(dominantCounts).sort(
      (a, b) => b[1] - a[1]
    )[0]?.[0] || "PM2.5";

    const timestamps = items.map((i) => i.timestamp);

    const summaryParts: string[] = [
      `${items.length} forecast points`,
      avgProviderIndex !== undefined
        ? `Avg OpenWeather Index: ${avgProviderIndex}/5`
        : null,
      maxPm25 !== undefined ? `Peak PM2.5: ${maxPm25.toFixed(1)} µg/m³` : null,
      `Dominant: ${dominantPollutant}`,
    ].filter(Boolean) as string[];

    return {
      period,
      label: cfg.label,
      hoursRange: cfg.hoursRange,
      forecastCount: items.length,
      isAvailable: true,
      avgProviderIndex,
      dominantPollutant,
      maxPm25,
      timestamps,
      summary: summaryParts.join(", "),
    };
  });
}

/**
 * Assembles trusted, server-verified environmental context for the daily routine planner.
 *
 * CRITICAL ARCHITECTURAL GUARANTEES:
 * 1. Independent Server Ingestion: Server fetches telemetry directly from verified providers.
 *    Client-submitted AQI values are never accepted or processed as telemetry.
 * 2. Scientific Scale Separation: OpenWeather 1-5 scale, indicative CPCB sub-indices,
 *    and US EPA AQI are separated and labelled.
 * 3. Temporal Integrity: If forecast telemetry is unavailable, dataAvailability is strictly marked
 *    as "current_only", and the planner is instructed NOT to claim specific hourly improvement.
 * 4. Geographic Integrity: Observation scope explicitly bounded to the local monitoring point.
 */
export async function getTrustedRoutineContext(
  options?: RoutineContextOptions
): Promise<DailyRoutineContextSnapshot> {
  const lat = options?.latitude ?? siteConfig.defaultLocation.latitude;
  const lon = options?.longitude ?? siteConfig.defaultLocation.longitude;

  // Validate coordinates
  const validLat =
    typeof lat === "number" && !isNaN(lat) && lat >= -90 && lat <= 90;
  const validLon =
    typeof lon === "number" && !isNaN(lon) && lon >= -180 && lon <= 180;

  if (!validLat || !validLon) {
    return createUnavailableRoutineContext(
      siteConfig.defaultLocation.latitude,
      siteConfig.defaultLocation.longitude,
      "Invalid geographic coordinates provided. Defaulted to Delhi Central reference point."
    );
  }

  const resolvedGeo = resolveLocationLabel({ latitude: lat, longitude: lon });
  const locationLabel =
    resolvedGeo.city || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;

  let currentReading: AirQualityReading | null = null;
  let forecastItems: HourlyForecastItem[] | null = null;
  let currentError: string | null = null;
  let forecastError: string | null = null;

  // 1. Ingest current surface telemetry
  try {
    currentReading = await openWeatherProvider.getCurrentAirQuality({
      latitude: lat,
      longitude: lon,
    });
  } catch (err: unknown) {
    currentError =
      err instanceof Error
        ? err.message
        : "Current telemetry ingestion failed.";
  }

  // 2. Ingest 24-hour predictive forecast telemetry
  try {
    forecastItems = await openWeatherProvider.getHourlyForecast(
      { latitude: lat, longitude: lon },
      24
    );
  } catch (err: unknown) {
    forecastError =
      err instanceof Error
        ? err.message
        : "Forecast telemetry ingestion failed.";
  }

  // 3. Evaluate data availability status
  let dataAvailability: DataAvailabilityStatus = "telemetry_unavailable";
  if (currentReading && forecastItems && forecastItems.length > 0) {
    dataAvailability = "full_forecast";
  } else if (currentReading) {
    dataAvailability = "current_only";
  }

  // If both failed, return unavailable context
  if (dataAvailability === "telemetry_unavailable") {
    return createUnavailableRoutineContext(
      lat,
      lon,
      `Telemetry unavailable: Current (${currentError || "unknown"}), Forecast (${forecastError || "unknown"})`,
      locationLabel
    );
  }

  // 4. Formulate scientific limitations
  const limitations: string[] = [
    "OpenWeather current readings are instantaneous surface measurements, not certified 24-hour regulatory averages.",
    "CPCB values are indicative instantaneous sub-indices. Official Indian National AQI legally requires a 24-hour time-weighted average across >= 3 pollutants.",
    "OpenWeather index operates on a 1–5 scale (1=Good, 5=Very Poor), strictly distinct from CPCB and US EPA 0–500 scales.",
    `Geographic Scope: Observations reflect the immediate vicinity of ${currentReading?.location.city || locationLabel}. Air quality varies across city corridors, microclimates, and traffic nodes.`,
  ];

  if (dataAvailability === "current_only") {
    limitations.push(
      "Predictive Forecast Telemetry Unavailable: Hourly forecasts could not be retrieved. Daily routine recommendations are conservative and based on general diurnal smog patterns. The system does not infer future weather or pollution conditions from instantaneous observations. Exact hourly improvement windows cannot be guaranteed."
    );
  } else {
    limitations.push(
      "Forecast Telemetry: Predictive observations reflect OpenWeather atmospheric dispersion models over broad geographic intervals. These are forecast intervals, not guaranteed exposure conditions at every individual street location or micro-corridor."
    );
  }

  const diurnalForecast =
    forecastItems && forecastItems.length > 0
      ? aggregateDiurnalForecast(forecastItems, lon)
      : undefined;

  const currentTelemetry = currentReading
    ? {
        openWeatherIndex: currentReading.metadata?.rawProviderIndex,
        openWeatherCategory: mapIndexToCategory(
          currentReading.metadata?.rawProviderIndex
        ),
        cpcbIndicativeSubIndex:
          currentReading.metadata?.indicativeSubIndices?.cpcbPM25SubIndex ??
          currentReading.aqi,
        cpcbIndicativeCategory:
          currentReading.scaleCategory?.cpcb ?? currentReading.category,
        dominantPollutant: currentReading.dominantPollutant,
        pm25: currentReading.pollutants.pm25,
        pm10: currentReading.pollutants.pm10,
        no2: currentReading.pollutants.no2,
        so2: currentReading.pollutants.so2,
        co: currentReading.pollutants.co,
        o3: currentReading.pollutants.o3,
      }
    : undefined;

  return {
    isAvailable: true,
    dataAvailability,
    locationLabel: currentReading?.location.city || locationLabel,
    latitude: lat,
    longitude: lon,
    timestamp: currentReading?.timestamp || new Date().toISOString(),
    provider: "OpenWeather Air Pollution API",
    currentTelemetry,
    diurnalForecast,
    scientificLimitations: limitations,
  };
}

function createUnavailableRoutineContext(
  lat: number,
  lon: number,
  reason: string,
  label?: string
): DailyRoutineContextSnapshot {
  const defaultLabel =
    label ||
    resolveLocationLabel({ latitude: lat, longitude: lon }).city ||
    `${lat.toFixed(2)}, ${lon.toFixed(2)}`;

  return {
    isAvailable: false,
    dataAvailability: "telemetry_unavailable",
    unavailabilityReason: reason,
    locationLabel: defaultLabel,
    latitude: lat,
    longitude: lon,
    timestamp: new Date().toISOString(),
    provider: "None (Telemetry Unavailable)",
    scientificLimitations: [
      "Live environmental telemetry is currently unavailable. No verified sensor measurements exist for this location.",
      "Routine planning must be conservative, educational, and not assert specific live pollutant concentrations.",
      "Forecast telemetry is unavailable. No specific future time improvement windows can be determined.",
    ],
  };
}

function mapIndexToCategory(index?: number): string {
  switch (index) {
    case 1:
      return "Good";
    case 2:
      return "Fair";
    case 3:
      return "Moderate";
    case 4:
      return "Poor";
    case 5:
      return "Very Poor";
    default:
      return "Unknown";
  }
}

/**
 * Formats routine context snapshot into a structured object for the Gemini prompt.
 */
export function formatRoutineContextForPrompt(
  snapshot: DailyRoutineContextSnapshot
): Record<string, unknown> {
  return {
    data_availability_status: snapshot.dataAvailability,
    location: snapshot.locationLabel,
    coordinates: {
      latitude: snapshot.latitude,
      longitude: snapshot.longitude,
    },
    observation_time_iso: snapshot.timestamp,
    provider: snapshot.provider,
    is_forecast_data_available: snapshot.dataAvailability === "full_forecast",
    current_surface_telemetry: snapshot.currentTelemetry
      ? {
          openweather_provider_index: `${snapshot.currentTelemetry.openWeatherIndex}/5 (${snapshot.currentTelemetry.openWeatherCategory})`,
          indicative_cpcb_sub_index: `${snapshot.currentTelemetry.cpcbIndicativeSubIndex} (${snapshot.currentTelemetry.cpcbIndicativeCategory}) [Notice: Indicative sub-index, not official 24-hr CPCB NAQI]`,
          dominant_pollutant: snapshot.currentTelemetry.dominantPollutant,
          pollutant_concentrations_ug_m3: {
            pm2_5: snapshot.currentTelemetry.pm25,
            pm10: snapshot.currentTelemetry.pm10,
            no2: snapshot.currentTelemetry.no2,
            so2: snapshot.currentTelemetry.so2,
            co: snapshot.currentTelemetry.co,
            o3: snapshot.currentTelemetry.o3,
          },
        }
      : "CURRENT_SURFACE_TELEMETRY_UNAVAILABLE",
    diurnal_forecast_bins: snapshot.diurnalForecast
      ? snapshot.diurnalForecast.map((b) => ({
          period: b.period,
          hours_range: b.hoursRange,
          is_available: b.isAvailable ?? b.forecastCount > 0,
          forecast_observations_count: b.forecastCount,
          average_openweather_index_1_to_5: b.avgProviderIndex ?? "N/A",
          peak_pm2_5_ug_m3: b.maxPm25 ?? "N/A",
          dominant_pollutant: b.dominantPollutant ?? "N/A",
          telemetry_summary: b.summary,
        }))
      : "HOURLY_FORECAST_TELEMETRY_UNAVAILABLE",
    scientific_limitations_and_disclaimers: snapshot.scientificLimitations,
  };
}
