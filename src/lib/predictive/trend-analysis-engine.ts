import {
  ObservationDataPoint,
  TrendAnalysisResult,
  TrendClassification,
  DampingSensitivityOption,
} from "@/types/predictive";

export interface TrendAnalysisConfig {
  minObservations: number;
  minSpanHours: number;
  stabilityThresholdPercent: number; // e.g. 5% change threshold
  volatilityCvThreshold: number; // Coefficient of variation threshold for volatility (e.g. 0.35)
}

export const DEFAULT_TREND_CONFIG: TrendAnalysisConfig = {
  minObservations: 4,
  minSpanHours: 3,
  stabilityThresholdPercent: 5.0,
  volatilityCvThreshold: 0.30,
};

/**
 * TrendAnalysisEngine
 *
 * Deterministically analyzes historical time-series air quality telemetry.
 * Strictly separates observed historical trajectory from future forecasting.
 * Classifies empirical trends and provides damping parameter sensitivity evaluations.
 */
export class TrendAnalysisEngine {
  /**
   * Analyzes an observation sequence and determines historical trend.
   */
  public static analyzeTrend(
    rawObservations: ObservationDataPoint[],
    config: TrendAnalysisConfig = DEFAULT_TREND_CONFIG
  ): TrendAnalysisResult {
    const dataQualityNotes: string[] = [];
    const limitations: string[] = [];

    // Filter out invalid/negative/non-finite observations
    const validObs = rawObservations
      .filter((obs) => {
        const val = obs.value;
        const isValid = Number.isFinite(val) && val >= 0 && !isNaN(val);
        if (!isValid) {
          dataQualityNotes.push(`Excluded observation '${obs.id}' with non-finite or negative value (${val}).`);
        }
        return isValid;
      })
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    const count = validObs.length;
    const sample = validObs[0];
    const pollutant = sample?.pollutant || "PM2.5";
    const unit = sample?.unit || "µg/m³";
    const geographicReference = sample?.geographicReference || "Unknown Location";

    if (count < config.minObservations) {
      limitations.push(
        `Insufficient observations: Found ${count} valid observation(s); minimum required is ${config.minObservations}.`
      );
      return {
        pollutant,
        unit,
        geographicReference,
        trend: "insufficient_data",
        observationCount: count,
        timeWindowHours: 0,
        earliestTimestamp: validObs[0]?.timestamp || null,
        latestTimestamp: validObs[count - 1]?.timestamp || null,
        meanValue: count > 0 ? validObs[0].value : null,
        medianValue: count > 0 ? validObs[0].value : null,
        minValue: count > 0 ? validObs[0].value : null,
        maxValue: count > 0 ? validObs[0].value : null,
        changeRatePerHour: null,
        relativeChangePercent: null,
        variance: null,
        volatilityIndex: null,
        dataQualityNotes,
        explanation: `Historical observation series contains only ${count} data point(s), which is insufficient for deterministic trend classification.`,
        limitations,
      };
    }

    const t0 = new Date(validObs[0].timestamp).getTime();
    const tN = new Date(validObs[count - 1].timestamp).getTime();
    const spanHours = Math.max((tN - t0) / (3600 * 1000), 0.1);

    if (spanHours < config.minSpanHours) {
      limitations.push(
        `Insufficient temporal span: Observations cover only ${spanHours.toFixed(1)} hour(s); minimum required is ${config.minSpanHours} hours.`
      );
      return {
        pollutant,
        unit,
        geographicReference,
        trend: "insufficient_data",
        observationCount: count,
        timeWindowHours: Math.round(spanHours * 10) / 10,
        earliestTimestamp: validObs[0].timestamp,
        latestTimestamp: validObs[count - 1].timestamp,
        meanValue: Math.round((validObs.reduce((acc, o) => acc + o.value, 0) / count) * 100) / 100,
        medianValue: null,
        minValue: Math.min(...validObs.map((o) => o.value)),
        maxValue: Math.max(...validObs.map((o) => o.value)),
        changeRatePerHour: null,
        relativeChangePercent: null,
        variance: null,
        volatilityIndex: null,
        dataQualityNotes,
        explanation: `Time span of ${spanHours.toFixed(1)}h is shorter than minimum required ${config.minSpanHours}h window.`,
        limitations,
      };
    }

    // Statistical moments
    const values = validObs.map((o) => o.value);
    const sum = values.reduce((a, b) => a + b, 0);
    const mean = sum / count;

    const sortedValues = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sortedValues.length / 2);
    const median = sortedValues.length % 2 !== 0 ? sortedValues[mid] : (sortedValues[mid - 1] + sortedValues[mid]) / 2;

    const min = sortedValues[0];
    const max = sortedValues[sortedValues.length - 1];

    const variance = values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / count;
    const stdDev = Math.sqrt(variance);
    const cv = mean > 0 ? stdDev / mean : 0; // Coefficient of Variation

