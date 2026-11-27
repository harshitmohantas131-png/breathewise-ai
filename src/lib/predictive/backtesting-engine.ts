import {
  ObservationDataPoint,
  PredictionHorizon,
  HistoricalBacktestReport,
  BacktestEvaluationWindow,
  BacktestMetrics,
  ValidationStatus,
} from "@/types/predictive";
import { PredictiveIntelligenceEngine, HORIZON_RULES } from "./predictive-intelligence-engine";

export interface BacktestOptions {
  stepHours?: number; // Cadence between successive evaluation windows (default: 1 hour)
  targetToleranceMinutes?: number; // Tolerance for matching target timestamp with actual observation
  minPairedSamplesForMetrics?: number; // Minimum paired evaluations required to report MAE/RMSE (default: 3)
}

/**
 * HistoricalBacktestingEngine (Level 10.0.2 Audited)
 *
 * Implements a scientifically rigorous, reproducible retrospective forecast backtesting framework.
 *
 * SCIENTIFIC INTEGRITY INVARIANTS:
 * 1. ZERO FUTURE-DATA LEAKAGE: When generating a forecast at evaluation timestamp T_eval,
 *    the engine ONLY supplies observations with timestamp <= T_eval.
 * 2. ROLLING-ORIGIN EVALUATION: Walk-forward evaluation stepping strictly forward in time.
 * 3. COHORT HOMOGENEITY: Rejects mixed pollutants, mixed stations, mixed units, or mixed averaging periods.
 * 4. SAMPLING CADENCE TOLERANCE: Configurable matching tolerance documented for actual telemetry cadence.
 * 5. MULTI-TIER VALIDATION STATUS:
 *    - insufficient_validation_data: N < 3 (MAE/RMSE strictly withheld)
 *    - exploratory_metrics: 3 <= N < 12 (preliminary error metrics, uncertified accuracy)
 *    - validation_data_available: 12 <= N < 24 (operational window validation)
 *    - performance_evaluated: N >= 24 (comprehensive diurnal evaluation)
 * 6. EXPLICIT SAMPLE ACCOUNTING: Discloses total windows, eligible forecasts, paired evaluations,
 *    missing target observations, and excluded samples.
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

    const stepHours = Math.max(1, options.stepHours || 1);
    const minPaired = options.minPairedSamplesForMetrics ?? 3;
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
    const averagingPeriod = sample?.averagingPeriod || "1h";
    const monitoringStation = geographicReference || locationId;

    // Detect sampling cadence (median gap between consecutive readings)
    let detectedCadenceMinutes = 60;
    if (validObs.length >= 2) {
      const gaps: number[] = [];
      for (let i = 1; i < Math.min(validObs.length, 10); i++) {
        const gapMs = new Date(validObs[i].timestamp).getTime() - new Date(validObs[i - 1].timestamp).getTime();
        gaps.push(Math.round(gapMs / (60 * 1000)));
      }
      gaps.sort((a, b) => a - b);
      detectedCadenceMinutes = gaps[Math.floor(gaps.length / 2)] || 60;
    }

    // Configurable matching tolerance with documented justification
    const targetToleranceMinutes = options.targetToleranceMinutes ?? Math.min(45, Math.max(15, Math.round(detectedCadenceMinutes * 0.75)));
    const targetToleranceMs = targetToleranceMinutes * 60 * 1000;
    const cadenceToleranceJustification = `Matching tolerance of ±${targetToleranceMinutes} minutes accommodates minor clock drift and sensor reporting jitter (~${detectedCadenceMinutes}-minute sampling cadence) while strictly avoiding overlapping adjacent sampling intervals.`;

    // Empty or insufficient baseline helper
    const buildReport = (
      metrics: BacktestMetrics,
      windows: BacktestEvaluationWindow[],
      counts: {
        totalWindows: number;
        eligible: number;
        paired: number;
        missing: number;
        excluded: number;
      },
      valWindow: { startTimestamp: string | null; endTimestamp: string | null; durationHours: number }
    ): HistoricalBacktestReport => ({
      locationId,
      geographicReference,
      pollutant,
      horizon,
      averagingPeriod,
      monitoringStation,
      validationType: "retrospective_backtesting",
      validationStatus: metrics.validationStatus,
      validationStatusDescription: metrics.validationStatusDescription,
      observationSource,
      measurementMethodology,
      totalWindowsEvaluated: counts.totalWindows,
      eligibleForecastCount: counts.eligible,
      pairedSampleCount: counts.paired,
      missingTargetCount: counts.missing,
      excludedSamplesCount: counts.excluded,
      validationWindow: valWindow,
      cadenceToleranceMinutes: targetToleranceMinutes,
      cadenceToleranceJustification,
      metrics,
      windows,
      provenanceDisclaimer:
        "Retrospective backtesting report. Results evaluate historical forecast simulations against recorded observations without future-data leakage. Past accuracy on historical datasets does not guarantee future forecasting performance.",
      executedAt,
    });

    // Guard: Cohort consistency checks
    if (validObs.length > 0) {
      const pollutants = new Set(validObs.map((o) => o.pollutant.toLowerCase().trim()));
      if (pollutants.size > 1) {
        const status: ValidationStatus = "insufficient_validation_data";
        return buildReport(
          {
            pairedSampleCount: 0,
            meanAbsoluteError: null,
            rootMeanSquareError: null,
            meanBiasError: null,
            validationStatus: status,
            validationStatusDescription: "Validation aborted: Pollutant mismatch in backtesting cohort. Dataset mixes multiple pollutants.",
            hasSufficientValidationData: false,
            isPerformanceEvaluated: false,
            insufficientDataReason: "Pollutant mismatch in backtesting cohort: Dataset mixes multiple pollutants.",
          },
          [],
          { totalWindows: 0, eligible: 0, paired: 0, missing: 0, excluded: validObs.length },
          { startTimestamp: null, endTimestamp: null, durationHours: 0 }
        );
      }

      const stations = new Set(validObs.map((o) => o.geographicReference.toLowerCase().trim()));
      if (stations.size > 1) {
        const status: ValidationStatus = "insufficient_validation_data";
        return buildReport(
          {
            pairedSampleCount: 0,
            meanAbsoluteError: null,
            rootMeanSquareError: null,
            meanBiasError: null,
            validationStatus: status,
            validationStatusDescription: "Validation aborted: Station mismatch in backtesting cohort. Dataset mixes disparate geographic monitoring stations.",
            hasSufficientValidationData: false,
            isPerformanceEvaluated: false,
            insufficientDataReason: "Station mismatch in backtesting cohort: Dataset mixes disparate geographic locations.",
          },
          [],
          { totalWindows: 0, eligible: 0, paired: 0, missing: 0, excluded: validObs.length },
          { startTimestamp: null, endTimestamp: null, durationHours: 0 }
        );
      }

      const units = new Set(validObs.map((o) => o.unit.toLowerCase().trim()));
      if (units.size > 1) {
        const status: ValidationStatus = "insufficient_validation_data";
        return buildReport(
          {
            pairedSampleCount: 0,
            meanAbsoluteError: null,
            rootMeanSquareError: null,
            meanBiasError: null,
            validationStatus: status,
            validationStatusDescription: "Validation aborted: Unit mismatch in backtesting cohort. Dataset mixes multiple measurement units.",
            hasSufficientValidationData: false,
            isPerformanceEvaluated: false,
            insufficientDataReason: "Unit mismatch in backtesting cohort: Dataset mixes multiple measurement units.",
          },
          [],
          { totalWindows: 0, eligible: 0, paired: 0, missing: 0, excluded: validObs.length },
          { startTimestamp: null, endTimestamp: null, durationHours: 0 }
        );
      }

      const periods = new Set(validObs.map((o) => (o.averagingPeriod || "1h").toLowerCase().trim()));
      if (periods.size > 1) {
        const status: ValidationStatus = "insufficient_validation_data";
        return buildReport(
          {
            pairedSampleCount: 0,
            meanAbsoluteError: null,
            rootMeanSquareError: null,
            meanBiasError: null,
            validationStatus: status,
            validationStatusDescription: "Validation aborted: Averaging period mismatch in backtesting cohort. Observations must share a consistent averaging interval.",
            hasSufficientValidationData: false,
            isPerformanceEvaluated: false,
            insufficientDataReason: "Averaging period mismatch: Observations must share a consistent averaging interval.",
          },
          [],
          { totalWindows: 0, eligible: 0, paired: 0, missing: 0, excluded: validObs.length },
          { startTimestamp: null, endTimestamp: null, durationHours: 0 }
        );
      }
    }

    if (validObs.length < rules.minObservations) {
      const status: ValidationStatus = "insufficient_validation_data";
      return buildReport(
        {
          pairedSampleCount: 0,
          meanAbsoluteError: null,
          rootMeanSquareError: null,
          meanBiasError: null,
          validationStatus: status,
          validationStatusDescription: `Insufficient observations: Dataset contains ${validObs.length} observation(s); minimum required for ${horizon} horizon is ${rules.minObservations}.`,
          hasSufficientValidationData: false,
          isPerformanceEvaluated: false,
          insufficientDataReason: `Dataset contains only ${validObs.length} observation(s); minimum required for ${horizon} horizon is ${rules.minObservations}.`,
        },
        [],
        { totalWindows: 0, eligible: 0, paired: 0, missing: 0, excluded: validObs.length },
        { startTimestamp: null, endTimestamp: null, durationHours: 0 }
      );
    }

    const firstTimeMs = new Date(validObs[0].timestamp).getTime();
    const lastTimeMs = new Date(validObs[validObs.length - 1].timestamp).getTime();
    const totalDurationHours = Math.round(((lastTimeMs - firstTimeMs) / (3600 * 1000)) * 10) / 10;

    const valWindow = {
      startTimestamp: validObs[0].timestamp,
      endTimestamp: validObs[validObs.length - 1].timestamp,
      durationHours: totalDurationHours,
    };

    const windows: BacktestEvaluationWindow[] = [];
    let eligibleForecastCount = 0;
    let pairedSampleCount = 0;
    let missingTargetCount = 0;
    let excludedSamplesCount = 0;

    const pairedErrors: { predicted: number; actual: number; error: number }[] = [];

    // Rolling-Origin Walk-Forward Loop:
    // Start evaluation at earliest possible time where minimum span exists
    let currentEvalMs = firstTimeMs + rules.minSpanHours * 3600 * 1000;
    let windowIndex = 1;
    const evaluatedTimestamps = new Set<number>();

    while (currentEvalMs <= lastTimeMs) {
      // Prevent duplicate evaluation windows
      if (evaluatedTimestamps.has(currentEvalMs)) {
        currentEvalMs += stepHours * 3600 * 1000;
        continue;
      }
      evaluatedTimestamps.add(currentEvalMs);

      const evalTimestamp = new Date(currentEvalMs).toISOString();
      const targetTimeMs = currentEvalMs + horizonHours * 3600 * 1000;
      const targetTimestamp = new Date(targetTimeMs).toISOString();

      // ZERO FUTURE-DATA LEAKAGE: Filter strictly to observations <= evalTimestamp
      const windowObs = validObs.filter(
        (o) => new Date(o.timestamp).getTime() <= currentEvalMs
      );

      // Attempt forecast generation with historical window observations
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

    // Determine Validation Status based on sample depth
    let validationStatus: ValidationStatus;
    let statusDescription: string;
    let metrics: BacktestMetrics;

    if (pairedSampleCount < minPaired) {
      validationStatus = "insufficient_validation_data";
      statusDescription = `Insufficient paired validation observations (found ${pairedSampleCount}, minimum required is ${minPaired}). Arithmetic error metrics (MAE/RMSE) are withheld to prevent misleading precision.`;
      metrics = {
        pairedSampleCount,
        meanAbsoluteError: null,
        rootMeanSquareError: null,
        meanBiasError: null,
        validationStatus,
        validationStatusDescription: statusDescription,
        hasSufficientValidationData: false,
        isPerformanceEvaluated: false,
        insufficientDataReason: statusDescription,
      };
    } else {
      const sumAbsErr = pairedErrors.reduce((acc, p) => acc + p.error, 0);
      const mae = Math.round((sumAbsErr / pairedSampleCount) * 100) / 100;

      const sumSqErr = pairedErrors.reduce((acc, p) => acc + Math.pow(p.predicted - p.actual, 2), 0);
      const rmse = Math.round(Math.sqrt(sumSqErr / pairedSampleCount) * 100) / 100;

      const sumBias = pairedErrors.reduce((acc, p) => acc + (p.predicted - p.actual), 0);
      const mbe = Math.round((sumBias / pairedSampleCount) * 100) / 100;

      if (pairedSampleCount < 12) {
        validationStatus = "exploratory_metrics";
        statusDescription = `Exploratory validation metrics (${pairedSampleCount} paired evaluations). Sample count permits preliminary arithmetic error calculation, but is insufficient to establish operational forecast reliability or generalizable skill.`;
      } else if (pairedSampleCount < 24) {
        validationStatus = "validation_data_available";
        statusDescription = `Validation data available (${pairedSampleCount} paired evaluations across rolling-origin windows). Demonstrates empirical error characteristics over multiple operational cycles.`;
      } else {
        validationStatus = "performance_evaluated";
        statusDescription = `Performance evaluated (${pairedSampleCount} paired evaluations spanning at least 24 rolling-origin cycles). Statistical sample depth provides robust retrospective assessment of MAE and RMSE.`;
      }

      metrics = {
        pairedSampleCount,
        meanAbsoluteError: mae,
        rootMeanSquareError: rmse,
        meanBiasError: mbe,
        validationStatus,
        validationStatusDescription: statusDescription,
        hasSufficientValidationData: true,
        isPerformanceEvaluated: pairedSampleCount >= 24,
        insufficientDataReason: null,
      };
    }

    return buildReport(
      metrics,
      windows,
      {
        totalWindows: windows.length,
        eligible: eligibleForecastCount,
        paired: pairedSampleCount,
        missing: missingTargetCount,
        excluded: excludedSamplesCount,
      },
      valWindow
    );
  }
}
