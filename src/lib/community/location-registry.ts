import { CommunityLocation } from "@/types/community";

/**
 * Curated registry of community monitoring locations.
 *
 * SCIENTIFIC CLASSIFICATION & PROVENANCE INTEGRITY:
 * OpenWeather coordinate queries evaluate provider-reported numerical atmospheric model estimates.
 * They are STRICTLY classified as `modelled_coordinate` and must NEVER be falsely labelled
 * as physical monitoring stations.
 *
 * In accordance with Level 6.0.1 scientific audit standards:
 * Specific claims regarding underlying model sources (e.g., CAMS), spatial grid resolutions (e.g., 0.25°),
 * and reanalysis update frequencies are NOT asserted unless verified by official contract documentation,
 * and are represented as "Undisclosed by provider".
 *
 * Curated coordinates are application-selected reference points and do not represent entire neighborhoods
 * or certified environmental monitoring stations.
 */
export const COMMUNITY_MONITORING_LOCATIONS: ReadonlyArray<CommunityLocation> = [
  {
    id: "delhi-anand-vihar",
    name: "Anand Vihar Reference Point (Modelled Coordinate)",
    neighborhood: "Anand Vihar",
    city: "Delhi",
    stateOrRegion: "National Capital Region",
    country: "India",
    latitude: 28.6469,
    longitude: 77.3160,
    classification: "modelled_coordinate",
    provider: "OpenWeather Air Pollution API",
    pollutantCoverage: ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"],
    provenance: {
      sourceName: "OpenWeather Air Pollution API",
      description: "Provider-reported atmospheric model estimate for an application-selected reference coordinate. Underlying chemical transport and dispersion model sources are undisclosed by provider.",
      updateFrequency: "Undisclosed by provider",
      limitations: "Modelled coordinate estimate for an application-selected reference point; does not represent a physical ground monitoring station or the entire neighborhood. Underlying data sources, spatial grid resolution, and model update schedules are undisclosed by the provider.",
      spatialResolution: "Undisclosed by provider",
    },
  },
  {
    id: "delhi-central",
    name: "Central Delhi Reference Point (Modelled Coordinate)",
    neighborhood: "Connaught Place",
    city: "New Delhi",
    stateOrRegion: "National Capital Region",
    country: "India",
    latitude: 28.6139,
    longitude: 77.2090,
    classification: "modelled_coordinate",
    provider: "OpenWeather Air Pollution API",
    pollutantCoverage: ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"],
    provenance: {
      sourceName: "OpenWeather Air Pollution API",
      description: "Provider-reported atmospheric model estimate for an application-selected reference coordinate in commercial urban core. Underlying model sources are undisclosed by provider.",
      updateFrequency: "Undisclosed by provider",
      limitations: "Modelled coordinate estimate for an application-selected reference point; does not represent a physical ground monitoring station or the entire neighborhood. Underlying data sources, spatial grid resolution, and model update schedules are undisclosed by the provider.",
      spatialResolution: "Undisclosed by provider",
    },
  },
  {
    id: "delhi-dwarka",
    name: "Dwarka Reference Point (Modelled Coordinate)",
    neighborhood: "Dwarka Sector 8",
    city: "Delhi",
    stateOrRegion: "National Capital Region",
    country: "India",
    latitude: 28.5700,
    longitude: 77.0700,
    classification: "modelled_coordinate",
    provider: "OpenWeather Air Pollution API",
    pollutantCoverage: ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"],
    provenance: {
      sourceName: "OpenWeather Air Pollution API",
      description: "Provider-reported atmospheric model estimate for an application-selected reference coordinate in planned residential zone. Underlying model sources are undisclosed by provider.",
      updateFrequency: "Undisclosed by provider",
      limitations: "Modelled coordinate estimate for an application-selected reference point; does not represent a physical ground monitoring station or the entire neighborhood. Underlying data sources, spatial grid resolution, and model update schedules are undisclosed by the provider.",
      spatialResolution: "Undisclosed by provider",
    },
  },
  {
    id: "delhi-rohini",
    name: "Rohini Reference Point (Modelled Coordinate)",
    neighborhood: "Rohini Sector 16",
    city: "Delhi",
    stateOrRegion: "National Capital Region",
    country: "India",
    latitude: 28.7325,
    longitude: 77.1190,
    classification: "modelled_coordinate",
    provider: "OpenWeather Air Pollution API",
    pollutantCoverage: ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"],
    provenance: {
      sourceName: "OpenWeather Air Pollution API",
      description: "Provider-reported atmospheric model estimate for an application-selected reference coordinate in North-West residential belt. Underlying model sources are undisclosed by provider.",
      updateFrequency: "Undisclosed by provider",
      limitations: "Modelled coordinate estimate for an application-selected reference point; does not represent a physical ground monitoring station or the entire neighborhood. Underlying data sources, spatial grid resolution, and model update schedules are undisclosed by the provider.",
      spatialResolution: "Undisclosed by provider",
    },
  },
  {
    id: "delhi-okhla",
    name: "Okhla Reference Point (Modelled Coordinate)",
    neighborhood: "Okhla Phase II",
    city: "Delhi",
    stateOrRegion: "National Capital Region",
    country: "India",
    latitude: 28.5300,
    longitude: 77.2700,
    classification: "modelled_coordinate",
    provider: "OpenWeather Air Pollution API",
    pollutantCoverage: ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"],
    provenance: {
      sourceName: "OpenWeather Air Pollution API",
      description: "Provider-reported atmospheric model estimate for an application-selected reference coordinate in mixed commercial/industrial zone. Underlying model sources are undisclosed by provider.",
      updateFrequency: "Undisclosed by provider",
      limitations: "Modelled coordinate estimate for an application-selected reference point; does not represent a physical ground monitoring station or the entire neighborhood. Underlying data sources, spatial grid resolution, and model update schedules are undisclosed by the provider.",
      spatialResolution: "Undisclosed by provider",
    },
  },
  {
    id: "noida-sec62",
    name: "Noida Sector 62 Reference Point (Modelled Coordinate)",
    neighborhood: "Sector 62",
    city: "Noida",
    stateOrRegion: "Uttar Pradesh",
    country: "India",
    latitude: 28.6250,
    longitude: 77.3650,
    classification: "modelled_coordinate",
    provider: "OpenWeather Air Pollution API",
    pollutantCoverage: ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"],
    provenance: {
      sourceName: "OpenWeather Air Pollution API",
      description: "Provider-reported atmospheric model estimate for an application-selected reference coordinate in institutional and technology corridor. Underlying model sources are undisclosed by provider.",
      updateFrequency: "Undisclosed by provider",
      limitations: "Modelled coordinate estimate for an application-selected reference point; does not represent a physical ground monitoring station or the entire neighborhood. Underlying data sources, spatial grid resolution, and model update schedules are undisclosed by the provider.",
      spatialResolution: "Undisclosed by provider",
    },
  },
  {
    id: "gurugram-cybercity",
    name: "Gurugram Cyber City Reference Point (Modelled Coordinate)",
    neighborhood: "DLF Phase 2",
    city: "Gurugram",
    stateOrRegion: "Haryana",
    country: "India",
    latitude: 28.4950,
    longitude: 77.0890,
    classification: "modelled_coordinate",
    provider: "OpenWeather Air Pollution API",
    pollutantCoverage: ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"],
    provenance: {
      sourceName: "OpenWeather Air Pollution API",
      description: "Provider-reported atmospheric model estimate for an application-selected reference coordinate in corporate expressway corridor. Underlying model sources are undisclosed by provider.",
      updateFrequency: "Undisclosed by provider",
      limitations: "Modelled coordinate estimate for an application-selected reference point; does not represent a physical ground monitoring station or the entire neighborhood. Underlying data sources, spatial grid resolution, and model update schedules are undisclosed by the provider.",
      spatialResolution: "Undisclosed by provider",
    },
  },
];

