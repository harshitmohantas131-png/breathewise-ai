export type AQICategory =
  | "good"
  | "moderate"
  | "unhealthy-sensitive"
  | "unhealthy"
  | "very-unhealthy"
  | "hazardous";

export interface GeoLocation {
  latitude: number;
  longitude: number;
  city?: string;
  country?: string;
  region?: string;
}

export interface PollutantConcentrations {
  pm25: number;   // µg/m³
  pm10: number;   // µg/m³
  o3: number;     // ppb or µg/m³
  no2: number;    // ppb or µg/m³
  so2: number;    // ppb or µg/m³
  co: number;     // ppm or mg/m³
}

export interface AirQualityReading {
  aqi: number;
  category: AQICategory;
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
}

export interface HourlyForecastItem {
  timestamp: string;
  aqi: number;
  category: AQICategory;
  dominantPollutant: string;
}

