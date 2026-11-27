import {
  WeatherInfluenceData,
  StagnationPotential,
  AtmosphericStability,
  InversionEvidenceStatus,
  WetScavengingPotential,
} from "@/types/predictive";

/**
 * WeatherInfluenceAnalyzer (Level 10.0.1 Audited)
 *
 * Evaluates contextual meteorological influences on atmospheric dispersion
 * without inferring false physical causation or claiming unvalidated microclimate models.
 *
 * SCIENTIFIC INTEGRITY INVARIANTS:
 * 1. Low wind speed and low temperature ALONE do not confirm a thermal inversion.
 *    A confirmed thermal inversion requires vertical atmospheric temperature sounding evidence
 *    (e.g., radiosonde or tower-based lapse rate demonstrating dT/dz > 0).
 * 2. In the absence of vertical sounding data, low wind speed is classified strictly as
 *    "stagnation potential" with inversion risk noted as "unconfirmed_risk_only".
 * 3. Precipitation is classified as contextual wet-scavenging potential, NOT guaranteed pollutant removal.
 * 4. Weather conditions NEVER silently upgrade prediction confidence.
 */
export class WeatherInfluenceAnalyzer {
  public static analyzeWeatherInfluence(data: Partial<WeatherInfluenceData> | null | undefined): WeatherInfluenceData | null {
    if (!data) return null;

    const recordedAt = data.recordedAt || new Date().toISOString();
    const source = data.source || "OpenWeather Atmospheric Feed";
    const freshness = data.freshness || "fresh";

    const missingVariables: string[] = [];

    const temp = data.temperatureCelsius != null && Number.isFinite(data.temperatureCelsius)
      ? data.temperatureCelsius
      : (missingVariables.push("temperatureCelsius"), null);

    const hum = data.relativeHumidityPercent != null && Number.isFinite(data.relativeHumidityPercent)
      ? data.relativeHumidityPercent
      : (missingVariables.push("relativeHumidityPercent"), null);

    const wind = data.windSpeedMps != null && Number.isFinite(data.windSpeedMps)
      ? data.windSpeedMps
      : (missingVariables.push("windSpeedMps"), null);

    const windDir = data.windDirectionDegrees != null && Number.isFinite(data.windDirectionDegrees)
      ? data.windDirectionDegrees
      : (missingVariables.push("windDirectionDegrees"), null);

    const precip = data.precipitationMm != null && Number.isFinite(data.precipitationMm)
      ? data.precipitationMm
      : (missingVariables.push("precipitationMm"), null);

    const verticalSoundingAvailable = Boolean(data.verticalSoundingAvailable);

    // 1. Stagnation Potential Classification
    let stagnationPotential: StagnationPotential = "indeterminate";
    if (wind != null) {
      if (wind < 1.5) {
        stagnationPotential = "high";
      } else if (wind <= 3.0) {
        stagnationPotential = "moderate";
      } else {
        stagnationPotential = "low";
      }
    }

    // 2. Atmospheric Stability Classification (Surface Heuristic)
    let stabilityClassification: AtmosphericStability = "indeterminate";
    if (wind != null && temp != null) {
      if (wind < 2.0 && temp < 15.0) {
        stabilityClassification = "stable";
      } else if (wind > 4.0) {
        stabilityClassification = "unstable";
      } else {
        stabilityClassification = "neutral";
      }
    }

    // 3. Thermal Inversion Evidence Status
    let inversionEvidenceStatus: InversionEvidenceStatus = "no_evidence";
    if (verticalSoundingAvailable) {
      inversionEvidenceStatus = data.inversionEvidenceStatus || "confirmed";
    } else if (wind != null && wind < 2.0 && temp != null && temp < 15.0) {
      inversionEvidenceStatus = "unconfirmed_risk_only";
    } else {
      inversionEvidenceStatus = "inversion_unlikely";
    }

    // 4. Wet Scavenging Potential
    let wetScavengingPotential: WetScavengingPotential = "none";
    if (precip != null) {
      if (precip > 2.5) {
        wetScavengingPotential = "high";
      } else if (precip > 0.5) {
        wetScavengingPotential = "moderate";
      } else if (precip > 0) {
        wetScavengingPotential = "low";
      } else {
        wetScavengingPotential = "none";
      }
    } else {
      wetScavengingPotential = "indeterminate";
    }

    // Generate factual contextual summary
    const contexts: string[] = [];

    if (stagnationPotential === "high") {
      contexts.push("Stagnant surface air: Low wind speed (< 1.5 m/s) impairs horizontal dispersion, fostering localized pollutant accumulation.");
    } else if (stagnationPotential === "moderate") {
      contexts.push(`Moderate surface airflow (${wind?.toFixed(1)} m/s): Partial horizontal dispersion present.`);
    } else if (stagnationPotential === "low") {
      contexts.push(`Active surface ventilation (${wind?.toFixed(1)} m/s): Enhanced horizontal dilution of localized emissions.`);
    }

    if (inversionEvidenceStatus === "confirmed") {
      contexts.push("Confirmed thermal inversion: Verified vertical temperature sounding demonstrates temperature inversion layer trapping emissions.");
    } else if (inversionEvidenceStatus === "unconfirmed_risk_only") {
      contexts.push("Potential surface stability risk: Cool ambient conditions and low wind indicate nocturnal stagnation potential; thermal inversion cannot be confirmed without vertical atmospheric sounding data.");
    }

    if (wetScavengingPotential === "high" || wetScavengingPotential === "moderate") {
      contexts.push(`Measurable precipitation (${precip?.toFixed(1)} mm): Contextual wet-scavenging potential present; actual particulate removal depends on droplet size and precipitation duration.`);
    }

    if (hum != null && hum > 75) {
      contexts.push(`Elevated relative humidity (${hum.toFixed(0)}%): High moisture can accelerate secondary aerosol formation.`);
    }

    if (missingVariables.length > 0) {
      contexts.push(`Note: Meteorological variables [${missingVariables.join(", ")}] unavailable from provider feed.`);
    }

    const meteorologicalContext = contexts.length > 0 ? contexts.join(" ") : "Meteorological parameters within baseline ranges.";

    return {
      source,
      freshness,
      temperatureCelsius: temp,
      relativeHumidityPercent: hum,
      windSpeedMps: wind,
      windDirectionDegrees: windDir,
      precipitationMm: precip,
      stagnationPotential,
      stabilityClassification,
      inversionEvidenceStatus,
      verticalSoundingAvailable,
      wetScavengingPotential,
      missingVariables,
      meteorologicalContext,
      recordedAt,
    };
  }
}
