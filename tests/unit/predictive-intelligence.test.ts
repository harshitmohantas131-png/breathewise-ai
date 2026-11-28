import { describe, it, expect, beforeEach } from "vitest";
import { TrendAnalysisEngine } from "@/lib/predictive/trend-analysis-engine";
import { PredictiveIntelligenceEngine, HORIZON_RULES } from "@/lib/predictive/predictive-intelligence-engine";
import { WeatherInfluenceAnalyzer } from "@/lib/predictive/weather-influence-analyzer";
import { PredictiveRiskEngine, STATUTORY_PRECAUTION_DISCLOSURE } from "@/lib/predictive/predictive-risk-engine";
import { PredictiveRecommendationsEngine } from "@/lib/predictive/predictive-recommendations";
import { ObservationDataPoint } from "@/types/predictive";
import { resetDbConnection } from "@/lib/db/connection";
import { ensureDatabaseMigrated } from "@/lib/db/migrations";

describe("Level 10.0: Predictive Air Quality & Risk Intelligence Subsystem", () => {
  beforeEach(() => {
    resetDbConnection();
    ensureDatabaseMigrated();
  });

  const createObs = (overrides?: Partial<ObservationDataPoint>): ObservationDataPoint => ({
    id: `obs-${Math.random().toString(36).substring(2, 7)}`,
    timestamp: "2026-11-27T10:00:00.000Z",
    value: 120,
    unit: "µg/m³",
    pollutant: "PM2.5",
    scale: "raw_concentration",
    methodology: "regulatory_reference_station",
    calibrationState: "regulatory_certified",
    dataFreshness: "fresh",
    geographicReference: "Anand Vihar Reference Point",
    ...overrides,
  });

  const generateSequence = (
    values: number[],
    startHour = 0,
    intervalHours = 1,
    overrides?: Partial<ObservationDataPoint>
  ): ObservationDataPoint[] => {
    // Anchor to 6 hours before now so telemetry is consistently fresh regardless of run date
    const baseTime = Date.now() - 6 * 3600 * 1000;
    return values.map((val, idx) => {
      const timeMs = baseTime + (startHour + idx * intervalHours) * 3600 * 1000;
      return createObs({
        id: `obs-seq-${idx}`,
        timestamp: new Date(timeMs).toISOString(),
        value: val,
        ...overrides,
      });
    });
  };

  // 1. Trend Analysis Engine Tests
  describe("1. TrendAnalysisEngine — Historical Trajectory Classification", () => {
    it("classifies an increasing trend when relative change > 5%", () => {
      // 100 -> 110 -> 120 -> 130 over 3 hours (+30% change)
      const obs = generateSequence([100, 110, 120, 130]);
      const result = TrendAnalysisEngine.analyzeTrend(obs);

      expect(result.trend).toBe("increasing");
      expect(result.changeRatePerHour).toBeGreaterThan(0);
      expect(result.relativeChangePercent).toBeGreaterThan(5);
      expect(result.explanation).toContain("upward trajectory");
      expect(result.limitations.some((l) => l.includes("retrospective trajectory only"))).toBe(true);
    });

    it("classifies a decreasing trend when relative change < -5%", () => {
      // 150 -> 140 -> 130 -> 115 over 3 hours (-23.3% change)
      const obs = generateSequence([150, 140, 130, 115]);
      const result = TrendAnalysisEngine.analyzeTrend(obs);

      expect(result.trend).toBe("decreasing");
      expect(result.changeRatePerHour).toBeLessThan(0);
      expect(result.relativeChangePercent).toBeLessThan(-5);
      expect(result.explanation).toContain("downward trajectory");
    });

    it("classifies a stable trend when change is within ±5% tolerance band", () => {
      // 100 -> 101 -> 102 -> 101 over 3 hours (+1% change)
      const obs = generateSequence([100, 101, 102, 101]);
      const result = TrendAnalysisEngine.analyzeTrend(obs);

      expect(result.trend).toBe("stable");
      expect(Math.abs(result.relativeChangePercent || 0)).toBeLessThanOrEqual(5);
      expect(result.explanation).toContain("stability band");
    });

    it("classifies a volatile trend when observations exhibit high CV and directional reversals", () => {
      // Oscillating widely: 80 -> 160 -> 70 -> 180 -> 65 -> 170
      const obs = generateSequence([80, 160, 70, 180, 65, 170]);
      const result = TrendAnalysisEngine.analyzeTrend(obs);

      expect(result.trend).toBe("volatile");
      expect(result.volatilityIndex).toBeGreaterThanOrEqual(0.30);
      expect(result.explanation).toContain("erratic fluctuation");
    });

    it("returns insufficient_data when observation count is less than minimum required (4)", () => {
      const obs = generateSequence([100, 110, 120]); // Only 3
      const result = TrendAnalysisEngine.analyzeTrend(obs);

      expect(result.trend).toBe("insufficient_data");
      expect(result.changeRatePerHour).toBeNull();
      expect(result.limitations.some((l) => l.includes("Insufficient observations"))).toBe(true);
    });

    it("returns insufficient_data when temporal span is less than 3 hours", () => {
      // 4 observations spaced 30 minutes apart = 1.5 hours span
      const obs = generateSequence([100, 110, 120, 130], 0, 0.5);
      const result = TrendAnalysisEngine.analyzeTrend(obs);

      expect(result.trend).toBe("insufficient_data");
      expect(result.limitations.some((l) => l.includes("Insufficient temporal span"))).toBe(true);
    });

    it("filters out negative, non-finite, and NaN telemetry points safely", () => {
      const obs = [
        createObs({ timestamp: "2026-11-27T00:00:00.000Z", value: 100 }),
        createObs({ timestamp: "2026-11-27T01:00:00.000Z", value: -15 }), // Negative!
        createObs({ timestamp: "2026-11-27T02:00:00.000Z", value: NaN }), // NaN!
        createObs({ timestamp: "2026-11-27T03:00:00.000Z", value: Infinity }), // Non-finite!
        createObs({ timestamp: "2026-11-27T04:00:00.000Z", value: 120 }),
        createObs({ timestamp: "2026-11-27T05:00:00.000Z", value: 130 }),
        createObs({ timestamp: "2026-11-27T06:00:00.000Z", value: 140 }),
      ];
      const result = TrendAnalysisEngine.analyzeTrend(obs);

      expect(result.observationCount).toBe(4); // 4 valid points
      expect(result.dataQualityNotes.length).toBe(3);
      expect(result.trend).toBe("increasing");
    });
  });

  // 2. Predictive Intelligence Engine Tests
  describe("2. PredictiveIntelligenceEngine — Deterministic Near-Term Forecasting", () => {
    it("generates a damped, deterministic prediction for 6h horizon with eligible data", () => {
      const obs = generateSequence([100, 105, 110, 115, 120, 125]); // +5 per hour
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "6h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(true);
      expect(forecast.predictedValue).not.toBeNull();
      // Baseline = 125. Slope = 5. Horizon = 6h. Damping = 0.85 -> Delta = 5 * 6 * 0.85 = 25.5 -> 150.5
      expect(forecast.predictedValue).toBe(150.5);
      expect(forecast.baselineValue).toBe(125);
      expect(forecast.predictedChangePercent).toBe(20.4);
      expect(forecast.trendClassification).toBe("increasing");
      expect(forecast.confidenceClassification).toBe("moderate");
      expect(forecast.limitations.some((l) => l.includes("damping factor"))).toBe(true);
    });

    it("generates a damped, deterministic prediction for 12h horizon with 70% damping", () => {
      const obs = generateSequence([100, 105, 110, 115, 120, 125, 130, 135]); // +5 per hour
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "12h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(true);
      // Baseline = 135. Slope = 5. Horizon = 12h. Damping = 0.70 -> Delta = 5 * 12 * 0.70 = 42.0 -> 177.0
      expect(forecast.predictedValue).toBe(177.0);
      expect(forecast.baselineValue).toBe(135);
    });

    it("generates a damped, deterministic prediction for 24h horizon with 50% damping", () => {
      const values = [100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 144, 148, 152];
      const obs = generateSequence(values); // 14 observations across 13 hours
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "24h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(true);
      expect(forecast.horizonHours).toBe(24);
      expect(forecast.predictedValue).not.toBeNull();
      expect(forecast.predictedValue).toBeGreaterThan(forecast.baselineValue!);
    });

    it("strictly floors predicted concentration at 0 to satisfy physical non-negative constraint", () => {
      // Rapidly falling values: 100 -> 70 -> 40 -> 10 over 3 hours (slope = -30/h)
      // For 6h horizon: 10 + (-30 * 6 * 0.85) = 10 - 153 = -143 -> Must floor to 0
      const obs = generateSequence([100, 70, 40, 10]);
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "6h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(true);
      expect(forecast.predictedValue).toBe(0);
      expect(forecast.predictedChangePercent).toBe(-100);
    });

    it("guarantees exact numerical reproducibility from recorded input snapshot", () => {
      const obs = generateSequence([110, 115, 120, 125, 130]);
      const genTime = new Date("2026-11-27T12:00:00.000Z");

      const forecastA = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "6h",
        observations: obs,
        generationTime: genTime,
      });

      const forecastB = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "6h",
        observations: obs,
        generationTime: genTime,
      });

      expect(forecastA.predictedValue).toBe(forecastB.predictedValue);
      expect(forecastA.predictedChangePercent).toBe(forecastB.predictedChangePercent);
      expect(forecastA.baselineValue).toBe(forecastB.baselineValue);
      expect(forecastA.confidenceClassification).toBe(forecastB.confidenceClassification);
      expect(forecastA.targetTimestamp).toBe(forecastB.targetTimestamp);
    });

    it("suppresses prediction when observation count is insufficient for horizon", () => {
      // 24h horizon requires 12 observations; supply only 6
      const obs = generateSequence([100, 105, 110, 115, 120, 125]);
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "24h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(false);
      expect(forecast.predictedValue).toBeNull();
      expect(forecast.predictedChangePercent).toBeNull();
      expect(forecast.confidenceClassification).toBe("insufficient_evidence");
      expect(forecast.limitations.some((l) => l.includes("Insufficient observation count"))).toBe(true);
    });

    it("suppresses prediction when temporal span is insufficient for horizon", () => {
      // 12h horizon requires 6h span; supply 6 observations in 2.5 hours (30 min interval)
      const obs = generateSequence([100, 105, 110, 115, 120, 125], 0, 0.5);
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "12h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(false);
      expect(forecast.predictedValue).toBeNull();
      expect(forecast.limitations.some((l) => l.includes("Insufficient temporal span"))).toBe(true);
    });

    it("suppresses prediction when temporal continuity gap exceeds maximum allowed threshold", () => {
      // 5-hour gap between obs 2 and 3 (threshold is 4 hours)
      const baseTime = new Date("2026-11-27T00:00:00.000Z").getTime();
      const obs = [
        createObs({ timestamp: new Date(baseTime).toISOString(), value: 100 }),
        createObs({ timestamp: new Date(baseTime + 1 * 3600 * 1000).toISOString(), value: 105 }),
        createObs({ timestamp: new Date(baseTime + 6 * 3600 * 1000).toISOString(), value: 110 }), // 5h gap!
        createObs({ timestamp: new Date(baseTime + 7 * 3600 * 1000).toISOString(), value: 115 }),
      ];

      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "6h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(false);
      expect(forecast.predictedValue).toBeNull();
      expect(forecast.limitations.some((l) => l.includes("Temporal continuity gap"))).toBe(true);
    });

    it("suppresses prediction when stale or expired telemetry is present in dataset", () => {
      const obs = generateSequence([100, 105, 110, 115], 0, 1, { dataFreshness: "stale" });
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "6h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(false);
      expect(forecast.predictedValue).toBeNull();
      expect(forecast.limitations.some((l) => l.includes("Stale telemetry violation"))).toBe(true);
    });

    it("suppresses prediction when dataset contains mixed pollutants", () => {
      const obs = [
        createObs({ timestamp: "2026-11-27T00:00:00.000Z", pollutant: "PM2.5", value: 100 }),
        createObs({ timestamp: "2026-11-27T01:00:00.000Z", pollutant: "PM10", value: 180 }), // Pollutant mismatch!
        createObs({ timestamp: "2026-11-27T02:00:00.000Z", pollutant: "PM2.5", value: 110 }),
        createObs({ timestamp: "2026-11-27T03:00:00.000Z", pollutant: "PM2.5", value: 120 }),
      ];

      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "6h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(false);
      expect(forecast.predictedValue).toBeNull();
      expect(forecast.limitations.some((l) => l.includes("Pollutant mismatch"))).toBe(true);
    });

    it("suppresses prediction when dataset contains mixed measurement methodologies", () => {
      const obs = [
        createObs({ timestamp: "2026-11-27T00:00:00.000Z", methodology: "regulatory_reference_station", value: 100 }),
        createObs({ timestamp: "2026-11-27T01:00:00.000Z", methodology: "indicative_low_cost_sensor", value: 105 }), // Mixed!
        createObs({ timestamp: "2026-11-27T02:00:00.000Z", methodology: "regulatory_reference_station", value: 110 }),
        createObs({ timestamp: "2026-11-27T03:00:00.000Z", methodology: "regulatory_reference_station", value: 115 }),
      ];

      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "6h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(false);
      expect(forecast.predictedValue).toBeNull();
      expect(forecast.limitations.some((l) => l.includes("Methodology mismatch"))).toBe(true);
    });

    it("suppresses prediction when dataset contains mixed geographic references", () => {
      const obs = [
        createObs({ timestamp: "2026-11-27T00:00:00.000Z", geographicReference: "Anand Vihar", value: 100 }),
        createObs({ timestamp: "2026-11-27T01:00:00.000Z", geographicReference: "Central Delhi", value: 105 }), // Disparate!
        createObs({ timestamp: "2026-11-27T02:00:00.000Z", geographicReference: "Anand Vihar", value: 110 }),
        createObs({ timestamp: "2026-11-27T03:00:00.000Z", geographicReference: "Anand Vihar", value: 115 }),
      ];

      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "6h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(false);
      expect(forecast.predictedValue).toBeNull();
      expect(forecast.limitations.some((l) => l.includes("Geographic reference mismatch"))).toBe(true);
    });

    it("suppresses prediction when duplicate telemetry is detected", () => {
      const obs = [
        createObs({ timestamp: "2026-11-27T00:00:00.000Z", value: 100 }),
        createObs({ timestamp: "2026-11-27T00:00:00.000Z", value: 100 }), // DUPLICATE!
        createObs({ timestamp: "2026-11-27T01:00:00.000Z", value: 105 }),
        createObs({ timestamp: "2026-11-27T02:00:00.000Z", value: 110 }),
        createObs({ timestamp: "2026-11-27T03:00:00.000Z", value: 115 }),
      ];

      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "6h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(false);
      expect(forecast.predictedValue).toBeNull();
      expect(forecast.limitations.some((l) => l.includes("Duplicate telemetry detected"))).toBe(true);
    });

    it("classifies confidence as high when dataset exceeds 12 observations, regulatory certified, and CV <= 0.20", () => {
      // 14 hourly observations with steady gentle rise
      const values = [100, 102, 104, 106, 108, 110, 112, 114, 116, 118, 120, 122, 124, 126];
      const obs = generateSequence(values, 0, 1, {
        methodology: "regulatory_reference_station",
        calibrationState: "regulatory_certified",
      });

      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "6h",
        observations: obs,
      });

      expect(forecast.isEligible).toBe(true);
      expect(forecast.confidenceClassification).toBe("high");
      expect(forecast.confidenceJustification).toContain("High empirical coverage");
    });
  });

  // 3. Weather Influence Analyzer Tests
  describe("3. WeatherInfluenceAnalyzer — Meteorological Context Evaluation", () => {
    it("identifies low wind speed surface stagnation (< 1.5 m/s)", () => {
      const weather = WeatherInfluenceAnalyzer.analyzeWeatherInfluence({
        source: "OpenWeather",
        windSpeedMps: 1.1,
        temperatureCelsius: 16,
      });

      expect(weather).not.toBeNull();
      expect(weather?.meteorologicalContext).toContain("Stagnant surface air: Low wind speed (< 1.5 m/s)");
    });

    it("identifies high humidity secondary aerosol risk (> 75%)", () => {
      const weather = WeatherInfluenceAnalyzer.analyzeWeatherInfluence({
        source: "OpenWeather",
        relativeHumidityPercent: 85,
        windSpeedMps: 2.0,
      });

      expect(weather?.meteorologicalContext).toContain("Elevated relative humidity (85%)");
    });

    it("handles missing variables gracefully without inventing weather data", () => {
      const weather = WeatherInfluenceAnalyzer.analyzeWeatherInfluence({
        source: "Custom Sensor",
        temperatureCelsius: 22,
        // humidity, wind, precip missing!
      });

      expect(weather?.temperatureCelsius).toBe(22);
      expect(weather?.relativeHumidityPercent).toBeNull();
      expect(weather?.windSpeedMps).toBeNull();
      expect(weather?.precipitationMm).toBeNull();
    });

    it("returns null safely when input weather data is null or undefined", () => {
      expect(WeatherInfluenceAnalyzer.analyzeWeatherInfluence(null)).toBeNull();
      expect(WeatherInfluenceAnalyzer.analyzeWeatherInfluence(undefined)).toBeNull();
    });
  });

  // 4. Predictive Risk Engine Tests
  describe("4. PredictiveRiskEngine — Application-Defined Risk Synthesis", () => {
    it("evaluates risk as critical when projected PM2.5 exceeds 120 µg/m³", () => {
      const obs = generateSequence([110, 115, 120, 125, 130]);
      const trend = TrendAnalysisEngine.analyzeTrend(obs);
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "6h",
        observations: obs,
      });

      const risk = PredictiveRiskEngine.assessRisk({
        forecast,
        trend,
        currentObservedValue: 130,
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
      });

      expect(risk.riskClassification).toBe("critical");
      expect(risk.potentialDeteriorationRisk).toBe("imminent");
      expect(risk.explanation).toContain("exceed the severe threshold");
      expect(risk.limitations.some((l) => l.includes("Application-defined predictive risk heuristic"))).toBe(true);
    });

    it("evaluates risk as indeterminate when forecast is suppressed due to insufficient data", () => {
      const obs = generateSequence([100, 110]); // Only 2
      const trend = TrendAnalysisEngine.analyzeTrend(obs);
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "6h",
        observations: obs,
      });

      const risk = PredictiveRiskEngine.assessRisk({
        forecast,
        trend,
        currentObservedValue: 110,
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
      });

      expect(risk.riskClassification).toBe("indeterminate");
      expect(risk.potentialDeteriorationRisk).toBe("indeterminate");
      expect(risk.confidenceClassification).toBe("insufficient_evidence");
      expect(risk.explanation).toContain("cannot be reliably concluded");
    });
  });

  // 5. Predictive Recommendations Engine Tests
  describe("5. PredictiveRecommendationsEngine — Preparedness Protocols", () => {
    it("generates 4 structured preparedness categories for high/critical risk trajectory", () => {
      const obs = generateSequence([110, 115, 120, 125, 130]);
      const trend = TrendAnalysisEngine.analyzeTrend(obs);
      const forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
        horizon: "6h",
        observations: obs,
      });
      const risk = PredictiveRiskEngine.assessRisk({
        forecast,
        trend,
        currentObservedValue: 130,
        locationId: "delhi-anand-vihar",
        geographicReference: "Anand Vihar Reference Point",
      });

      const recs = PredictiveRecommendationsEngine.generateRecommendations({
        forecast,
        risk,
        currentValue: 130,
      });

      expect(recs.length).toBe(4);
      expect(recs.some((r) => r.category === "routine_adjustment" && r.priority === "urgent_precaution")).toBe(true);
      expect(recs.some((r) => r.category === "indoor_air_safeguard" && r.title.includes("HEPA"))).toBe(true);
      expect(recs.some((r) => r.category === "community_vigilance" && r.title.includes("Anti-Burning"))).toBe(true);
      expect(recs.some((r) => r.category === "sensitive_group_precaution" && r.priority === "urgent_precaution")).toBe(true);
      expect(recs.every((r) => r.limitationsNotice.includes("Precautionary preparedness guidance only"))).toBe(true);
    });
  });
});
