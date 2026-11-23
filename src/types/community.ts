import { AirQualityReading, AQIScale, PollutantConcentrations } from "./aqi";

/**
 * Distinguishes physical ground-level sensor stations from modelled/reanalysis grid coordinates.
 *
 * SCIENTIFIC INTEGRITY RULE:
 * Never label an ordinary coordinate-based reanalysis result (such as OpenWeather's gridded CAMS model)
 * as a physical monitoring station.
 */
export type MonitoringClassification = "physical_station" | "modelled_coordinate";

/**
 * Data freshness classification evaluated against observation timestamps.
 */
export type DataFreshnessStatus = "fresh" | "stale" | "outdated" | "unknown";

/**
 * Standard pollutants tracked across community monitoring nodes.
 */
export type MonitoredPollutantKey = keyof PollutantConcentrations;

/**
 * Domain entity representing a community air quality monitoring location.
 */
export interface CommunityLocation {
  id: string;
  name: string;
  neighborhood: string;
  city: string;
  stateOrRegion: string;
  country: string;
  latitude: number;
  longitude: number;
  classification: MonitoringClassification;
  provider: string;
  pollutantCoverage: MonitoredPollutantKey[];
  provenance: {
    sourceName: string;
    description: string;
    updateFrequency: string;
    limitations: string;
    spatialResolution?: string;
  };
}

/**
 * An observed reading at a specific community monitoring location.
 */
export interface CommunityObservation {
  locationId: string;
  location: CommunityLocation;
  status: "available" | "partial" | "unavailable";
  observedAt: string; // ISO 8601 string
  fetchedAt: string;  // ISO 8601 string
  freshnessStatus: DataFreshnessStatus;
  freshnessAgeMinutes: number;
  reading: AirQualityReading | null;
  errorMessage?: string;
  dataQualityNotes: string[];
}

/**
 * Pairwise or multi-location comparison between community observations.
 */
export interface PollutantComparisonItem {
  pollutant: MonitoredPollutantKey;
  unit: string;
  valuesByLocation: Record<string, number | null>;
  difference?: number | null; // LocationA - LocationB when comparing exactly 2
  percentDifference?: number | null;
  higherLocationId?: string | null;
}

export interface CommunityComparisonResult {
  comparedLocationIds: string[];
  isDirectlyComparable: boolean;
  scaleCompatibility: {
    compatible: boolean;
    scaleA?: AQIScale;
    scaleB?: AQIScale;
    warning?: string;
  };
  measurementTypeCompatibility: {
    compatible: boolean;
    types: Record<string, MonitoringClassification>;
    warning?: string;
  };
  freshnessCompatibility: {
    compatible: boolean;
    maxTimestampDeltaMinutes: number;
    warning?: string;
  };
  pollutantDeltas: PollutantComparisonItem[];
  missingPollutantsByLocation: Record<string, MonitoredPollutantKey[]>;
  scientificWarnings: string[];
  guardrailDisclaimers: {
    noCitywideAggregationNotice: string;
    noNeighborhoodSafetyRankingNotice: string;
  };
}

/**
 * API response structure for /api/community/air-quality
 */
export interface CommunityAirQualityResponse {
  success: boolean;
  timestamp: string;
  totalLocations: number;
  availableCount: number;
  unavailableCount: number;
  observations: CommunityObservation[];
  disclaimer: string;
}
