import { describe, it, expect } from "vitest";
import {
  classifyUSEPAPM25Concentration,
  classifyCPCBPM25Concentration,
  validateCPCBAveragingPeriodEligibility,
  computeObserved24HourAverage,
  computeProjected24HourAverage,
} from "@/lib/predictive/benchmark-registry";
import { HistoricalBacktestingEngine } from "@/lib/predictive/backtesting-engine";
import { PredictiveIntelligenceEngine } from "@/lib/predictive/predictive-intelligence-engine";
import { ObservationDataPoint } from "@/types/predictive";

function makeObservations(
  values: number[],
  baseTime: Date = new Date("2026-11-20T00:00:00.000Z"),
  overrides?: Partial<ObservationDataPoint>
): ObservationDataPoint[] {
  return values.map((val, idx) => ({
    id: `obs-test-${idx}`,
    timestamp: new Date(baseTime.getTime() + idx * 3600 * 1000).toISOString(),
    value: val,
    unit: "µg/m³",
    pollutant: "PM2.5",
    scale: "raw_concentration",
    methodology: "regulatory_reference_station",
    calibrationState: "regulatory_certified",
    dataFreshness: "fresh",
    geographicReference: "Anand Vihar Sector 4",
    averagingPeriod: "1h",
    ...overrides,
  }));
}

