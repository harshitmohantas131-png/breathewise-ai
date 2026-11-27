import { describe, it, expect } from "vitest";
import {
  classifyCPCBPM25Concentration,
  classifyUSEPAPM25Concentration,
  validateOfficialCPCBCompositeEligibility,
} from "@/lib/predictive/benchmark-registry";
import { TrendAnalysisEngine } from "@/lib/predictive/trend-analysis-engine";
import { PredictiveIntelligenceEngine } from "@/lib/predictive/predictive-intelligence-engine";
import { WeatherInfluenceAnalyzer } from "@/lib/predictive/weather-influence-analyzer";
import { PredictiveRiskEngine } from "@/lib/predictive/predictive-risk-engine";
import { HistoricalBacktestingEngine } from "@/lib/predictive/backtesting-engine";
import { ObservationDataPoint } from "@/types/predictive";

// Use current time window so observations are fresh
function makeObservations(values: number[], baseTime?: Date): ObservationDataPoint[] {
  const start = baseTime || new Date(Date.now() - (values.length + 1) * 3600 * 1000);
  return values.map((val, idx) => ({
    id: `obs-sci-${idx}`,
    timestamp: new Date(start.getTime() + idx * 3600 * 1000).toISOString(),
    value: val,
    unit: "µg/m³",
    pollutant: "PM2.5",
    scale: "raw_concentration",
    methodology: "regulatory_reference_station",
    calibrationState: "regulatory_certified",
    dataFreshness: "fresh",
    geographicReference: "Anand Vihar Sector 4",
  }));
}

