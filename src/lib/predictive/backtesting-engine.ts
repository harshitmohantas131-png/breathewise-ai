import {
  ObservationDataPoint,
  PredictionHorizon,
  HistoricalBacktestReport,
  BacktestEvaluationWindow,
  BacktestMetrics,
} from "@/types/predictive";
import { PredictiveIntelligenceEngine, HORIZON_RULES } from "./predictive-intelligence-engine";

export interface BacktestOptions {
  stepHours?: number; // Cadence between successive evaluation windows (default: 1 hour)
  targetToleranceMinutes?: number; // Tolerance for matching target timestamp with actual observation (default: 45 min)
  minPairedSamplesForMetrics?: number; // Minimum paired evaluations required to report MAE/RMSE (default: 3)
}

/**
 * HistoricalBacktestingEngine (Level 10.0.1 Audited)
 *
 * Implements a scientifically rigorous, reproducible retrospective forecast backtesting framework.
 *
 * SCIENTIFIC INTEGRITY INVARIANTS:
 * 1. ZERO FUTURE-DATA LEAKAGE: When generating a forecast at evaluation timestamp T_eval,
 *    the engine ONLY supplies observations with timestamp <= T_eval.
 * 2. EXPLICIT SAMPLE ACCOUNTING: Discloses total windows, eligible forecasts, paired evaluations,
 *    missing target observations, and excluded samples.
 * 3. NO FABRICATED VALIDATION METRICS: MAE and RMSE are computed ONLY when sufficient paired
 *    observations exist (>= 3). Otherwise, flags insufficient validation data.
 * 4. CLEAR DISTINCTION: Retrospective backtesting is explicitly labeled as historical validation,
 *    strictly separated from live real-time forecasting.
 */
export class HistoricalBacktestingEngine {
  public static runBacktest(params: {
    locationId: string;
    geographicReference: string;
    pollutant: string;
    horizon: PredictionHorizon;
    observations: ObservationDataPoint[];
    options?: BacktestOptions;
  }): HistoricalBacktestReport {
    const {
      locationId,
      geographicReference,
      pollutant,
      horizon,
      observations: rawObs,
      options = {},
    } = params;

    const stepHours = options.stepHours || 1;
    const targetToleranceMs = (options.targetToleranceMinutes || 45) * 60 * 1000;
    const minPaired = options.minPairedSamplesForMetrics || 3;
    const horizonHours = horizon === "6h" ? 6 : horizon === "12h" ? 12 : 24;
    const rules = HORIZON_RULES[horizon];

    const executedAt = new Date().toISOString();

    // 1. Sort observations chronologically and filter valid finite values
    const validObs = rawObs
      .filter((o) => Number.isFinite(o.value) && o.value >= 0 && !isNaN(o.value))
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    const sample = validObs[0];
    const observationSource = sample?.scale || "CPCB/DPCC Ambient Monitoring Feed";
    const measurementMethodology = sample?.methodology || "regulatory_reference_station";

    const windows: BacktestEvaluationWindow[] = [];
    let eligibleForecastCount = 0;
    let pairedSampleCount = 0;
    let missingTargetCount = 0;
    let excludedSamplesCount = 0;

    const pairedErrors: { predicted: number; actual: number; error: number }[] = [];

    if (validObs.length < rules.minObservations) {
      return {
        locationId,
        geographicReference,
        pollutant,
        horizon,
        validationType: "retrospective_backtesting",
        observationSource,
        measurementMethodology,
        totalWindowsEvaluated: 0,
        eligibleForecastCount: 0,
        pairedSampleCount: 0,
        missingTargetCount: 0,
        excludedSamplesCount: validObs.length,
        metrics: {
          pairedSampleCount: 0,
          meanAbsoluteError: null,
          rootMeanSquareError: null,
          meanBiasError: null,
          hasSufficientValidationData: false,
          insufficientDataReason: `Dataset contains only ${validObs.length} observation(s); minimum required for ${horizon} horizon is ${rules.minObservations}.`,
        },
        windows: [],
        provenanceDisclaimer:
          "Retrospective backtesting report. Results describe past model performance on historical observations and do not guarantee future accuracy.",
        executedAt,
      };
    }

    const firstTimeMs = new Date(validObs[0].timestamp).getTime();
    const lastTimeMs = new Date(validObs[validObs.length - 1].timestamp).getTime();

    // Start evaluation at earliest possible time where minimum span exists
    let currentEvalMs = firstTimeMs + rules.minSpanHours * 3600 * 1000;
    let windowIndex = 1;

    while (currentEvalMs <= lastTimeMs) {
      const evalTimestamp = new Date(currentEvalMs).toISOString();
      const targetTimeMs = currentEvalMs + horizonHours * 3600 * 1000;
      const targetTimestamp = new Date(targetTimeMs).toISOString();

      // ZERO FUTURE-DATA LEAKAGE: Filter strictly to observations <= evalTimestamp
      const windowObs = validObs.filter(
        (o) => new Date(o.timestamp).getTime() <= currentEvalMs
      );

      // Attempt forecast generation
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId,
        geographicReference,
        horizon,
        observations: windowObs,
        weatherData: null,
        createdBy: "backtest-runner",
        generationTime: new Date(currentEvalMs),
      });

