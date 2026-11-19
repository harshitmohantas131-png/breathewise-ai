import "server-only";
import { openWeatherProvider } from "@/lib/aq/providers/openweather-provider";
import { resolveLocationLabel } from "@/lib/aq/location-resolver";
import { siteConfig } from "@/config/site";
import { EnvironmentalContextSnapshot } from "@/types/assistant";
import { AirQualityReading } from "@/types/aqi";

export interface ContextRetrievalOptions {
  latitude?: number;
  longitude?: number;
  includeForecast?: boolean;
}

/**
 * Retrieves and normalizes trusted air quality context for the AI Assistant.
 *
 * CRITICAL ARCHITECTURAL GUARANTEES:
 * 1. Independent Server Ingestion: The server fetches telemetry directly from verified providers.
 *    Client-submitted AQI values are never trusted or accepted as verified readings.
 * 2. Scientific Scale Separation: Clearly demarcates OpenWeather 1-5, CPCB indicative sub-indices,
 *    and US EPA AQI.
 * 3. Temporal & Geographic Integrity: Prohibits claiming city-wide generalization from a single
 *    monitoring point, and prohibits predicting time-specific improvements without forecast data.
 * 4. Graceful Degradation: If OpenWeather is unconfigured or unavailable, produces an educational
 *    context indicating that live location-specific data is absent.
 */
export async function getTrustedAirQualityContext(
  options?: ContextRetrievalOptions
): Promise<EnvironmentalContextSnapshot> {
  const lat = options?.latitude ?? siteConfig.defaultLocation.latitude;
  const lon = options?.longitude ?? siteConfig.defaultLocation.longitude;

  // Validate bounds
  const validLat = typeof lat === "number" && !isNaN(lat) && lat >= -90 && lat <= 90;
  const validLon = typeof lon === "number" && !isNaN(lon) && lon >= -180 && lon <= 180;

  if (!validLat || !validLon) {
    return createUnavailableContext(
      siteConfig.defaultLocation.latitude,
      siteConfig.defaultLocation.longitude,
      "Invalid geographic coordinates provided. Defaulting to Delhi Central reference point."
    );
  }

  const resolvedGeo = resolveLocationLabel({ latitude: lat, longitude: lon });
  const locationLabel = resolvedGeo.city || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;

  try {
    const reading: AirQualityReading = await openWeatherProvider.getCurrentAirQuality({
      latitude: lat,
      longitude: lon,
    });

    const limitations: string[] = [
      "OpenWeather readings are instantaneous surface measurements, not 24-hour certified averages.",
      "CPCB values shown are indicative instantaneous sub-indices. Official Indian National AQI legally mandates a 24-hour time-weighted average across at least 3 pollutants.",
      "OpenWeather qualitative index operates on a 1–5 integer scale and is strictly distinct from CPCB and US EPA 0–500 scales.",
      `Observation Scope: This reading reflects the local monitoring vicinity of ${reading.location.city || locationLabel}. It must NOT be described as representative of the entire city or region.`,
      "Forecast Telemetry: Predictive forecast data is NOT available in this snapshot. Time-specific future improvement windows cannot be determined from this instantaneous observation.",
    ];

    const cpcbSubIndex = reading.metadata?.indicativeSubIndices?.cpcbPM25SubIndex ?? reading.aqi;
    const cpcbCategory = reading.scaleCategory?.cpcb ?? reading.category;

    return {
      isAvailable: true,
      locationLabel: reading.location.city || locationLabel,
      latitude: lat,
      longitude: lon,
      timestamp: reading.timestamp,
      provider: "OpenWeather Air Pollution API",
      openWeatherIndex: reading.metadata?.rawProviderIndex,
      openWeatherCategory: mapOpenWeatherIndexToCategory(reading.metadata?.rawProviderIndex),
      pollutants: {
        pm25: reading.pollutants.pm25,
        pm10: reading.pollutants.pm10,
        no2: reading.pollutants.no2,
        so2: reading.pollutants.so2,
        co: reading.pollutants.co,
        o3: reading.pollutants.o3,
        nh3: reading.pollutants.nh3,
      },
      cpcbIndicative: {
        dominantPollutant: reading.dominantPollutant,
        subIndex: cpcbSubIndex,
        category: cpcbCategory,
        isOfficial24HrCPCBNAQIAvailable: false,
      },
      usEpaAqi: {
        aqi: reading.metadata?.indicativeSubIndices?.usEpaPM25AQI ?? reading.aqi,
        category: reading.scaleCategory?.usEpa ?? reading.category,
      },
      scientificLimitations: limitations,
      isForecast: false,
    };
  } catch (err: unknown) {
    const reason =
      err instanceof Error
        ? err.message
        : "Failed to connect to air quality telemetry provider.";

    return createUnavailableContext(lat, lon, reason, locationLabel);
  }
}

function createUnavailableContext(
  lat: number,
  lon: number,
  reason: string,
  label?: string
): EnvironmentalContextSnapshot {
  const defaultLabel =
    label ||
    resolveLocationLabel({ latitude: lat, longitude: lon }).city ||
    `${lat.toFixed(2)}, ${lon.toFixed(2)}`;

  return {
    isAvailable: false,
    unavailabilityReason: reason,
    locationLabel: defaultLabel,
    latitude: lat,
    longitude: lon,
    timestamp: new Date().toISOString(),
    provider: "None (Telemetry Unavailable)",
    scientificLimitations: [
      "Live environmental telemetry is currently unavailable. No verified sensor measurements exist for this query.",
      "Guidance must be general, educational, and not assert specific live pollutant concentrations.",
      "Predictive forecast data is unavailable. No specific future time improvement windows can be determined.",
    ],
  };
}

