import { WeatherInfluenceData } from "@/types/predictive";

/**
 * WeatherInfluenceAnalyzer
 *
 * Evaluates contextual meteorological influences on atmospheric dispersion
 * without inferring false physical causation or claiming unvalidated microclimate models.
 */
export class WeatherInfluenceAnalyzer {
  public static analyzeWeatherInfluence(data: Partial<WeatherInfluenceData> | null | undefined): WeatherInfluenceData | null {
    if (!data) return null;

    const recordedAt = data.recordedAt || new Date().toISOString();
    const source = data.source || "OpenWeather Atmospheric Feed";
    const freshness = data.freshness || "fresh";

    const temp = data.temperatureCelsius != null && Number.isFinite(data.temperatureCelsius) ? data.temperatureCelsius : null;
    const hum = data.relativeHumidityPercent != null && Number.isFinite(data.relativeHumidityPercent) ? data.relativeHumidityPercent : null;
    const wind = data.windSpeedMps != null && Number.isFinite(data.windSpeedMps) ? data.windSpeedMps : null;
    const windDir = data.windDirectionDegrees != null && Number.isFinite(data.windDirectionDegrees) ? data.windDirectionDegrees : null;
    const precip = data.precipitationMm != null && Number.isFinite(data.precipitationMm) ? data.precipitationMm : null;

    // Generate factual contextual summary
    const contexts: string[] = [];

    if (wind != null) {
      if (wind < 1.5) {
        contexts.push("Stagnant surface air: Low wind speed (< 1.5 m/s) impairs horizontal dispersion, fostering localized pollutant accumulation.");
      } else if (wind > 4.0) {
        contexts.push("Active surface ventilation: Moderate wind speed (> 4.0 m/s) enhances horizontal dilution of localized emissions.");
      } else {
        contexts.push(`Moderate surface airflow (${wind.toFixed(1)} m/s).`);
      }
    }

    if (hum != null && hum > 75) {
      contexts.push(`Elevated relative humidity (${hum.toFixed(0)}%): High moisture can accelerate secondary aerosol formation and hygroscopic particulate growth.`);
    }

    if (precip != null && precip > 0.5) {
      contexts.push(`Measurable precipitation (${precip.toFixed(1)} mm): Atmospheric washout provides transient particulate scavenging.`);
    }

    if (temp != null && temp < 15) {
      contexts.push(`Cool ambient temperature (${temp.toFixed(1)}°C): Shallow boundary layers during cooler hours can trap ground emissions beneath nocturnal thermal inversions.`);
    }

    const meteorologicalContext = contexts.length > 0 ? contexts.join(" ") : "Meteorological parameters within standard baseline ranges.";

    return {
      source,
      freshness,
      temperatureCelsius: temp,
      relativeHumidityPercent: hum,
      windSpeedMps: wind,
      windDirectionDegrees: windDir,
      precipitationMm: precip,
      meteorologicalContext,
      recordedAt,
    };
  }
}