    // Recency-weighted linear regression slope: value vs time (hours)
    // t_i in hours relative to start
    let sumW = 0;
    let sumWT = 0;
    let sumWY = 0;
    let sumWTY = 0;
    let sumWTT = 0;

    for (const obs of validObs) {
      const t = (new Date(obs.timestamp).getTime() - t0) / (3600 * 1000);
      const y = obs.value;
      // Exponential recency weight: lambda = 1.0 relative to span
      const weight = Math.exp(-(spanHours - t) / spanHours);

      sumW += weight;
      sumWT += weight * t;
      sumWY += weight * y;
      sumWTY += weight * t * y;
      sumWTT += weight * t * t;
    }

    const denom = sumW * sumWTT - sumWT * sumWT;
    const slope = denom !== 0 ? (sumW * sumWTY - sumWT * sumWY) / denom : 0;
    const totalTrendChange = slope * spanHours;
    const relativeChangePercent = mean > 0 ? (totalTrendChange / mean) * 100 : 0;

    // Directional consistency check (count consecutive rises vs falls)
    let signChanges = 0;
    let prevDiff = 0;
    for (let i = 1; i < count; i++) {
      const diff = values[i] - values[i - 1];
      if (Math.abs(diff) > 0.5) {
        if (prevDiff !== 0 && ((diff > 0 && prevDiff < 0) || (diff < 0 && prevDiff > 0))) {
          signChanges++;
        }
        prevDiff = diff;
      }
    }

    // Trend classification
    let trend: TrendClassification = "stable";
    let explanation = "";

    if (cv > config.volatilityCvThreshold && signChanges >= 2) {
      trend = "volatile";
      explanation = `Observed series exhibits elevated volatility (CV: ${(cv * 100).toFixed(1)}%, ${signChanges} directional reversals) with erratic fluctuation across the ${spanHours.toFixed(1)}h window.`;
    } else if (Math.abs(relativeChangePercent) <= config.stabilityThresholdPercent) {
      trend = "stable";
      explanation = `Net concentration change (${relativeChangePercent >= 0 ? "+" : ""}${relativeChangePercent.toFixed(1)}%) is within the application-defined ±${config.stabilityThresholdPercent}% stability band.`;
    } else if (relativeChangePercent > config.stabilityThresholdPercent) {
      trend = "increasing";
      explanation = `Observed rate of change indicates an increasing trend with upward trajectory (+${relativeChangePercent.toFixed(1)}% across ${spanHours.toFixed(1)}h, rate: +${slope.toFixed(2)} ${unit}/h).`;
    } else {
      trend = "decreasing";
      explanation = `Observed rate of change indicates a decreasing trend with downward trajectory (${relativeChangePercent.toFixed(1)}% across ${spanHours.toFixed(1)}h, rate: ${slope.toFixed(2)} ${unit}/h).`;
    }

    limitations.push(
      "Trend classification represents retrospective trajectory only and does not constitute a future forecast."
    );

    return {
      pollutant,
      unit,
      geographicReference,
      trend,
      observationCount: count,
      timeWindowHours: Math.round(spanHours * 10) / 10,
      earliestTimestamp: validObs[0].timestamp,
      latestTimestamp: validObs[count - 1].timestamp,
      meanValue: Math.round(mean * 100) / 100,
      medianValue: Math.round(median * 100) / 100,
      minValue: Math.round(min * 10) / 10,
      maxValue: Math.round(max * 10) / 10,
      changeRatePerHour: Math.round(slope * 1000) / 1000,
      relativeChangePercent: Math.round(relativeChangePercent * 10) / 10,
      variance: Math.round(variance * 100) / 100,
      volatilityIndex: Math.round(cv * 1000) / 1000,
      dataQualityNotes,
      explanation,
      limitations,
    };
  }

  /**
   * Evaluates projected outcomes across alternative damping settings.
   * Damping factors are application-defined heuristic parameters designed to attenuate
   * linear extrapolation errors over multi-hour horizons. They are NOT calibrated physical laws.
   */
  public static evaluateDampingSensitivity(
    baselineValue: number,
    changeRatePerHour: number,
    horizonHours: number,
    customFactors: number[] = [1.0, 0.85, 0.70, 0.50, 0.30]
  ): DampingSensitivityOption[] {
    return customFactors.map((factor) => {
      const delta = changeRatePerHour * horizonHours * factor;
      const projected = Math.max(0, Math.round((baselineValue + delta) * 10) / 10);
      const label =
        factor === 1.0
          ? "100% (Unattenuated Linear Extrapolation)"
          : `${Math.round(factor * 100)}% Heuristic Damping`;

      return {
        dampingFactor: factor,
        dampingLabel: label,
        projectedDelta: Math.round(delta * 10) / 10,
        projectedValue: projected,
        isHeuristicParameter: true,
      };
    });
  }
}
