import {
  ObservationDataPoint,
  PredictiveForecast,
  PredictionHorizon,
  PredictionConfidence,
  WeatherInfluenceData,
} from "@/types/predictive";
import { TrendAnalysisEngine } from "./trend-analysis-engine";

export const PREDICTION_METHODOLOGY_NAME = "Deterministic Recency-Weighted Trend Projection";
export const PREDICTION_METHODOLOGY_VERSION = "1.0.0";

export interface HorizonRequirements {
  minObservations: number;
  minSpanHours: number;
  maxGapHours: number;
  dampingFactor: number;
}

export const HORIZON_RULES: Record<PredictionHorizon, HorizonRequirements> = {
  "6h": { minObservations: 4, minSpanHours: 3, maxGapHours: 4, dampingFactor: 0.85 },
  "12h": { minObservations: 6, minSpanHours: 6, maxGapHours: 4, dampingFactor: 0.70 },
  "24h": { minObservations: 12, minSpanHours: 12, maxGapHours: 5, dampingFactor: 0.50 },
};

/**
 * PredictiveIntelligenceEngine
 *
 * Implements transparent, reproducible, deterministic baseline near-term air quality forecasting.
 * Strictly adheres to empirical observational requirements:
 * - Never forces a numerical prediction when evidence is insufficient.
 * - Rejects stale, negative, non-finite, duplicate, or methodologically mismatched telemetry.
 * - Records full input provenance snapshot for exact reproducibility.
 */
