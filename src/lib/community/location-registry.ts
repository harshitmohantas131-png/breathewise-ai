import { CommunityLocation } from "@/types/community";

/**
 * Curated registry of community monitoring locations.
 *
 * SCIENTIFIC CLASSIFICATION INTEGRITY:
 * OpenWeather coordinate queries evaluate gridded atmospheric reanalysis models (CAMS 0.25° grid).
 * They are STRICTLY classified as `modelled_coordinate` and must NEVER be falsely labelled
 * as physical monitoring stations.
 */
export const COMMUNITY_MONITORING_LOCATIONS: ReadonlyArray<CommunityLocation> = [
  {
    id: "delhi-anand-vihar",
    name: "Anand Vihar Community Point",
    neighborhood: "Anand Vihar",
    city: "Delhi",
    stateOrRegion: "National Capital Region",
    country: "India",
    latitude: 28.6469,
    longitude: 77.3160,
    classification: "modelled_coordinate",
    provider: "OpenWeather Air Pollution Model (CAMS Reanalysis)",
    pollutantCoverage: ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"],
    provenance: {
      sourceName: "Copernicus Atmosphere Monitoring Service (CAMS) via OpenWeather",
      description: "Atmospheric numerical dispersion model evaluating gridded air pollution fields.",
      updateFrequency: "Hourly reanalysis",
      limitations: "Modelled point estimate on a 0.25° spatial grid (~25 km resolution); does not capture hyper-local street canyon bus terminal plumes or physical station sensor microclimates.",
      spatialResolution: "0.25° (~25 km grid cell)",
    },
  },
  {
    id: "delhi-central",
    name: "Central Delhi Urban Core",
    neighborhood: "Connaught Place",
    city: "New Delhi",
    stateOrRegion: "National Capital Region",
    country: "India",
    latitude: 28.6139,
    longitude: 77.2090,
    classification: "modelled_coordinate",
    provider: "OpenWeather Air Pollution Model (CAMS Reanalysis)",
    pollutantCoverage: ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"],
    provenance: {
      sourceName: "Copernicus Atmosphere Monitoring Service (CAMS) via OpenWeather",
      description: "Gridded reanalysis model over commercial urban core.",
      updateFrequency: "Hourly reanalysis",
      limitations: "Gridded model smoothed across regional 0.25° grid (~25 km resolution); excludes micro-scale vehicular idling around inner ring intersections.",
      spatialResolution: "0.25° (~25 km grid cell)",
    },
  },
  {
    id: "delhi-dwarka",
    name: "Dwarka Sub-City Residential",
    neighborhood: "Dwarka Sector 8",
    city: "Delhi",
    stateOrRegion: "National Capital Region",
    country: "India",
    latitude: 28.5700,
    longitude: 77.0700,
    classification: "modelled_coordinate",
    provider: "OpenWeather Air Pollution Model (CAMS Reanalysis)",
    pollutantCoverage: ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"],
    provenance: {
      sourceName: "Copernicus Atmosphere Monitoring Service (CAMS) via OpenWeather",
      description: "Modelled reanalysis over planned residential sub-city near IGI airport corridor.",
      updateFrequency: "Hourly reanalysis",
      limitations: "Modelled on regional 0.25° grid (~25 km resolution); aircraft flight path emission dispersals are regionally integrated; local aircraft takeoff turbulence is not resolved.",
      spatialResolution: "0.25° (~25 km grid cell)",
    },
  },
  {
    id: "delhi-rohini",
    name: "Rohini Residential Belt",
    neighborhood: "Rohini Sector 16",
    city: "Delhi",
    stateOrRegion: "National Capital Region",
    country: "India",
    latitude: 28.7325,
    longitude: 77.1190,
    classification: "modelled_coordinate",
    provider: "OpenWeather Air Pollution Model (CAMS Reanalysis)",
    pollutantCoverage: ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"],
    provenance: {
      sourceName: "Copernicus Atmosphere Monitoring Service (CAMS) via OpenWeather",
      description: "North-West Delhi high-density residential zone model.",
      updateFrequency: "Hourly reanalysis",
      limitations: "Modelled on regional 0.25° grid (~25 km resolution); subject to North-Western biomass and agricultural smoke plumes; boundary layer inversion dynamics are modelled.",
      spatialResolution: "0.25° (~25 km grid cell)",
    },
  },
  {
    id: "delhi-okhla",
    name: "Okhla Industrial Corridor",
    neighborhood: "Okhla Phase II",
    city: "Delhi",
    stateOrRegion: "National Capital Region",
    country: "India",
    latitude: 28.5300,
    longitude: 77.2700,
    classification: "modelled_coordinate",
    provider: "OpenWeather Air Pollution Model (CAMS Reanalysis)",
    pollutantCoverage: ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"],
    provenance: {
      sourceName: "Copernicus Atmosphere Monitoring Service (CAMS) via OpenWeather",
      description: "Modelled atmospheric simulation over mixed industrial/commercial zone in South-East Delhi.",
      updateFrequency: "Hourly reanalysis",
      limitations: "Modelled on regional 0.25° grid (~25 km resolution); point-source smokestack emissions smoothed into grid cell; local heavy-truck freight emissions are spatially distributed.",
      spatialResolution: "0.25° (~25 km grid cell)",
    },
  },
  {
    id: "noida-sec62",
    name: "Noida Sector 62 Institutional Hub",
    neighborhood: "Sector 62",
    city: "Noida",
    stateOrRegion: "Uttar Pradesh",
    country: "India",
    latitude: 28.6250,
    longitude: 77.3650,
    classification: "modelled_coordinate",
    provider: "OpenWeather Air Pollution Model (CAMS Reanalysis)",
    pollutantCoverage: ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"],
    provenance: {
      sourceName: "Copernicus Atmosphere Monitoring Service (CAMS) via OpenWeather",
      description: "Eastern NCR institutional and technology corridor model.",
      updateFrequency: "Hourly reanalysis",
      limitations: "Modelled on regional 0.25° grid (~25 km resolution); excludes construction dust spikes from ongoing highway infrastructure projects.",
      spatialResolution: "0.25° (~25 km grid cell)",
    },
  },
  {
    id: "gurugram-cybercity",
    name: "Gurugram Cyber City Commercial",
    neighborhood: "DLF Phase 2",
    city: "Gurugram",
    stateOrRegion: "Haryana",
    country: "India",
    latitude: 28.4950,
    longitude: 77.0890,
    classification: "modelled_coordinate",
    provider: "OpenWeather Air Pollution Model (CAMS Reanalysis)",
    pollutantCoverage: ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3"],
    provenance: {
      sourceName: "Copernicus Atmosphere Monitoring Service (CAMS) via OpenWeather",
      description: "South-Western NCR corporate expressway corridor model.",
      updateFrequency: "Hourly reanalysis",
      limitations: "Modelled on regional 0.25° grid (~25 km resolution); expressway vehicular congestion plumes are smoothed across regional grid cell.",
      spatialResolution: "0.25° (~25 km grid cell)",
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