      if (!forecast.isEligible || forecast.predictedValue == null) {
        excludedSamplesCount++;
        windows.push({
          windowIndex,
          evaluationTimestamp: evalTimestamp,
          targetTimestamp,
          horizon,
          predictedValue: null,
          actualValue: null,
          absoluteError: null,
          isEligible: false,
          hasActualObservation: false,
          exclusionReason: forecast.limitations[0] || "Ineligible input window",
        });
      } else {
        eligibleForecastCount++;
        const predVal = forecast.predictedValue;

        // Find actual target observation within tolerance
        let closestObs: ObservationDataPoint | null = null;
        let smallestDiff = Infinity;

        for (const o of validObs) {
          const obsTimeMs = new Date(o.timestamp).getTime();
          const diff = Math.abs(obsTimeMs - targetTimeMs);
          if (diff <= targetToleranceMs && diff < smallestDiff) {
            smallestDiff = diff;
            closestObs = o;
          }
        }

        if (closestObs != null) {
          pairedSampleCount++;
          const actualVal = closestObs.value;
          const absErr = Math.round(Math.abs(predVal - actualVal) * 100) / 100;
          pairedErrors.push({
            predicted: predVal,
            actual: actualVal,
            error: absErr,
          });

          windows.push({
            windowIndex,
            evaluationTimestamp: evalTimestamp,
            targetTimestamp,
            horizon,
            predictedValue: predVal,
            actualValue: actualVal,
            absoluteError: absErr,
            isEligible: true,
            hasActualObservation: true,
            exclusionReason: null,
          });
        } else {
          missingTargetCount++;
          windows.push({
            windowIndex,
            evaluationTimestamp: evalTimestamp,
            targetTimestamp,
            horizon,
            predictedValue: predVal,
            actualValue: null,
            absoluteError: null,
            isEligible: true,
            hasActualObservation: false,
            exclusionReason: "Actual historical observation missing at target horizon timestamp",
          });
        }
      }

      windowIndex++;
      currentEvalMs += stepHours * 3600 * 1000;
    }

    // Compute MAE, RMSE, MBE
    let metrics: BacktestMetrics;

    if (pairedSampleCount >= minPaired) {
      const sumAbsErr = pairedErrors.reduce((acc, p) => acc + p.error, 0);
      const mae = Math.round((sumAbsErr / pairedSampleCount) * 100) / 100;

      const sumSqErr = pairedErrors.reduce((acc, p) => acc + Math.pow(p.predicted - p.actual, 2), 0);
      const rmse = Math.round(Math.sqrt(sumSqErr / pairedSampleCount) * 100) / 100;

      const sumBias = pairedErrors.reduce((acc, p) => acc + (p.predicted - p.actual), 0);
      const mbe = Math.round((sumBias / pairedSampleCount) * 100) / 100;

      metrics = {
        pairedSampleCount,
        meanAbsoluteError: mae,
        rootMeanSquareError: rmse,
        meanBiasError: mbe,
        hasSufficientValidationData: true,
        insufficientDataReason: null,
      };
    } else {
      metrics = {
        pairedSampleCount,
        meanAbsoluteError: null,
        rootMeanSquareError: null,
        meanBiasError: null,
        hasSufficientValidationData: false,
        insufficientDataReason: `Insufficient paired validation observations (found ${pairedSampleCount}, minimum required is ${minPaired}). Statistical validation metrics withheld to avoid misleading precision.`,
      };
    }

    return {
      locationId,
      geographicReference,
      pollutant,
      horizon,
      validationType: "retrospective_backtesting",
      observationSource,
      measurementMethodology,
      totalWindowsEvaluated: windows.length,
      eligibleForecastCount,
      pairedSampleCount,
      missingTargetCount,
      excludedSamplesCount,
      metrics,
      windows,
      provenanceDisclaimer:
        "Retrospective backtesting report. Results evaluate historical forecast simulations against recorded observations without future-data leakage. Past accuracy on historical datasets does not guarantee future forecasting performance.",
      executedAt,
    };
  }
}
