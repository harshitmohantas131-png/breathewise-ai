import { AirQualityReading, GeoLocation, HourlyForecastItem } from "@/types/aqi";

/**
 * Provider-agnostic interface for fetching air quality data.
 * Protects frontend and application core from proprietary API schemas.
 *
 * SCIENTIFIC SCALE INTEGRITY RULE:
 * Implementations must clearly identify the scale of their output:
 * 1. 'cpcb'        : India's CPCB National Air Quality Index (0 - 500+)
 * 2. 'us-epa'      : US EPA Air Quality Index (0 - 500)
 * 3. 'openweather' : OpenWeather raw pollutant concentrations mapped to CPCB/EPA,
 *                    with the qualitative 1-5 index kept separate in scaleCategory.
 *
 * An external proprietary index (e.g. OpenWeather 1-5) must NEVER be returned
 * as the numerical `aqi` without explicit scale designation and transformation.
 */
export interface IAirQualityProvider {
  readonly providerName: string;

  /**
   * Fetch current air quality metrics for a coordinate pair.
   * Returned `AirQualityReading` must explicitly designate its `scale`.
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

