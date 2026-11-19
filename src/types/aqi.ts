/**
 * Distinguishes the standard air quality index systems supported by BreatheWiseAI.
 *
 * 1. 'cpcb'        : India Central Pollution Control Board (CPCB) NAQI (0 - 500+)
 *                    6 categories: Good, Satisfactory, Moderate, Poor, Very Poor, Severe.
 * 2. 'us-epa'      : United States Environmental Protection Agency AQI (0 - 500)
 *                    6 categories: Good, Moderate, Unhealthy for Sensitive, Unhealthy, Very Unhealthy, Hazardous.
 * 3. 'openweather' : OpenWeather Air Pollution API qualitative rating (1 - 5)
 *                    5 integer steps: 1=Good, 2=Fair, 3=Moderate, 4=Poor, 5=Very Poor.
 *
 * NOTE: These scales are distinct and must never be conflated.
 */
export type AQIScale = "cpcb" | "us-epa" | "openweather";

/**
 * India's Central Pollution Control Board (CPCB) NAQI Categories
 * Authoritative Standard: CPCB, Ministry of Environment, Forest and Climate Change, Govt of India (2014)
 */
export type CPCBCategory =
  | "good"          // 0 - 50
  | "satisfactory"  // 51 - 100
  | "moderate"      // 101 - 200
  | "poor"          // 201 - 300
  | "very-poor"     // 301 - 400
  | "severe";       // 401 - 500+

/**
 * US Environmental Protection Agency (EPA) AQI Categories
 * Authoritative Standard: US EPA Air Quality Index (Technical Assistance Document, EPA-454/B-18-007)
 */
export type USEPACategory =
  | "good"                 // 0 - 50
  | "moderate"             // 51 - 100
  | "unhealthy-sensitive"  // 101 - 150
  | "unhealthy"            // 151 - 200
  | "very-unhealthy"       // 201 - 300
  | "hazardous";           // 301 - 500

/**
 * OpenWeather Air Pollution API Qualitative Index (1-5 integer scale)
 */
export type OpenWeatherAQIIndex = 1 | 2 | 3 | 4 | 5;

/**
 * Backward-compatibility alias for US EPA category (default UI badge variant mapping).
 */
export type AQICategory = USEPACategory;

export interface GeoLocation {
  latitude: number;
  longitude: number;
  city?: string;
  country?: string;
  region?: string;
}

export interface PollutantConcentrations {
  pm25: number;        // µg/m³
  pm10: number;        // µg/m³
  o3: number;          // µg/m³
  no2: number;         // µg/m³
  so2: number;         // µg/m³
  co: number;          // µg/m³ (OpenWeather standard) or mg/m³
  nh3?: number;        // µg/m³ (Ammonia)
  no?: number;         // µg/m³ (Nitrogen Monoxide)
}

/**
 * Scientific provenance and metadata for air quality measurements.
 */
export interface AirQualityMetadata {
  averagingPeriod: "instantaneous" | "1-hour" | "8-hour" | "24-hour";
  isOfficial24HrCPCBNAQIAvailable: boolean;
  cpcbUnavailabilityReason?: string;
  indicativeSubIndices?: {
    cpcbPM25SubIndex?: number;
    cpcbPM10SubIndex?: number;
    usEpaPM25AQI?: number;
  };
  rawProviderIndex?: OpenWeatherAQIIndex;
  pollutantUnits: Record<keyof PollutantConcentrations, string>;
}

export interface AirQualityReading {
  scale: AQIScale;
  aqi: number;
  category: USEPACategory | CPCBCategory;
  scaleCategory?: {
    cpcb?: CPCBCategory;
    usEpa?: USEPACategory;
    openWeatherIndex?: OpenWeatherAQIIndex;
  };
  dominantPollutant: keyof PollutantConcentrations;
  pollutants: PollutantConcentrations;
  location: GeoLocation;
  timestamp: string;
  healthRecommendations: {
    generalPopulation: string;
    sensitiveGroups: string;
    outdoorActivities: "safe" | "limit-prolonged" | "avoid";
    maskRecommended: boolean;
    airPurifierRecommended: boolean;
  };
  provider: string;
  metadata?: AirQualityMetadata;
}

export interface HourlyForecastItem {
  timestamp: string;
  scale?: AQIScale;
  aqi: number;
  category: USEPACategory | CPCBCategory;
  dominantPollutant: string;
  providerIndex?: OpenWeatherAQIIndex;
  pollutants?: PollutantConcentrations;
  isForecast?: boolean;
}

// ==============================================================================
// OpenWeather Raw API Schema Types
// ==============================================================================

export interface OpenWeatherComponents {
  co: number;
  no?: number;
  no2: number;
  o3: number;
  so2: number;
  pm2_5: number;
  pm10: number;
  nh3?: number;
}

export interface OpenWeatherPollutionItem {
  main: {
    aqi: OpenWeatherAQIIndex;
  };
  components: OpenWeatherComponents;
  dt: number;
}

export interface OpenWeatherAirPollutionResponse {
  coord: {
    lon: number;
    lat: number;
  };
  list: OpenWeatherPollutionItem[];
}
