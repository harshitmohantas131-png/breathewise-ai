import { AirQualityReading, GeoLocation, HourlyForecastItem } from "@/types/aqi";

/**
 * Provider-agnostic interface for fetching air quality data.
 * Protects frontend and application core from proprietary API schemas.
 */
export interface IAirQualityProvider {
  readonly providerName: string;

  /**
   * Fetch current air quality metrics for a coordinate pair.
   */
  getCurrentAirQuality(coords: { latitude: number; longitude: number }): Promise<AirQualityReading>;

  /**
   * Fetch hourly air quality forecast.
   */
  getHourlyForecast(
    coords: { latitude: number; longitude: number },
    hours?: number
  ): Promise<HourlyForecastItem[]>;

  /**
   * Reverse geocode coordinates or search location name.
   */
  resolveLocation(coords: { latitude: number; longitude: number }): Promise<GeoLocation>;
}

