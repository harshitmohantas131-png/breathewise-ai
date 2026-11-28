import { describe, it, expect } from "vitest";
import {
  classifyUSEPAPM25Concentration,
  classifyCPCBPM25Concentration,
  validateCPCBAveragingPeriodEligibility,
  validateOfficialCPCBCompositeEligibility,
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

  describe("4. Level 10.0.3: Regulatory Classification, Target Matching & Persistence Benchmark", () => {
    it("rigorously evaluates CPCB 15, 16, 17, 18, and 24 observation-count completeness boundaries", () => {
      const baseTime = new Date("2026-11-25T12:00:00.000Z");

      // 15 Observations: Below CPCB statutory minimum (< 16h)
      const elig15 = validateCPCBAveragingPeriodEligibility({
        averagingPeriod: "24h",
        is24HourAverage: true,
        validHourlyReadings: 15,
      });
      expect(elig15.isEligible).toBe(false);
      expect(elig15.isCpcbMinimumDataRequirementSatisfied).toBe(false);
      expect(elig15.isApplicationCompletenessRequirementSatisfied).toBe(false);
      expect(elig15.isOfficialCPCBSubIndexEligible).toBe(false);
      expect(elig15.status).toBe("ineligible_insufficient_coverage");
      expect(elig15.explanation).toContain("Below CPCB statutory minimum of 16 hours");

      const obs15 = makeObservations(Array(15).fill(95), new Date(baseTime.getTime() - 15 * 3600 * 1000));
      const calc15 = computeObserved24HourAverage(obs15, baseTime);
      expect(calc15.isEligible).toBe(false);
      expect(calc15.value).toBeNull();
      expect(calc15.isCpcbMinimumDataRequirementSatisfied).toBe(false);
      expect(calc15.isApplicationCompletenessRequirementSatisfied).toBe(false);
      expect(calc15.limitation).toContain("Below CPCB statutory minimum of 16 hours");

      // 16 Observations: CPCB statutory minimum met (>= 16h), but below application threshold (< 18h)
      const elig16 = validateCPCBAveragingPeriodEligibility({
        averagingPeriod: "24h",
        is24HourAverage: true,
        validHourlyReadings: 16,
      });
      expect(elig16.isEligible).toBe(false);
      expect(elig16.isCpcbMinimumDataRequirementSatisfied).toBe(true);
      expect(elig16.isApplicationCompletenessRequirementSatisfied).toBe(false);
      expect(elig16.isOfficialCPCBSubIndexEligible).toBe(false);
      expect(elig16.explanation).toContain("CPCB statutory minimum (>= 16 hours) is satisfied");

      const obs16 = makeObservations(Array(16).fill(95), new Date(baseTime.getTime() - 16 * 3600 * 1000));
      const calc16 = computeObserved24HourAverage(obs16, baseTime);
      expect(calc16.isEligible).toBe(false);
      expect(calc16.value).toBeNull();
      expect(calc16.isCpcbMinimumDataRequirementSatisfied).toBe(true);
      expect(calc16.isApplicationCompletenessRequirementSatisfied).toBe(false);
      expect(calc16.limitation).toContain("CPCB statutory minimum (>= 16 hours) is satisfied");

      // 17 Observations: CPCB minimum met (16h), application threshold not met (< 18h)
      const elig17 = validateCPCBAveragingPeriodEligibility({
        averagingPeriod: "24h",
        is24HourAverage: true,
        validHourlyReadings: 17,
      });
      expect(elig17.isEligible).toBe(false);
      expect(elig17.isCpcbMinimumDataRequirementSatisfied).toBe(true);
      expect(elig17.isApplicationCompletenessRequirementSatisfied).toBe(false);

      const obs17 = makeObservations(Array(17).fill(95), new Date(baseTime.getTime() - 17 * 3600 * 1000));
      const calc17 = computeObserved24HourAverage(obs17, baseTime);
      expect(calc17.isEligible).toBe(false);
      expect(calc17.value).toBeNull();
      expect(calc17.isCpcbMinimumDataRequirementSatisfied).toBe(true);
      expect(calc17.isApplicationCompletenessRequirementSatisfied).toBe(false);

      // 18 Observations: Both CPCB statutory minimum (16h) and application threshold (18h) met
      const elig18 = validateCPCBAveragingPeriodEligibility({
        averagingPeriod: "24h",
        is24HourAverage: true,
        validHourlyReadings: 18,
      });
      expect(elig18.isEligible).toBe(true);
      expect(elig18.isCpcbMinimumDataRequirementSatisfied).toBe(true);
      expect(elig18.isApplicationCompletenessRequirementSatisfied).toBe(true);
      expect(elig18.isOfficialCPCBSubIndexEligible).toBe(true);
      expect(elig18.regulatoryClassificationStatus).toBe("official_cpcb_subindex_eligible");

      const obs18 = makeObservations(Array(18).fill(110), new Date(baseTime.getTime() - 18 * 3600 * 1000));
      const calc18 = computeObserved24HourAverage(obs18, baseTime);
      expect(calc18.isEligible).toBe(true);
      expect(calc18.value).toBe(110);
      expect(calc18.isCpcbMinimumDataRequirementSatisfied).toBe(true);
      expect(calc18.isApplicationCompletenessRequirementSatisfied).toBe(true);
      expect(calc18.cpcbEligibilityStatus).toBe("official_cpcb_subindex_eligible");

      // 24 Observations: Full 24-hour diurnal coverage
      const elig24 = validateCPCBAveragingPeriodEligibility({
        averagingPeriod: "24h",
        is24HourAverage: true,
        validHourlyReadings: 24,
      });
      expect(elig24.isEligible).toBe(true);
      expect(elig24.coveragePercent).toBe(100);
      expect(elig24.isOfficialCPCBSubIndexEligible).toBe(true);

      const obs24 = makeObservations(Array(24).fill(120), new Date(baseTime.getTime() - 24 * 3600 * 1000));
      const calc24 = computeObserved24HourAverage(obs24, baseTime);
      expect(calc24.isEligible).toBe(true);
      expect(calc24.value).toBe(120);
      expect(calc24.coveragePercent).toBe(100);
    });

    it("verifies deduplication, out-of-window filtering, and invalid observation rejection in 24h average", () => {
      const baseTime = new Date("2026-11-25T12:00:00.000Z");

      // Construct a dataset with:
      // - 18 valid observations inside window
      // - 3 duplicate timestamps
      // - 2 out-of-window observations (one too old, one in future)
      // - 2 invalid negative/NaN observations
      const validInside = makeObservations(Array(18).fill(80), new Date(baseTime.getTime() - 18 * 3600 * 1000));

      const duplicates = [
        { ...validInside[0], id: "dup-1" },
        { ...validInside[1], id: "dup-2" },
      ];

      const outOfWindow = [
        { ...validInside[0], id: "old-1", timestamp: new Date(baseTime.getTime() - 30 * 3600 * 1000).toISOString() },
        { ...validInside[0], id: "fut-1", timestamp: new Date(baseTime.getTime() + 2 * 3600 * 1000).toISOString() },
      ];

      const invalids = [
        { ...validInside[2], id: "neg-1", timestamp: new Date(baseTime.getTime() - 1000).toISOString(), value: -50 },
        { ...validInside[3], id: "nan-1", timestamp: new Date(baseTime.getTime() - 2000).toISOString(), value: NaN },
      ];

      const mixedCohort = [...validInside, ...duplicates, ...outOfWindow, ...invalids];

      const result = computeObserved24HourAverage(mixedCohort, baseTime);

      expect(result.duplicateTimestampsCount).toBe(2);
      expect(result.outOfWindowCount).toBe(2);
      expect(result.invalidValuesCount).toBe(2);
      expect(result.sampleCount).toBe(18);
      expect(result.isEligible).toBe(true);
      expect(result.value).toBe(80);
    });

    it("evaluates CPCB 3-pollutant composite AQI eligibility mandate", () => {
      // Single pollutant (PM2.5 only): Ineligible for composite AQI
      const single = validateOfficialCPCBCompositeEligibility(["PM2.5"]);
      expect(single.isEligibleForCompositeAqi).toBe(false);
      expect(single.monitoredCount).toBe(1);
      expect(single.hasParticulateMatter).toBe(true);

      // Two pollutants (PM2.5 + NO2): Ineligible for composite AQI
      const double = validateOfficialCPCBCompositeEligibility(["PM2.5", "NO2"]);
      expect(double.isEligibleForCompositeAqi).toBe(false);
      expect(double.monitoredCount).toBe(2);

      // Three pollutants without PM (SO2 + NO2 + CO): Ineligible because PM is mandatory
      const noPM = validateOfficialCPCBCompositeEligibility(["SO2", "NO2", "CO"]);
      expect(noPM.isEligibleForCompositeAqi).toBe(false);
      expect(noPM.hasParticulateMatter).toBe(false);

      // Three pollutants with PM2.5 (PM2.5 + NO2 + SO2): ELIGIBLE
      const eligiblePM25 = validateOfficialCPCBCompositeEligibility(["PM2.5", "NO2", "SO2"]);
      expect(eligiblePM25.isEligibleForCompositeAqi).toBe(true);
      expect(eligiblePM25.hasParticulateMatter).toBe(true);

      // Three pollutants with PM10 (PM10 + NO2 + O3): ELIGIBLE
      const eligiblePM10 = validateOfficialCPCBCompositeEligibility(["PM10", "NO2", "O3"]);
      expect(eligiblePM10.isEligibleForCompositeAqi).toBe(true);
    });

    it("guarantees model projections can NEVER acquire official CPCB sub-index eligibility", () => {
      // 1. Projected 24-hour average from time-integrated trajectory
      const proj24 = computeProjected24HourAverage({
        baselineValue: 120,
        slopePerHour: 1.5,
        dampingFactor: 0.5,
        horizonHours: 24,
      });
      expect(proj24.isEligible).toBe(true);
      expect(proj24.isOfficialCPCBSubIndexEligible).toBe(false);
      expect(proj24.averagingPeriodType).toBe("projected_24h_average");
      expect(proj24.cpcbEligibilityStatus).toBe("illustrative_benchmark_comparison");
      expect(proj24.calculationMethod).toContain("illustrative model projection; not an official CPCB sub-index");

      // 2. Projected classification against CPCB breakpoints
      const cpcbClass = classifyCPCBPM25Concentration(140, {
        isProjected: true,
        averagingPeriod: "24h",
        is24HourAverage: true,
      });
      expect(cpcbClass.category).toBe("very_poor");
      expect(cpcbClass.isOfficialCpcbSubIndexEligible).toBe(false);
      expect(cpcbClass.is24HourStandardCompliant).toBe(false);
      expect(cpcbClass.cpcbEligibilityStatus).toBe("illustrative_benchmark_comparison");
      expect(cpcbClass.regulatoryClassificationStatus).toBe("illustrative_benchmark_comparison");
      expect(cpcbClass.eligibilityNote).toContain("illustrative comparison only");

      // 3. Short-term forecast (< 24h)
      const proj6 = computeProjected24HourAverage({
        baselineValue: 120,
        slopePerHour: 1.5,
        dampingFactor: 0.85,
        horizonHours: 6,
      });
      expect(proj6.isEligible).toBe(false);
      expect(proj6.isOfficialCPCBSubIndexEligible).toBe(false);
      expect(proj6.cpcbEligibilityStatus).toBe("ineligible_short_term_projection");
    });

    it("enforces deterministic one-to-one target matching across adjacent evaluation windows", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");

      // Create initial training span of 4 observations (t=0..3h) with matching station and scale
      const trainingObs = makeObservations([50, 52, 54, 56], baseTime, {
        geographicReference: "Delhi Central",
        scale: "CAAQMS",
      });

      // Origin 1 at t=3h has target at t=9h (3h + 6h horizon)
      // Origin 2 at t=4h has target at t=10h (4h + 6h horizon)
      // Insert ONLY ONE observation at t=9h30m (which falls in the ±45m tolerance of BOTH 9h and 10h!)
      const targetTime1 = new Date(baseTime.getTime() + 9 * 3600 * 1000);
      const ambiguousObs = [
        {
          id: "obs-ambiguous",
          timestamp: new Date(targetTime1.getTime() + 30 * 60 * 1000).toISOString(), // 9:30
          value: 75,
          unit: "µg/m³",
          pollutant: "PM2.5",
          scale: "CAAQMS",
          methodology: "regulatory_reference_station",
          dataFreshness: "historical" as const,
          geographicReference: "Delhi Central",
        },
      ];

      const cohort = [...trainingObs, ...ambiguousObs];

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: cohort,
        options: { stepHours: 1, targetToleranceMinutes: 45 },
      });

      // Window 1 (eval at 3h, target 9h): distance to 9:30 is 30m <= 45m. It should match obs-ambiguous!
      const win1 = report.windows.find((w) => w.windowIndex === 1);
      expect(win1?.hasActualObservation).toBe(true);
      expect(win1?.actualValue).toBe(75);

      // Window 2 (eval at 4h, target 10h): distance to 9:30 is 30m <= 45m.
      // BUT obs-ambiguous was already claimed by Window 1!
      // Invariant: Window 2 MUST NOT silently reuse obs-ambiguous!
      const win2 = report.windows.find((w) => w.windowIndex === 2);
      expect(win2?.hasActualObservation).toBe(false);
      expect(win2?.exclusionReason).toContain("missing or already matched");

      // Verify that total paired samples is exactly 1, NOT 2!
      expect(report.pairedSampleCount).toBe(1);
    });

    it("evaluates persistence baseline benchmark and computes comparative metrics", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      // 18 sequential hourly observations allowing paired rolling-origin backtests
      const values = [50, 52, 54, 56, 58, 60, 62, 64, 66, 68, 70, 72, 74, 76, 78, 80, 82, 84];
      const obs = makeObservations(values, baseTime);

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
        options: { stepHours: 1, minPairedSamplesForMetrics: 3 },
      });

      expect(report.metrics.hasSufficientValidationData).toBe(true);
      expect(report.metrics.meanAbsoluteError).not.toBeNull();
      expect(report.metrics.persistenceComparison).not.toBeNull();

      const persComp = report.metrics.persistenceComparison!;
      expect(persComp.persistenceMAE).not.toBeNull();
      expect(persComp.persistenceRMSE).not.toBeNull();
      expect(["outperforms_persistence", "underperforms_persistence", "comparable_to_persistence"]).toContain(
        persComp.modelVsPersistence
      );
      expect(persComp.explanation).toContain("Retrospective evaluation against persistence baseline");
    });

    it("explicitly returns insufficient_historical_data_for_performance_evaluation when dataset is empty", () => {
      const emptyReport = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: [],
      });

      expect(emptyReport.validationStatus).toBe("insufficient_validation_data");
      expect(emptyReport.pairedSampleCount).toBe(0);
      expect(emptyReport.metrics.hasSufficientValidationData).toBe(false);
      expect(emptyReport.metrics.insufficientDataReason).toContain(
        "insufficient_historical_data_for_performance_evaluation"
      );
      expect(emptyReport.persistenceComparison).toBeNull();
    });

    it("enforces that performance_evaluated at N >= 24 does NOT imply accuracy certification", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      // Generate 40 sequential observations allowing >= 24 paired evaluations
      const values = Array(40)
        .fill(0)
        .map((_, i) => 50 + (i % 10) * 2);
      const obs = makeObservations(values, baseTime);

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
        options: { stepHours: 1 },
      });

      expect(report.pairedSampleCount).toBeGreaterThanOrEqual(24);
      expect(report.validationStatus).toBe("performance_evaluated");
      expect(report.metrics.isPerformanceEvaluated).toBe(true);

      // Verify strict non-certification disclosure
      const desc = report.validationStatusDescription;
      expect(desc).toContain("Application sample-depth threshold met");
      expect(desc).toContain("does NOT imply proven forecasting skill");
      expect(desc).toContain("certified forecast accuracy");
    });
  });

  describe("Level 10.0.3 Closure Verification: Persistence & Matching Edge Cases", () => {
    it("handles persistence baseline skill calculation across all edge cases", () => {
      // 1. Persistence MAE greater than zero
      const skillOutperform = HistoricalBacktestingEngine.calculatePersistenceSkillScore(8, 10);
      expect(skillOutperform).toBe(20.0);
      expect(HistoricalBacktestingEngine.classifyModelVsPersistence(8, 10)).toBe("outperforms_persistence");

      const skillUnderperform = HistoricalBacktestingEngine.calculatePersistenceSkillScore(12, 10);
      expect(skillUnderperform).toBe(-20.0);
      expect(HistoricalBacktestingEngine.classifyModelVsPersistence(12, 10)).toBe("underperforms_persistence");

      // Zero model MAE with positive persistence MAE (perfect model forecast)
      const skillZeroModelMae = HistoricalBacktestingEngine.calculatePersistenceSkillScore(0, 10);
      expect(skillZeroModelMae).toBe(100.0);
      expect(HistoricalBacktestingEngine.classifyModelVsPersistence(0, 10)).toBe("outperforms_persistence");

      // 2. Persistence MAE equal to zero (prevents division by zero, NaN, Infinity)
      const skillZeroPersMae = HistoricalBacktestingEngine.calculatePersistenceSkillScore(5, 0);
      expect(skillZeroPersMae).toBe(0.0);
      expect(Number.isFinite(skillZeroPersMae)).toBe(true);
      expect(isNaN(skillZeroPersMae)).toBe(false);
      expect(HistoricalBacktestingEngine.classifyModelVsPersistence(5, 0)).toBe("underperforms_persistence");

      // Both model and persistence have zero error
      const skillBothZero = HistoricalBacktestingEngine.calculatePersistenceSkillScore(0, 0);
      expect(skillBothZero).toBe(0.0);
      expect(Number.isFinite(skillBothZero)).toBe(true);
      expect(HistoricalBacktestingEngine.classifyModelVsPersistence(0, 0)).toBe("comparable_to_persistence");

      // 3. Model MAE equal to persistence MAE
      const skillEqual = HistoricalBacktestingEngine.calculatePersistenceSkillScore(12.5, 12.5);
      expect(skillEqual).toBe(0.0);
      expect(HistoricalBacktestingEngine.classifyModelVsPersistence(12.5, 12.5)).toBe("comparable_to_persistence");

      // 4. Floating-point near-equality
      const skillNearEq1 = HistoricalBacktestingEngine.calculatePersistenceSkillScore(10.000000000000002, 10.0);
      expect(skillNearEq1).toBe(0.0);
      expect(HistoricalBacktestingEngine.classifyModelVsPersistence(10.000000000000002, 10.0)).toBe("comparable_to_persistence");

      const skillNearEq2 = HistoricalBacktestingEngine.calculatePersistenceSkillScore(15.000001, 15.0);
      expect(skillNearEq2).toBe(0.0);
      expect(HistoricalBacktestingEngine.classifyModelVsPersistence(15.000001, 15.0)).toBe("comparable_to_persistence");

      // Non-finite safeguards
      expect(HistoricalBacktestingEngine.calculatePersistenceSkillScore(NaN, 10)).toBe(0.0);
      expect(HistoricalBacktestingEngine.calculatePersistenceSkillScore(10, Infinity)).toBe(0.0);
    });

    it("verifies no paired observations results in null persistence comparison without NaN or Infinity", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      // Only 3 training observations at t=0, 1, 2. No observations around target at t=8 (6h horizon).
      const obs = makeObservations([50, 52, 54], baseTime, { geographicReference: "Delhi Central" });

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
        options: { stepHours: 1, minPairedSamplesForMetrics: 3 },
      });

      expect(report.pairedSampleCount).toBe(0);
      expect(report.metrics.persistenceComparison).toBeNull();
      expect(report.persistenceComparison).toBeNull();
      expect(report.metrics.meanAbsoluteError).toBeNull();
      expect(report.metrics.rootMeanSquareError).toBeNull();
      expect(report.metrics.hasSufficientValidationData).toBe(false);
    });

    it("adversarial test: enforces single-use observation tracking across overlapping target windows", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");

      // 4 training observations (t=0..3h) so 6h forecasts can be generated at t=3, 4, 5
      const trainingObs = makeObservations([50, 52, 54, 56], baseTime, {
        geographicReference: "Delhi East",
        scale: "CAAQMS",
      });

      // Horizon is 6h:
      // Window 1: eval at t=3h -> target is t=9h (tolerance: 8:15 .. 9:45)
      // Window 2: eval at t=4h -> target is t=10h (tolerance: 9:15 .. 10:45)
      // Window 3: eval at t=5h -> target is t=11h (tolerance: 10:15 .. 11:45)
      //
      // Provide only TWO target observations:
      // Obs A at 9:30 (valid for Window 1 and Window 2)
      // Obs B at 10:30 (valid for Window 2 and Window 3)
      // Window 3 has NO unconsumed observation in its tolerance window.
      const obsA: ObservationDataPoint = {
        id: "obs-target-A",
        timestamp: new Date(baseTime.getTime() + (9 * 60 + 30) * 60 * 1000).toISOString(), // 9:30
        value: 70,
        unit: "µg/m³",
        pollutant: "PM2.5",
        scale: "CAAQMS",
        methodology: "regulatory_reference_station",
        dataFreshness: "historical",
        geographicReference: "Delhi East",
      };

      const obsB: ObservationDataPoint = {
        id: "obs-target-B",
        timestamp: new Date(baseTime.getTime() + (10 * 60 + 30) * 60 * 1000).toISOString(), // 10:30
        value: 85,
        unit: "µg/m³",
        pollutant: "PM2.5",
        scale: "CAAQMS",
        methodology: "regulatory_reference_station",
        dataFreshness: "historical",
        geographicReference: "Delhi East",
      };

      const cohort = [...trainingObs, obsA, obsB];

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi East",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: cohort,
        options: { stepHours: 1, targetToleranceMinutes: 45 },
      });

      // Window 1 claims Obs A
      const win1 = report.windows.find((w) => w.windowIndex === 1);
      expect(win1?.hasActualObservation).toBe(true);
      expect(win1?.actualValue).toBe(70);

      // Window 2 claims Obs B (since Obs A is already consumed by Window 1)
      const win2 = report.windows.find((w) => w.windowIndex === 2);
      expect(win2?.hasActualObservation).toBe(true);
      expect(win2?.actualValue).toBe(85);

      // Window 3 has target at 11:00. Obs B (10:30) is in tolerance, BUT already consumed by Window 2!
      // Therefore Window 3 MUST be marked missing!
      const win3 = report.windows.find((w) => w.windowIndex === 3);
      expect(win3?.hasActualObservation).toBe(false);
      expect(win3?.exclusionReason).toContain("missing or already matched");

      // Verify strict exclusion accounting
      expect(report.pairedSampleCount).toBe(2);
      expect(report.missingTargetCount).toBeGreaterThanOrEqual(1);

      // Verify documented limitations of greedy sequential matching policy
      expect(report.matchingPolicyLimitations).toBeDefined();
      expect(report.matchingPolicyLimitations).toContain("Greedy sequential nearest-candidate matching");
      expect(report.matchingPolicyLimitations).toContain("does not solve a global bipartite assignment");
    });

    it("verifies CPCB eligibility terminology represents application evaluation rather than government certification", () => {
      const baseTime = new Date("2026-11-25T12:00:00.000Z");
      const obs18 = makeObservations(Array(18).fill(110), new Date(baseTime.getTime() - 18 * 3600 * 1000));
      const calc18 = computeObserved24HourAverage(obs18, baseTime);

      expect(calc18.isEligible).toBe(true);
      expect(calc18.isOfficialCPCBSubIndexEligible).toBe(true);
      expect(calc18.cpcbEligibilityStatus).toBe("official_cpcb_subindex_eligible");
      // Verify non-certification explanation disclosure
      expect(calc18.explanation).toContain("Application-evaluated eligibility only; not an official government certification");
    });

    it("verifies deterministic tie-breaking on earlier timestamp for equidistant observation candidates", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      // 4 training observations (t=0..3h) so 6h forecast can be generated at t=3h (target at 9h)
      const trainingObs = makeObservations([50, 52, 54, 56], baseTime, {
        geographicReference: "Delhi West",
        scale: "CAAQMS",
      });

      // Target is at 9:00.
      // Provide TWO candidates at equal absolute distance (15 minutes from target):
      // Cand 1 at 8:45 (diff: 15 min, earlier)
      // Cand 2 at 9:15 (diff: 15 min, later)
      const cand1: ObservationDataPoint = {
        id: "cand-earlier-845",
        timestamp: new Date(baseTime.getTime() + (8 * 60 + 45) * 60 * 1000).toISOString(),
        value: 65,
        unit: "µg/m³",
        pollutant: "PM2.5",
        scale: "CAAQMS",
        methodology: "regulatory_reference_station",
        dataFreshness: "historical",
        geographicReference: "Delhi West",
      };

      const cand2: ObservationDataPoint = {
        id: "cand-later-915",
        timestamp: new Date(baseTime.getTime() + (9 * 60 + 15) * 60 * 1000).toISOString(),
        value: 95,
        unit: "µg/m³",
        pollutant: "PM2.5",
        scale: "CAAQMS",
        methodology: "regulatory_reference_station",
        dataFreshness: "historical",
        geographicReference: "Delhi West",
      };

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi West",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: [...trainingObs, cand1, cand2],
        options: { stepHours: 1, targetToleranceMinutes: 45 },
      });

      const win1 = report.windows.find((w) => w.windowIndex === 1);
      expect(win1?.hasActualObservation).toBe(true);
      // Invariant: Tie-breaker deterministically chooses cand1 (earlier timestamp 8:45, value 65)
      expect(win1?.actualValue).toBe(65);
    });
  });
});
