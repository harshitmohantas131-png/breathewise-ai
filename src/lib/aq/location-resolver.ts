import { GeoLocation } from "@/types/aqi";

/**
 * Curated list of prominent urban centers in India with significant smog vulnerability.
 * Used for zero-cost, privacy-safe location matching without paid geocoders.
 */
export const MONITORED_URBAN_CENTERS: ReadonlyArray<GeoLocation & { id: string; label: string }> = [
  {
    id: "delhi-central",
    label: "New Delhi (Central)",
    city: "New Delhi",
    region: "National Capital Region",
    country: "India",
    latitude: 28.6139,
    longitude: 77.209,
  },
  {
    id: "delhi-anand-vihar",
    label: "Delhi (Anand Vihar)",
    city: "Delhi",
    region: "NCR - High Smog Sector",
    country: "India",
    latitude: 28.6469,
    longitude: 77.316,
  },
  {
    id: "jalandhar",
    label: "Jalandhar (Punjab)",
    city: "Jalandhar",
    region: "Punjab - Northern Plain",
    country: "India",
    latitude: 31.326,
    longitude: 75.5762,
  },
  {
    id: "mumbai",
    label: "Mumbai (Coastal/Bandra)",
    city: "Mumbai",
    region: "Maharashtra",
    country: "India",
    latitude: 19.0596,
    longitude: 72.8295,
  },
  {
    id: "bengaluru",
    label: "Bengaluru (Urban)",
    city: "Bengaluru",
    region: "Karnataka",
    country: "India",
    latitude: 12.9716,
    longitude: 77.5946,
  },
  {
    id: "kolkata",
    label: "Kolkata (Gangetic Plain)",
    city: "Kolkata",
    region: "West Bengal",
    country: "India",
    latitude: 22.5448,
    longitude: 88.3426,
  },
  {
    id: "lucknow",
    label: "Lucknow (Central UP)",
    city: "Lucknow",
    region: "Uttar Pradesh",
    country: "India",
    latitude: 26.8467,
    longitude: 80.9462,
  },
];

/**
 * Resolves a coordinate pair to a known location label or generates a formatted coordinate string.
 * Uses Euclidean proximity (~15km radius) for nearby matching.
 */
export function resolveLocationLabel(coords: {
  latitude: number;
  longitude: number;
}): GeoLocation {
  const matchThresholdDegrees = 0.15; // ~16 km radius

  for (const center of MONITORED_URBAN_CENTERS) {
    const latDiff = Math.abs(center.latitude - coords.latitude);
    const lonDiff = Math.abs(center.longitude - coords.longitude);

    if (latDiff <= matchThresholdDegrees && lonDiff <= matchThresholdDegrees) {
      return {
        latitude: coords.latitude,
        longitude: coords.longitude,
        city: center.city,
        region: center.region,
        country: center.country,
      };
    }
  }

  // Fallback to formatted coordinate representation
  return {
    latitude: coords.latitude,
    longitude: coords.longitude,
    city: `Lat: ${coords.latitude.toFixed(2)}, Lon: ${coords.longitude.toFixed(2)}`,
    country: "Custom Coordinates",
  };
}