describe("Level 10.0.1: Predictive Scientific Integrity, Forecast Validation & Risk Classification", () => {
  describe("1. CPCB PM2.5 Concentration Breakpoint Classifications & Decimal Boundaries", () => {
    it("correctly classifies all six CPCB PM2.5 breakpoint categories", () => {
      expect(classifyCPCBPM25Concentration(15.0).category).toBe("good");
      expect(classifyCPCBPM25Concentration(45.0).category).toBe("satisfactory");
      expect(classifyCPCBPM25Concentration(75.0).category).toBe("moderate");
      expect(classifyCPCBPM25Concentration(105.0).category).toBe("poor");
      expect(classifyCPCBPM25Concentration(180.0).category).toBe("very_poor");
      expect(classifyCPCBPM25Concentration(320.0).category).toBe("severe");
    });

    it("evaluates exact decimal boundaries immediately below, at, and above every breakpoint", () => {
      // Boundary 1: 30.0 (Good) vs 30.1 (Satisfactory)
      expect(classifyCPCBPM25Concentration(29.9).category).toBe("good");
      expect(classifyCPCBPM25Concentration(30.0).category).toBe("good");
      expect(classifyCPCBPM25Concentration(30.1).category).toBe("satisfactory");

      // Boundary 2: 60.0 (Satisfactory) vs 60.1 (Moderate)
      expect(classifyCPCBPM25Concentration(59.9).category).toBe("satisfactory");
      expect(classifyCPCBPM25Concentration(60.0).category).toBe("satisfactory");
      expect(classifyCPCBPM25Concentration(60.1).category).toBe("moderate");

      // Boundary 3: 90.0 (Moderate) vs 90.1 (Poor)
      expect(classifyCPCBPM25Concentration(89.9).category).toBe("moderate");
      expect(classifyCPCBPM25Concentration(90.0).category).toBe("moderate");
      expect(classifyCPCBPM25Concentration(90.1).category).toBe("poor");

      // Boundary 4: 120.0 (Poor) vs 120.1 (Very Poor)
      expect(classifyCPCBPM25Concentration(119.9).category).toBe("poor");
      expect(classifyCPCBPM25Concentration(120.0).category).toBe("poor");
      expect(classifyCPCBPM25Concentration(120.1).category).toBe("very_poor");

      // Boundary 5: 250.0 (Very Poor) vs 250.1 (Severe)
      expect(classifyCPCBPM25Concentration(249.9).category).toBe("very_poor");
      expect(classifyCPCBPM25Concentration(250.0).category).toBe("very_poor");
      expect(classifyCPCBPM25Concentration(250.1).category).toBe("severe");
    });

    it("distinguishes single pollutant PM2.5 sub-index from official composite CPCB AQI", () => {
      // Evaluating PM2.5 alone does not meet composite criteria
      const single = validateOfficialCPCBCompositeEligibility(["PM2.5"]);
      expect(single.isEligibleForCompositeAqi).toBe(false);
      expect(single.explanation).toContain("Does NOT meet official CPCB composite AQI criteria");

      // 3 pollutants without PM2.5 or PM10 fails particulate requirement
      const noParticulate = validateOfficialCPCBCompositeEligibility(["SO2", "NO2", "CO"]);
      expect(noParticulate.isEligibleForCompositeAqi).toBe(false);
      expect(noParticulate.hasParticulateMatter).toBe(false);

      // 3 pollutants with PM2.5 satisfies CPCB mandate
      const eligible = validateOfficialCPCBCompositeEligibility(["PM2.5", "NO2", "CO"]);
      expect(eligible.isEligibleForCompositeAqi).toBe(true);
      expect(eligible.hasParticulateMatter).toBe(true);
    });

    it("separates US EPA references from CPCB standards with authoritative citations", () => {
      const cpcb = classifyCPCBPM25Concentration(45.0);
      const epa = classifyUSEPAPM25Concentration(45.0);

      // In CPCB, 45 µg/m³ is "Satisfactory" (31–60)
      expect(cpcb.category).toBe("satisfactory");
      expect(cpcb.citation.source).toContain("Central Pollution Control Board");

      // In US EPA, 45 µg/m³ is "Unhealthy for Sensitive Groups" (35.5–55.4)
      expect(epa.category).toBe("unhealthy_sensitive");
      expect(epa.citation.source).toContain("United States Environmental Protection Agency");
    });
  });

  describe("2. Damping Model & Sensitivity Analysis", () => {
    it("evaluates damping sensitivity across alternative heuristic parameter values", () => {
      const baseline = 100;
      const slope = 5; // +5 µg/m³/h
      const horizonHours = 6;

      const sensitivity = TrendAnalysisEngine.evaluateDampingSensitivity(baseline, slope, horizonHours);
      expect(sensitivity.length).toBe(5);

      // 100% un-damped: 100 + 5 * 6 * 1.0 = 130
      const unDamped = sensitivity.find((s) => s.dampingFactor === 1.0);
      expect(unDamped?.projectedValue).toBe(130);

      // 85% damped: 100 + 5 * 6 * 0.85 = 125.5
      const damped85 = sensitivity.find((s) => s.dampingFactor === 0.85);
      expect(damped85?.projectedValue).toBe(125.5);

      // 50% damped: 100 + 5 * 6 * 0.50 = 115
      const damped50 = sensitivity.find((s) => s.dampingFactor === 0.50);
      expect(damped50?.projectedValue).toBe(115);

      // Damping parameters are explicitly flagged as heuristic
      expect(sensitivity.every((s) => s.isHeuristicParameter === true)).toBe(true);
    });

    it("removes uncalibrated physical claims from forecast limitations", () => {
      const obs = makeObservations([100, 105, 110, 115, 120]);
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "loc-1",
        geographicReference: "Ref 1",
        horizon: "6h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(true);
      const dampingLimitation = forecast.limitations.find((l) => l.includes("damping factor"));
      expect(dampingLimitation).toBeDefined();
      expect(dampingLimitation).toContain("empirical heuristic");
      expect(dampingLimitation).not.toContain("conservation of mass");
    });
  });

  describe("3. Illustrative Uncertainty Range & Volatility Scaling", () => {
    it("computes uncalibrated illustrative uncertainty ranges with explicit non-coverage disclosures", () => {
      const obs = makeObservations([80, 85, 90, 95]);
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "loc-1",
        geographicReference: "Ref 1",
        horizon: "6h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(true);
      expect(forecast.uncertaintyRange).toBeDefined();
      expect(forecast.uncertaintyRange?.isCalibrated).toBe(false);
      expect(forecast.uncertaintyRange?.calibrationStatus).toBe("uncalibrated_heuristic");
      expect(forecast.uncertaintyRange?.disclaimer).toContain("NOT a statistically calibrated prediction interval");
    });

    it("strictly expands uncertainty range width as volatility increases", () => {
      // Low volatility sequence (steady increments)
      const lowVolObs = makeObservations([100, 102, 104, 106]);
      const lowVolForecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "loc-1",
        geographicReference: "Ref 1",
        horizon: "6h",
        observations: lowVolObs,
      });

      // High volatility sequence (erratic swings)
      const highVolObs = makeObservations([70, 140, 80, 150]);
      const highVolForecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "loc-1",
        geographicReference: "Ref 1",
        horizon: "6h",
        observations: highVolObs,
      });

      expect(lowVolForecast.isEligible).toBe(true);
      expect(highVolForecast.isEligible).toBe(true);
      expect(highVolForecast.uncertaintyRange!.halfWidth).toBeGreaterThan(
        lowVolForecast.uncertaintyRange!.halfWidth
      );
    });

    it("safely handles zero and near-zero concentrations without negative lower bounds", () => {
      // Steep downward sequence approaching zero
      const obs = makeObservations([20, 15, 10, 5, 2]);
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "loc-1",
        geographicReference: "Ref 1",
        horizon: "6h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(true);
      expect(forecast.predictedValue).toBeGreaterThanOrEqual(0);
      expect(forecast.uncertaintyRange?.rangeMin).toBeGreaterThanOrEqual(0);
    });
  });

  describe("4. Weather Influence & Vertical Sounding Inversion Requirements", () => {
    it("classifies low-wind conditions as stagnation potential, NEVER confirmed inversion without sounding", () => {
      const weather = WeatherInfluenceAnalyzer.analyzeWeatherInfluence({
        temperatureCelsius: 11.0,
        windSpeedMps: 0.8,
        relativeHumidityPercent: 88,
        verticalSoundingAvailable: false,
      });

      expect(weather?.stagnationPotential).toBe("high");
      expect(weather?.stabilityClassification).toBe("stable");
      expect(weather?.inversionEvidenceStatus).toBe("unconfirmed_risk_only");
      expect(weather?.meteorologicalContext).toContain("thermal inversion cannot be confirmed without vertical atmospheric sounding data");
    });

    it("confirms thermal inversion ONLY when vertical sounding evidence is present", () => {
      const weather = WeatherInfluenceAnalyzer.analyzeWeatherInfluence({
        temperatureCelsius: 11.0,
        windSpeedMps: 0.8,
        verticalSoundingAvailable: true,
        inversionEvidenceStatus: "confirmed",
      });

      expect(weather?.inversionEvidenceStatus).toBe("confirmed");
      expect(weather?.meteorologicalContext).toContain("Confirmed thermal inversion");
    });

    it("treats precipitation as contextual wet-scavenging potential rather than guaranteed removal", () => {
      const weather = WeatherInfluenceAnalyzer.analyzeWeatherInfluence({
        precipitationMm: 3.5,
        windSpeedMps: 2.0,
      });

      expect(weather?.wetScavengingPotential).toBe("high");
      expect(weather?.meteorologicalContext).toContain("Contextual wet-scavenging potential present; actual particulate removal depends on droplet size");
    });

    it("tracks missing meteorological variables transparently", () => {
      const weather = WeatherInfluenceAnalyzer.analyzeWeatherInfluence({
        temperatureCelsius: 22.0,
        // other variables omitted
      });

      expect(weather?.missingVariables).toContain("windSpeedMps");
      expect(weather?.missingVariables).toContain("relativeHumidityPercent");
      expect(weather?.meteorologicalContext).toContain("Meteorological variables [");
    });
  });

  describe("5. Historical Backtesting Framework & Zero Future-Data Leakage", () => {
    it("reconstructs forecast windows strictly preventing future-data leakage", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      // 24 sequential hourly observations
      const obs = makeObservations(
        [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130, 135, 140, 145, 150, 155, 160, 165],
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

      expect(report.validationType).toBe("retrospective_backtesting");
      expect(report.totalWindowsEvaluated).toBeGreaterThan(0);
      expect(report.pairedSampleCount).toBeGreaterThan(0);

      // Verify that every window evaluation strictly evaluated data <= evaluationTimestamp
      for (const window of report.windows) {
        if (window.isEligible && window.hasActualObservation) {
          expect(new Date(window.evaluationTimestamp).getTime()).toBeLessThan(
            new Date(window.targetTimestamp).getTime()
          );
          expect(window.absoluteError).toBeGreaterThanOrEqual(0);
        }
      }
    });

    it("computes MAE and RMSE only when sufficient paired validation samples exist (N >= 3)", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      // 20 hourly observations allowing at least 3 paired 6h evaluation windows
      const obs = makeObservations(
        [40, 42, 45, 48, 52, 55, 60, 64, 68, 72, 76, 80, 85, 90, 95, 100, 105, 110, 115, 120],
        baseTime
      );

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
        options: { minPairedSamplesForMetrics: 3 },
      });

      expect(report.metrics.hasSufficientValidationData).toBe(true);
      expect(report.metrics.meanAbsoluteError).not.toBeNull();
      expect(report.metrics.rootMeanSquareError).not.toBeNull();
      expect(report.metrics.meanAbsoluteError).toBeGreaterThan(0);
      expect(report.metrics.rootMeanSquareError).toBeGreaterThanOrEqual(report.metrics.meanAbsoluteError!);
    });

    it("withholds MAE and RMSE when paired validation samples are insufficient (< 3)", () => {
      const baseTime = new Date("2026-11-20T00:00:00.000Z");
      // Only 6 observations - for a 6h forecast, target horizon falls at index 6+ which has no actual observations
      const obs = makeObservations([50, 52, 54, 56, 58, 60], baseTime);

      const report = HistoricalBacktestingEngine.runBacktest({
        locationId: "loc-delhi",
        geographicReference: "Delhi Central",
        pollutant: "PM2.5",
        horizon: "6h",
        observations: obs,
        options: { minPairedSamplesForMetrics: 3 },
      });

      expect(report.metrics.hasSufficientValidationData).toBe(false);
      expect(report.metrics.meanAbsoluteError).toBeNull();
      expect(report.metrics.rootMeanSquareError).toBeNull();
      expect(report.metrics.insufficientDataReason).toContain("Insufficient paired validation observations");
    });
  });

  describe("6. Predictive Risk Engine & CPCB / EPA Category Integration", () => {
    it("reports observed and projected CPCB PM2.5 categories separately from application risk tier", () => {
      const obs = makeObservations([110, 120, 130, 140]); // Poor to Very Poor
      const trend = TrendAnalysisEngine.analyzeTrend(obs);
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "loc-1",
        geographicReference: "Ref 1",
        horizon: "6h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(true);

      const risk = PredictiveRiskEngine.assessRisk({
        forecast,
        trend,
        currentObservedValue: 140,
        locationId: "loc-1",
        geographicReference: "Ref 1",
      });

      expect(risk.observedCPCBPM25Category).toBe("Very Poor");
      expect(risk.observedUSEPAPM25Category).toBe("Unhealthy");
      expect(risk.projectedCPCBPM25Category).toBeDefined();
      expect(risk.benchmarkCitation).toContain("Central Pollution Control Board");
      expect(risk.benchmarkCitation).toContain("United States Environmental Protection Agency");
      expect(risk.singlePollutantDisclaimer).toContain("does NOT constitute the official composite CPCB AQI");
    });

    it("preserves statutory emergency disclaimers across all risk evaluations", () => {
      const obs = makeObservations([200, 210, 220, 230]);
      const trend = TrendAnalysisEngine.analyzeTrend(obs);
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "loc-1",
        geographicReference: "Ref 1",
        horizon: "6h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(true);

      const risk = PredictiveRiskEngine.assessRisk({
        forecast,
        trend,
        currentObservedValue: 230,
        locationId: "loc-1",
        geographicReference: "Ref 1",
      });

      expect(risk.limitations.some((l) => l.includes("Application-defined predictive risk heuristic"))).toBe(true);
      expect(risk.limitations.some((l) => l.includes("statutory orders take precedence"))).toBe(true);
    });
  });
});