export class PredictiveIntelligenceEngine {
  /**
   * Generates a deterministic near-term prediction if input observations qualify.
   */
  public static generateForecast(params: {
    locationId: string;
    geographicReference: string;
    horizon: PredictionHorizon;
    observations: ObservationDataPoint[];
    weatherData?: WeatherInfluenceData | null;
    createdBy?: string;
    generationTime?: Date;
  }): PredictiveForecast {
    const {
      locationId,
      geographicReference,
      horizon,
      observations: rawObservations,
      weatherData = null,
      createdBy = "system",
      generationTime = new Date(),
    } = params;

    const id = `fc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const generationTimestamp = generationTime.toISOString();
    const horizonHours = horizon === "6h" ? 6 : horizon === "12h" ? 12 : 24;
    const targetTimeMs = generationTime.getTime() + horizonHours * 3600 * 1000;
    const targetTimestamp = new Date(targetTimeMs).toISOString();

    const rules = HORIZON_RULES[horizon];
    const limitations: string[] = [];
    const warnings: string[] = [];

    // 1. Data Cleaning & Validation
    const invalidTelemetry = rawObservations.filter(
      (o) => !Number.isFinite(o.value) || o.value < 0 || isNaN(o.value)
    );
    if (invalidTelemetry.length > 0) {
      warnings.push(`Ignored ${invalidTelemetry.length} observation(s) containing non-finite or negative values.`);
    }

    const validObs = rawObservations
      .filter((o) => Number.isFinite(o.value) && o.value >= 0 && !isNaN(o.value))
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    // Fallback info from first valid observation
    const sample = validObs[0];
    const pollutant = sample?.pollutant || "PM2.5";
    const unit = sample?.unit || "µg/m³";
    const methodology = sample?.methodology || "regulatory_reference_station";
    const calibrationState = sample?.calibrationState || null;

    const inputSnapshot = {
      observationIds: validObs.map((o) => o.id),
      timestamps: validObs.map((o) => o.timestamp),
      values: validObs.map((o) => o.value),
      unit,
      pollutant,
      methodology,
      calibrationState,
      geographicReference,
    };

    // Stale telemetry check
    const staleObs = validObs.filter((o) => o.dataFreshness === "stale");
    if (staleObs.length > 0) {
      limitations.push("Stale telemetry violation: Input dataset contains expired or stale observations.");
    }

    // Cohort homogeneity check (pollutant, scale, units, methodology, calibration)
    const pollutants = new Set(validObs.map((o) => o.pollutant.toLowerCase().trim()));
    if (pollutants.size > 1) {
      limitations.push("Pollutant mismatch: Dataset mixes multiple pollutants. Predictions must evaluate a single pollutant.");
    }

    const units = new Set(validObs.map((o) => o.unit.toLowerCase().trim()));
    if (units.size > 1) {
      limitations.push("Unit mismatch: Dataset mixes multiple measurement units.");
    }

    const methodologies = new Set(validObs.map((o) => o.methodology));
    if (methodologies.size > 1) {
      limitations.push("Methodology mismatch: Cannot combine regulatory reference stations with indicative low-cost sensors.");
    }

    const calibrations = new Set(validObs.map((o) => (o.calibrationState || "unspecified").toLowerCase().trim()));
    if (calibrations.size > 1) {
      limitations.push("Calibration state mismatch: Dataset mixes multiple calibration regimes.");
    }

    // Geographic consistency check
    const geos = new Set(validObs.map((o) => o.geographicReference.toLowerCase().trim()));
    if (geos.size > 1) {
      limitations.push("Geographic reference mismatch: Dataset contains observations recorded at disparate locations.");
    }

    // Duplicate telemetry check (same timestamp, pollutant, geo)
    const seen = new Set<string>();
    let duplicateCount = 0;
    for (const o of validObs) {
      const key = `${o.timestamp}|${o.pollutant.toLowerCase().trim()}|${o.geographicReference.toLowerCase().trim()}`;
      if (seen.has(key)) {
        duplicateCount++;
      }
      seen.add(key);
    }
    if (duplicateCount > 0) {
      limitations.push(`Duplicate telemetry detected: ${duplicateCount} record(s) share identical timestamp and location.`);
    }

    // Check observation count against horizon requirements
    if (validObs.length < rules.minObservations) {
      limitations.push(
        `Insufficient observation count for ${horizon} horizon: Found ${validObs.length} observation(s); minimum required is ${rules.minObservations}.`
      );
    }

    // Check temporal span
    let spanHours = 0;
    if (validObs.length >= 2) {
      const t0 = new Date(validObs[0].timestamp).getTime();
      const tN = new Date(validObs[validObs.length - 1].timestamp).getTime();
      spanHours = (tN - t0) / (3600 * 1000);
      if (spanHours < rules.minSpanHours) {
        limitations.push(
          `Insufficient temporal span for ${horizon} horizon: Observations cover ${spanHours.toFixed(1)}h; minimum required is ${rules.minSpanHours}h.`
        );
      }

      // Check max temporal gap
      let maxGap = 0;
      for (let i = 1; i < validObs.length; i++) {
        const gap = (new Date(validObs[i].timestamp).getTime() - new Date(validObs[i - 1].timestamp).getTime()) / (3600 * 1000);
        if (gap > maxGap) {
          maxGap = gap;
        }
      }
      if (maxGap > rules.maxGapHours) {
        limitations.push(
          `Temporal continuity gap: Largest gap between consecutive observations is ${maxGap.toFixed(1)}h (exceeds threshold ${rules.maxGapHours}h).`
        );
      }
    }

    // Run trend analysis
    const trendAnalysis = TrendAnalysisEngine.analyzeTrend(validObs);

    // Weather association note
    let weatherAssociationNote: string | null = null;
    if (weatherData) {
      const tempStr = weatherData.temperatureCelsius != null ? `${weatherData.temperatureCelsius}°C` : "N/A";
      const humStr = weatherData.relativeHumidityPercent != null ? `${weatherData.relativeHumidityPercent}%` : "N/A";
      const windStr = weatherData.windSpeedMps != null ? `${weatherData.windSpeedMps} m/s` : "N/A";
      weatherAssociationNote = `Observed meteorological context: Temp ${tempStr}, RH ${humStr}, Wind ${windStr} (${weatherData.source}). Meteorological conditions correlate with dispersion boundary layers but do not establish certified pollutant causation.`;
    }

    // Determine eligibility
    const isEligible = limitations.length === 0;

    if (!isEligible) {
      limitations.push(
        "Forecast suppressed: Observational quality or coverage criteria not satisfied. Numerical prediction withheld to prevent spurious guidance."
      );
      return {
        id,
        locationId,
        geographicReference,
        pollutant,
        unit,
        predictionHorizon: horizon,
        horizonHours,
        generationTimestamp,
        targetTimestamp,
        inputObservationIds: validObs.map((o) => o.id),
        inputSnapshot,
        methodology: PREDICTION_METHODOLOGY_NAME,
        methodologyVersion: PREDICTION_METHODOLOGY_VERSION,
        isEligible: false,
        predictedValue: null,
        baselineValue: validObs.length > 0 ? validObs[validObs.length - 1].value : null,
        predictedChangePercent: null,
        trendClassification: trendAnalysis.trend,
        confidenceClassification: "insufficient_evidence",
        confidenceJustification: `Prediction withheld due to empirical limitations: ${limitations.join("; ")}`,
        weatherInfluence: weatherData,
        weatherAssociationNote,
        limitations,
        warnings,
        isDemo: validObs.some((o) => String(o.id).includes("hist") || String(o.id).includes("demo")),
        createdBy,
        createdAt: generationTimestamp,
      };
    }

    // 2. Deterministic Prediction Computation
    // Baseline value = latest valid observation
    const latestObs = validObs[validObs.length - 1];
    const baselineValue = latestObs.value;
    const slope = trendAnalysis.changeRatePerHour || 0; // unit per hour

    // Apply damped physical projection
    const rawDelta = slope * horizonHours * rules.dampingFactor;
    const rawPredicted = baselineValue + rawDelta;
    // Physical constraint: air quality concentration cannot fall below zero
    const predictedValue = Math.max(0, Math.round(rawPredicted * 10) / 10);
    const predictedChangePercent =
      baselineValue > 0
        ? Math.round(((predictedValue - baselineValue) / baselineValue) * 1000) / 10
        : 0;

    // 3. Confidence Classification
    const count = validObs.length;
    const cv = trendAnalysis.volatilityIndex || 0;
    let confidence: PredictionConfidence = "low";
    let justification = "";

    const isRegulatory = methodology === "regulatory_reference_station";
    const isCertified = calibrationState === "regulatory_certified" || isRegulatory;

    if (
      count >= (horizon === "24h" ? 18 : 12) &&
      spanHours >= (horizon === "24h" ? 18 : 10) &&
      isCertified &&
      cv <= 0.20 &&
      trendAnalysis.trend !== "volatile"
    ) {
      confidence = "high";
      justification = `High empirical coverage (${count} observations across ${spanHours.toFixed(1)}h), regulatory-certified monitoring methodology, low volatility (CV: ${(cv * 100).toFixed(1)}%), and consistent trend alignment.`;
    } else if (
      count >= rules.minObservations + 2 &&
      cv <= 0.35 &&
      trendAnalysis.trend !== "volatile"
    ) {
      confidence = "moderate";
      justification = `Adequate observational history (${count} observations, ${spanHours.toFixed(1)}h span) and acceptable variance (CV: ${(cv * 100).toFixed(1)}%) supporting a directional near-term projection.`;
    } else {
      confidence = "low";
      justification = `Sparse observation history (count: ${count}, span: ${spanHours.toFixed(1)}h) or elevated local fluctuation (CV: ${(cv * 100).toFixed(1)}%) limits projection certainty.`;
    }

    limitations.push(
      `Baseline deterministic projection based on empirical trend extrapolation with ${Math.round(rules.dampingFactor * 100)}% horizon damping factor.`
    );
    limitations.push(
      "Unanticipated meteorological shifts (e.g. abrupt wind shifts, sudden precipitation, regional biomass plumes) can rapidly decouple actual concentrations from baseline trend projections."
    );

    return {
      id,
      locationId,
      geographicReference,
      pollutant,
      unit,
      predictionHorizon: horizon,
      horizonHours,
      generationTimestamp,
      targetTimestamp,
      inputObservationIds: validObs.map((o) => o.id),
      inputSnapshot,
      methodology: PREDICTION_METHODOLOGY_NAME,
      methodologyVersion: PREDICTION_METHODOLOGY_VERSION,
      isEligible: true,
      predictedValue,
      baselineValue: Math.round(baselineValue * 10) / 10,
      predictedChangePercent,
      trendClassification: trendAnalysis.trend,
      confidenceClassification: confidence,
      confidenceJustification: justification,
      weatherInfluence: weatherData,
      weatherAssociationNote,
      limitations,
      warnings,
      isDemo: validObs.some((o) => String(o.id).includes("hist") || String(o.id).includes("demo")),
      createdBy,
      createdAt: generationTimestamp,
    };
  }
}