function mapOpenWeatherIndexToCategory(index?: number): string {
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
 * Produces a typed, JSON-serializable representation of environmental telemetry
 * for structured prompt packaging.
 */
export function formatContextObjectForPrompt(context: EnvironmentalContextSnapshot) {
  if (!context.isAvailable) {
    return {
      status: "UNAVAILABLE",
      reason: context.unavailabilityReason || "No live telemetry available",
      location_requested: context.locationLabel,
      coordinates: { latitude: context.latitude, longitude: context.longitude },
      is_forecast_data_available: false,
      scientific_guideline:
        "No verified live pollution readings exist for this location. Do NOT invent AQI values or future time improvement windows.",
    };
  }

  const p = context.pollutants || {};
  return {
    status: "VERIFIED_LIVE_TELEMETRY",
    observation_time_utc: context.timestamp,
    location: context.locationLabel,
    coordinates: { latitude: context.latitude, longitude: context.longitude },
    data_provider: context.provider,
    is_forecast_data_available: context.isForecast === true,
    geographic_scope:
      "Local monitoring station vicinity only. NOT representative of entire city or metropolitan territory.",
    temporal_scope:
      "Instantaneous surface observation. Predictive forecast is NOT available; cannot predict future hours.",
    raw_provider_index: {
      scale: "openweather-1-5",
      value: context.openWeatherIndex ?? null,
      category: context.openWeatherCategory ?? "Unknown",
    },
    indicative_cpcb_subindex: {
      dominant_pollutant: context.cpcbIndicative?.dominantPollutant ?? "N/A",
      sub_index: context.cpcbIndicative?.subIndex ?? null,
      category: context.cpcbIndicative?.category ?? "N/A",
      is_official_24hr_cpcb_naqi: false,
    },
    indicative_us_epa_aqi: {
      aqi: context.usEpaAqi?.aqi ?? null,
      category: context.usEpaAqi?.category ?? "N/A",
    },
    measured_pollutant_concentrations: {
      pm25_ug_m3: p.pm25 ?? null,
      pm10_ug_m3: p.pm10 ?? null,
      no2_ug_m3: p.no2 ?? null,
      so2_ug_m3: p.so2 ?? null,
      co_ug_m3: p.co ?? null,
      o3_ug_m3: p.o3 ?? null,
      nh3_ug_m3: p.nh3 ?? null,
    },
    scientific_limitations: context.scientificLimitations,
  };
}

/**
 * Formats the environmental context snapshot into an XML-delimited prompt block
 * for backwards-compatibility or text-mode consumers.
 */
export function formatContextForPrompt(
  context: EnvironmentalContextSnapshot
): string {
  if (!context.isAvailable) {
    return `<trusted_air_quality_context>
STATUS: UNAVAILABLE
REASON: ${context.unavailabilityReason || "No live telemetry available"}
LOCATION_REQUESTED: ${context.locationLabel} (${context.latitude.toFixed(4)}, ${context.longitude.toFixed(4)})
IS_FORECAST_DATA_AVAILABLE: FALSE
NOTICE: You do not have verified live pollution readings for this location. Do NOT invent or assume current AQI readings. Provide general educational guidance and explicitly inform the user that live air data could not be retrieved.
</trusted_air_quality_context>`;
  }

  const p = context.pollutants || {};
  return `<trusted_air_quality_context>
STATUS: VERIFIED_LIVE_TELEMETRY
OBSERVATION_TIME_UTC: ${context.timestamp}
LOCATION: ${context.locationLabel} (${context.latitude.toFixed(4)}, ${context.longitude.toFixed(4)})
DATA_PROVIDER: ${context.provider}
IS_FORECAST_DATA_AVAILABLE: FALSE
GEOGRAPHIC_SCOPE: Local monitoring station vicinity only. NOT representative of the entire city or region.
RAW_PROVIDER_INDEX: ${context.openWeatherIndex ?? "N/A"} / 5 (${context.openWeatherCategory ?? "N/A"}) [Scale: 1=Good, 2=Fair, 3=Moderate, 4=Poor, 5=Very Poor]
INDICATIVE_CPCB_SUBINDEX: ${context.cpcbIndicative?.subIndex ?? "N/A"} (${context.cpcbIndicative?.category ?? "N/A"}) [DOMINANT: ${context.cpcbIndicative?.dominantPollutant ?? "N/A"}]
INDICATIVE_US_EPA_AQI: ${context.usEpaAqi?.aqi ?? "N/A"} (${context.usEpaAqi?.category ?? "N/A"})
MEASURED_CONCENTRATIONS:
  - PM2.5: ${p.pm25 !== undefined ? `${p.pm25.toFixed(1)} µg/m³` : "Unavailable"}
  - PM10: ${p.pm10 !== undefined ? `${p.pm10.toFixed(1)} µg/m³` : "Unavailable"}
  - NO2: ${p.no2 !== undefined ? `${p.no2.toFixed(1)} µg/m³` : "Unavailable"}
  - SO2: ${p.so2 !== undefined ? `${p.so2.toFixed(1)} µg/m³` : "Unavailable"}
  - CO: ${p.co !== undefined ? `${p.co.toFixed(1)} µg/m³` : "Unavailable"}
  - O3: ${p.o3 !== undefined ? `${p.o3.toFixed(1)} µg/m³` : "Unavailable"}
  - NH3: ${p.nh3 !== undefined ? `${p.nh3.toFixed(1)} µg/m³` : "Unavailable"}
SCIENTIFIC_LIMITATIONS:
${context.scientificLimitations.map((l) => `  * ${l}`).join("\n")}
</trusted_air_quality_context>`;
}