/**
 * Retrieves a community location by its unique ID.
 */
export function getCommunityLocationById(id: string): CommunityLocation | null {
  return COMMUNITY_MONITORING_LOCATIONS.find((loc) => loc.id === id) || null;
}

/**
 * Retrieves all registered community locations.
 */
export function getAllCommunityLocations(): CommunityLocation[] {
  return [...COMMUNITY_MONITORING_LOCATIONS];
}

/**
 * Determines data freshness status based on reading timestamp.
 * Fresh: < 60 minutes
 * Stale: 60 - 180 minutes
 * Outdated: > 180 minutes
 */
export function evaluateDataFreshness(timestampIso: string): {
  status: "fresh" | "stale" | "outdated" | "unknown";
  ageMinutes: number;
} {
  try {
    const observationTime = new Date(timestampIso).getTime();
    if (isNaN(observationTime)) {
      return { status: "unknown", ageMinutes: -1 };
    }
    const ageMinutes = Math.max(0, Math.round((Date.now() - observationTime) / 60000));

    if (ageMinutes <= 60) {
      return { status: "fresh", ageMinutes };
    } else if (ageMinutes <= 180) {
      return { status: "stale", ageMinutes };
    } else {
      return { status: "outdated", ageMinutes };
    }
  } catch {
    return { status: "unknown", ageMinutes: -1 };
  }
}