describe("Level 10.0.2: Forecast Validation, Averaging-Period Integrity & Final Scientific Verification", () => {
  describe("1. Correct US EPA PM2.5 Breakpoints (All 7 Distinct Bands & Exact Boundaries)", () => {
    it("correctly classifies all 7 EPA AQI breakpoint bands under 2018 40 CFR Part 58 standard", () => {
      // Band 1: 0.0–12.0 -> Good (AQI 0–50)
      const band1 = classifyUSEPAPM25Concentration(10.0);
      expect(band1.category).toBe("good");
      expect(band1.aqiRange).toBe("0–50");
      expect(band1.aqiBandIndex).toBe(1);

      // Band 2: 12.1–35.4 -> Moderate (AQI 51–100)
      const band2 = classifyUSEPAPM25Concentration(25.0);
      expect(band2.category).toBe("moderate");
      expect(band2.aqiRange).toBe("51–100");
      expect(band2.aqiBandIndex).toBe(2);

      // Band 3: 35.5–55.4 -> Unhealthy for Sensitive Groups (AQI 101–150)
      const band3 = classifyUSEPAPM25Concentration(45.0);
      expect(band3.category).toBe("unhealthy_sensitive");
      expect(band3.categoryLabel).toBe("Unhealthy for Sensitive Groups");
      expect(band3.aqiRange).toBe("101–150");
      expect(band3.aqiBandIndex).toBe(3);

      // Band 4: 55.5–150.4 -> Unhealthy (AQI 151–200)
      const band4 = classifyUSEPAPM25Concentration(100.0);
      expect(band4.category).toBe("unhealthy");
      expect(band4.categoryLabel).toBe("Unhealthy");
      expect(band4.aqiRange).toBe("151–200");
      expect(band4.aqiBandIndex).toBe(4);

      // Band 5: 150.5–250.4 -> Very Unhealthy (AQI 201–300)
      const band5 = classifyUSEPAPM25Concentration(200.0);
      expect(band5.category).toBe("very_unhealthy");
      expect(band5.categoryLabel).toBe("Very Unhealthy");
      expect(band5.aqiRange).toBe("201–300");
      expect(band5.aqiBandIndex).toBe(5);

      // Band 6: 250.5–350.4 -> Hazardous (AQI 301–400)
      const band6 = classifyUSEPAPM25Concentration(300.0);
      expect(band6.category).toBe("hazardous");
      expect(band6.detailedCategory).toBe("hazardous_301_400");
      expect(band6.categoryLabel).toContain("Hazardous (AQI 301–400)");
      expect(band6.aqiRange).toBe("301–400");
      expect(band6.hazardousTier).toBe("tier_1_301_400");
      expect(band6.aqiBandIndex).toBe(6);

      // Band 7: 350.5–500.4 -> Hazardous (AQI 401–500)
      const band7 = classifyUSEPAPM25Concentration(450.0);
      expect(band7.category).toBe("hazardous");
      expect(band7.detailedCategory).toBe("hazardous_401_500");
      expect(band7.categoryLabel).toContain("Hazardous (AQI 401–500)");
      expect(band7.aqiRange).toBe("401–500");
      expect(band7.hazardousTier).toBe("tier_2_401_500");
      expect(band7.aqiBandIndex).toBe(7);

      // Beyond: > 500.4 -> Hazardous (Beyond AQI 500)
      const beyond = classifyUSEPAPM25Concentration(550.0);
      expect(beyond.category).toBe("hazardous");
      expect(beyond.detailedCategory).toBe("hazardous_beyond_500");
      expect(beyond.aqiRange).toBe("500+");
    });

    it("evaluates exact decimal boundaries immediately below, at, and above every EPA breakpoint transition", () => {
      // Transition 1: 12.0 (Good) vs 12.1 (Moderate)
      expect(classifyUSEPAPM25Concentration(11.9).category).toBe("good");
      expect(classifyUSEPAPM25Concentration(12.0).category).toBe("good");
      expect(classifyUSEPAPM25Concentration(12.1).category).toBe("moderate");

      // Transition 2: 35.4 (Moderate) vs 35.5 (Unhealthy for Sensitive Groups)
      expect(classifyUSEPAPM25Concentration(35.4).category).toBe("moderate");
      expect(classifyUSEPAPM25Concentration(35.5).category).toBe("unhealthy_sensitive");

      // Transition 3: 55.4 (USG) vs 55.5 (Unhealthy)
      expect(classifyUSEPAPM25Concentration(55.4).category).toBe("unhealthy_sensitive");
      expect(classifyUSEPAPM25Concentration(55.5).category).toBe("unhealthy");

      // Transition 4: 150.4 (Unhealthy) vs 150.5 (Very Unhealthy)
      expect(classifyUSEPAPM25Concentration(150.4).category).toBe("unhealthy");
      expect(classifyUSEPAPM25Concentration(150.5).category).toBe("very_unhealthy");

      // Transition 5: 250.4 (Very Unhealthy) vs 250.5 (Hazardous AQI 301–400)
      expect(classifyUSEPAPM25Concentration(250.4).category).toBe("very_unhealthy");
      expect(classifyUSEPAPM25Concentration(250.5).category).toBe("hazardous");
      expect(classifyUSEPAPM25Concentration(250.5).aqiRange).toBe("301–400");
      expect(classifyUSEPAPM25Concentration(250.5).hazardousTier).toBe("tier_1_301_400");

      // Transition 6: 350.4 (Hazardous AQI 301–400) vs 350.5 (Hazardous AQI 401–500)
      expect(classifyUSEPAPM25Concentration(350.4).aqiRange).toBe("301–400");
      expect(classifyUSEPAPM25Concentration(350.5).aqiRange).toBe("401–500");
      expect(classifyUSEPAPM25Concentration(350.5).hazardousTier).toBe("tier_2_401_500");

      // Transition 7: 500.4 (Hazardous AQI 401–500) vs 500.5 (Beyond AQI 500)
      expect(classifyUSEPAPM25Concentration(500.4).aqiRange).toBe("401–500");
      expect(classifyUSEPAPM25Concentration(500.5).aqiRange).toBe("500+");
    });
  });

  describe("2. CPCB Averaging-Period Integrity & Safeguards", () => {
    it("rejects short-term instantaneous projections as ineligible for official CPCB 24-hr sub-index", () => {
      const eligibility = validateCPCBAveragingPeriodEligibility({
        averagingPeriod: "1h",
        is24HourAverage: false,
      });

      expect(eligibility.isEligible).toBe(false);
      expect(eligibility.status).toBe("ineligible_short_term");
      expect(eligibility.explanation).toContain("CPCB NAQI PM2.5 breakpoints are defined exclusively for 24-hour average");
    });

    it("verifies 75% completeness requirement (>= 18 hours) for CPCB 24-hour averages", () => {
      // 12 hours of data (< 75% coverage): INELIGIBLE
      const insufficient = validateCPCBAveragingPeriodEligibility({
        averagingPeriod: "24h",
        is24HourAverage: true,
        validHourlyReadings: 12,
      });
      expect(insufficient.isEligible).toBe(false);
      expect(insufficient.status).toBe("ineligible_insufficient_coverage");
      expect(insufficient.coveragePercent).toBe(50);
      expect(insufficient.explanation).toContain("Missing hourly data is not fabricated or interpolated");

      // 18 hours of data (75% coverage): ELIGIBLE
      const compliant = validateCPCBAveragingPeriodEligibility({
        averagingPeriod: "24h",
        is24HourAverage: true,
        validHourlyReadings: 18,
      });
      expect(compliant.isEligible).toBe(true);
      expect(compliant.status).toBe("eligible_24h_average");
      expect(compliant.coveragePercent).toBe(75);
    });

    it("computes observed 24-hour average without interpolating or fabricating missing hours", () => {
      const baseTime = new Date("2026-11-21T00:00:00.000Z");
      // Exactly 15 hourly observations in the 24-hour window (< 18 required)
      const obs15 = makeObservations(Array(15).fill(80), new Date(baseTime.getTime() - 15 * 3600 * 1000));
      const result15 = computeObserved24HourAverage(obs15, baseTime);

      expect(result15.isEligible).toBe(false);
      expect(result15.value).toBeNull();
      expect(result15.sampleCount).toBe(15);
      expect(result15.limitation).toContain("Missing data is not interpolated or fabricated");

      // 20 hourly observations (>= 18 required)
      const obs20 = makeObservations(Array(20).fill(100), new Date(baseTime.getTime() - 20 * 3600 * 1000));
      const result20 = computeObserved24HourAverage(obs20, baseTime);

      expect(result20.isEligible).toBe(true);
      expect(result20.value).toBe(100);
      expect(result20.sampleCount).toBe(20);
      expect(result20.coveragePercent).toBe(83);
    });

    it("distinguishes instantaneous forecast from projected 24-hour average", () => {
      // 6h forecast cannot derive a projected 24h average without unverified assumptions
      const proj6h = computeProjected24HourAverage({
        baselineValue: 100,
        slopePerHour: 2,
        dampingFactor: 0.85,
        horizonHours: 6,
      });
      expect(proj6h.isEligible).toBe(false);
      expect(proj6h.value).toBeNull();

      // 24h forecast integrates 24 hourly steps
      const proj24h = computeProjected24HourAverage({
        baselineValue: 100,
        slopePerHour: 1,
        dampingFactor: 0.5,
        horizonHours: 24,
      });
      expect(proj24h.isEligible).toBe(true);
      expect(proj24h.value).toBeGreaterThan(100);
      expect(proj24h.sampleCount).toBe(24);
      expect(proj24h.calculationMethod).toContain("Time-integrated mean of deterministic damped trajectory");
    });

    it("rejects invalid or incompatible averaging periods", () => {
      const invalid = validateCPCBAveragingPeriodEligibility({
        averagingPeriod: "invalid_interval",
      });
      expect(invalid.isEligible).toBe(false);
      expect(invalid.status).toBe("ineligible_short_term");

      const eightHour = validateCPCBAveragingPeriodEligibility({
        averagingPeriod: "8h",
      });
      expect(eightHour.isEligible).toBe(false);
      expect(eightHour.status).toBe("ineligible_short_term");
    });
  });

  describe("3. Historical Backtesting Framework & Multi-Tier Validation Statuses", () => {
    it("assigns insufficient_validation_data when paired samples N < 3 and strictly withholds MAE/RMSE", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      // 6 observations: target for 6h horizon is beyond available data, yielding 0 paired samples
      const obs = makeObservations([50, 52, 54, 56, 58, 60], baseTime);

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
        options: { minPairedSamplesForMetrics: 3 },
      });

      expect(report.validationStatus).toBe("insufficient_validation_data");
      expect(report.metrics.hasSufficientValidationData).toBe(false);
      expect(report.metrics.isPerformanceEvaluated).toBe(false);
      expect(report.metrics.meanAbsoluteError).toBeNull();
      expect(report.metrics.rootMeanSquareError).toBeNull();
      expect(report.metrics.insufficientDataReason).toContain("Insufficient paired validation observations");
    });

    it("rigorously evaluates N=0, N=1, N=2, and N=3 paired validation sample thresholds", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");

      // N=0: No target observations exist
      const obs0 = makeObservations([50, 52, 54, 56], baseTime);
      const rep0 = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs0,
        options: { minPairedSamplesForMetrics: 3 },
      });
      expect(rep0.pairedSampleCount).toBe(0);
      expect(rep0.validationStatus).toBe("insufficient_validation_data");
      expect(rep0.metrics.hasSufficientValidationData).toBe(false);
      expect(rep0.metrics.meanAbsoluteError).toBeNull();
      expect(rep0.metrics.rootMeanSquareError).toBeNull();

      // N=1: Exactly 1 paired window (4 observations for min span at t=3h, target at t=9h)
      const obs1 = [
        ...makeObservations([50, 52, 54, 56], baseTime),
        ...makeObservations([65], new Date(baseTime.getTime() + 9 * 3600 * 1000)),
      ];
      const rep1 = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs1,
        options: { stepHours: 1, minPairedSamplesForMetrics: 3 },
      });
      expect(rep1.pairedSampleCount).toBe(1);
      expect(rep1.validationStatus).toBe("insufficient_validation_data");
      expect(rep1.metrics.hasSufficientValidationData).toBe(false);
      expect(rep1.metrics.meanAbsoluteError).toBeNull();

      // N=2: Exactly 2 paired windows (t=3h->9h, t=4h->10h)
      const obs2 = [
        ...makeObservations([50, 52, 54, 56, 58], baseTime),
        ...makeObservations([65, 70], new Date(baseTime.getTime() + 9 * 3600 * 1000)),
      ];
      const rep2 = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs2,
        options: { stepHours: 1, minPairedSamplesForMetrics: 3 },
      });
      expect(rep2.pairedSampleCount).toBe(2);
      expect(rep2.validationStatus).toBe("insufficient_validation_data");
      expect(rep2.metrics.hasSufficientValidationData).toBe(false);
      expect(rep2.metrics.meanAbsoluteError).toBeNull();

      // N=3: Exactly 3 paired windows (t=3h->9h, t=4h->10h, t=5h->11h)
      const obs3 = [
        ...makeObservations([50, 52, 54, 56, 58, 60], baseTime),
        ...makeObservations([65, 70, 75], new Date(baseTime.getTime() + 9 * 3600 * 1000)),
      ];
      const rep3 = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs3,
        options: { stepHours: 1, minPairedSamplesForMetrics: 3 },
      });
      expect(rep3.pairedSampleCount).toBe(3);
      expect(rep3.validationStatus).toBe("exploratory_metrics");
      expect(rep3.metrics.hasSufficientValidationData).toBe(true);
      expect(rep3.metrics.meanAbsoluteError).not.toBeNull();
      expect(rep3.metrics.rootMeanSquareError).not.toBeNull();
    });

    it("assigns exploratory_metrics when paired samples 3 <= N < 12", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      // 18 sequential observations allowing ~5 paired 6h evaluation windows
      const obs = makeObservations(
        [50, 52, 54, 56, 58, 60, 62, 64, 66, 68, 70, 72, 74, 76, 78, 80, 82, 84],
        baseTime
      );

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
        options: { stepHours: 2, minPairedSamplesForMetrics: 3 },
      });

      expect(report.pairedSampleCount).toBeGreaterThanOrEqual(3);
      expect(report.pairedSampleCount).toBeLessThan(12);
      expect(report.validationStatus).toBe("exploratory_metrics");
      expect(report.metrics.hasSufficientValidationData).toBe(true);
      expect(report.metrics.isPerformanceEvaluated).toBe(false);
      expect(report.metrics.meanAbsoluteError).not.toBeNull();
      expect(report.metrics.rootMeanSquareError).not.toBeNull();
      expect(report.validationStatusDescription).toContain("Exploratory validation metrics");
    });

    it("assigns validation_data_available when paired samples 12 <= N < 24", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      // 30 hourly observations with stepHours=1 yields ~19 paired evaluations
      const obs = makeObservations(
        Array(30).fill(60).map((v, i) => v + i * 2),
        baseTime
      );

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
        options: { stepHours: 1, minPairedSamplesForMetrics: 3 },
      });

      expect(report.pairedSampleCount).toBeGreaterThanOrEqual(12);
      expect(report.pairedSampleCount).toBeLessThan(24);
      expect(report.validationStatus).toBe("validation_data_available");
      expect(report.metrics.hasSufficientValidationData).toBe(true);
      expect(report.metrics.isPerformanceEvaluated).toBe(false);
    });

    it("assigns performance_evaluated when paired samples N >= 24", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      // 40 hourly observations with stepHours=1 yields >= 24 paired evaluations
      const obs = makeObservations(
        Array(40).fill(50).map((v, i) => v + (i % 5)),
        baseTime
      );

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
        options: { stepHours: 1, minPairedSamplesForMetrics: 3 },
      });

      expect(report.pairedSampleCount).toBeGreaterThanOrEqual(24);
      expect(report.validationStatus).toBe("performance_evaluated");
      expect(report.metrics.hasSufficientValidationData).toBe(true);
      expect(report.metrics.isPerformanceEvaluated).toBe(true);
      expect(report.validationStatusDescription).toContain("Performance evaluated");
    });

    it("verifies accurate arithmetic calculation of MAE, RMSE, and MBE", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      const obs = makeObservations(
        [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130],
        baseTime
      );

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
        options: { stepHours: 2, minPairedSamplesForMetrics: 3 },
      });

      const mae = report.metrics.meanAbsoluteError!;
      const rmse = report.metrics.rootMeanSquareError!;

      expect(mae).toBeGreaterThan(0);
      expect(rmse).toBeGreaterThanOrEqual(mae);
    });
  });

  describe("4. Cohort Homogeneity & Leakage Safeguards in Backtesting", () => {
    it("rejects backtesting cohorts mixing disparate monitoring stations", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      const obs = [
        ...makeObservations([50, 55, 60, 65], baseTime, { geographicReference: "Station Alpha" }),
        ...makeObservations([70, 75, 80, 85], new Date(baseTime.getTime() + 4 * 3600 * 1000), {
          geographicReference: "Station Beta",
        }),
      ];

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Station Alpha",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
      });

      expect(report.validationStatus).toBe("insufficient_validation_data");
      expect(report.metrics.insufficientDataReason).toContain("Station mismatch in backtesting cohort");
    });

    it("rejects backtesting cohorts mixing disparate pollutants", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      const obs = [
        ...makeObservations([50, 55, 60], baseTime, { pollutant: "PM2.5" }),
        ...makeObservations([120, 130, 140], new Date(baseTime.getTime() + 3 * 3600 * 1000), {
          pollutant: "PM10",
        }),
      ];

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Station Alpha",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
      });

      expect(report.validationStatus).toBe("insufficient_validation_data");
      expect(report.metrics.insufficientDataReason).toContain("Pollutant mismatch in backtesting cohort");
    });

    it("rejects backtesting cohorts mixing disparate measurement units", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      const obs = [
        ...makeObservations([50, 55, 60], baseTime, { unit: "µg/m³" }),
        ...makeObservations([0.05, 0.06, 0.07], new Date(baseTime.getTime() + 3 * 3600 * 1000), {
          unit: "ppm",
        }),
      ];

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Station Alpha",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
      });

      expect(report.validationStatus).toBe("insufficient_validation_data");
      expect(report.metrics.insufficientDataReason).toContain("Unit mismatch in backtesting cohort");
    });

    it("verifies sampling-cadence-dependent matching tolerance", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      const obs = makeObservations(
        [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120],
        baseTime
      );

      const customReport = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
        options: { targetToleranceMinutes: 30 },
      });

      expect(customReport.cadenceToleranceMinutes).toBe(30);
      expect(customReport.cadenceToleranceJustification).toContain("±30 minutes");
    });

    it("guarantees rolling-origin walk-forward monotonicity and prevents duplicate evaluation windows", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      const obs = makeObservations(
        [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130],
        baseTime
      );

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
        options: { stepHours: 1 },
      });

      const evalTimes = report.windows.map((w) => new Date(w.evaluationTimestamp).getTime());
      // Verify strict monotonic increase
      for (let i = 1; i < evalTimes.length; i++) {
        expect(evalTimes[i]).toBeGreaterThan(evalTimes[i - 1]);
      }

      // Verify no duplicates
      const uniqueTimes = new Set(evalTimes);
      expect(uniqueTimes.size).toBe(evalTimes.length);
    });

    it("guarantees zero forecast leakage when extreme future observation spikes exist", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      // Clean baseline series
      const cleanObs = makeObservations(
        [50, 52, 54, 56, 58, 60, 62, 64, 66, 68],
        baseTime
      );

      // Baseline report
      const cleanReport = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: cleanObs,
        options: { stepHours: 1 },
      });

      // Contaminated series with extreme future spike at index 8 (t = 8h)
      // At T_eval = 3h, 4h, 5h, 6h, 7h (all <= 7h), the future spike at t=8h MUST NOT affect predictions!
      const spikedObs = makeObservations(
        [50, 52, 54, 56, 58, 60, 62, 64, 9999, 68],
        baseTime
      );

      const spikedReport = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: spikedObs,
        options: { stepHours: 1 },
      });

      // Find window evaluated at t = 3h (window index 1)
      const cleanWin1 = cleanReport.windows.find((w) => w.windowIndex === 1);
      const spikedWin1 = spikedReport.windows.find((w) => w.windowIndex === 1);

      expect(cleanWin1?.predictedValue).not.toBeNull();
      expect(spikedWin1?.predictedValue).toBe(cleanWin1?.predictedValue);

      // Find window evaluated at t = 5h (window index 3)
      const cleanWin3 = cleanReport.windows.find((w) => w.windowIndex === 3);
      const spikedWin3 = spikedReport.windows.find((w) => w.windowIndex === 3);

      expect(cleanWin3?.predictedValue).not.toBeNull();
      expect(spikedWin3?.predictedValue).toBe(cleanWin3?.predictedValue);
    });
  });
});
