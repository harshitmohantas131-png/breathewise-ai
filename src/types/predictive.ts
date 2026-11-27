/**
 * Predictive Air Quality & Risk Intelligence Types (Level 10.0)
 *
 * SCIENTIFIC INTEGRITY & EVIDENCE BOUNDARY:
 * - Observed trends reflect historical and recent measurements only.
 * - Trend classifications are NOT forecasts; they describe past trajectory.
 * - Predictive estimates are deterministic baseline projections generated ONLY
 *   when observational coverage, temporal continuity, and methodology criteria are satisfied.
 * - Confidence classifications reflect empirical evidence quality, NOT calibrated probabilities.
 * - Weather influence is evaluated as contextual association, NEVER as verified causality.
 */

export type TrendClassification =
  | "increasing"
  | "decreasing"
  | "stable"
  | "volatile"
  | "insufficient_data";

export type PredictionConfidence =
  | "high"
  | "moderate"
  | "low"
  | "insufficient_evidence";

export type PredictionHorizon = "6h" | "12h" | "24h";

export type PredictiveRiskClassification =
  | "low"
  | "moderate"
  | "high"
  | "critical"
  | "indeterminate";

export type DeteriorationRisk =
  | "unlikely"
  | "possible"
  | "likely"
  | "imminent"
  | "indeterminate";

export interface WeatherInfluenceData {
  source: string;
  freshness: "fresh" | "stale" | "historical";
  temperatureCelsius?: number | null;
  relativeHumidityPercent?: number | null;
  windSpeedMps?: number | null;
  windDirectionDegrees?: number | null;
  precipitationMm?: number | null;
  meteorologicalContext?: string | null;
  recordedAt: string;
}

export interface ObservationDataPoint {
  id: string;
  timestamp: string; // ISO 8601
  value: number;
  unit: string;
  pollutant: string;
  scale: string;
  methodology: string;
  calibrationState?: string | null;
  dataFreshness: "fresh" | "stale" | "historical";
  geographicReference: string;
}

export interface TrendAnalysisResult {
  pollutant: string;
  unit: string;
  geographicReference: string;
  trend: TrendClassification;
  observationCount: number;
  timeWindowHours: number;
  earliestTimestamp: string | null;
  latestTimestamp: string | null;
  meanValue: number | null;
  medianValue: number | null;
  minValue: number | null;
  maxValue: number | null;
  changeRatePerHour: number | null;
  relativeChangePercent: number | null;
  variance: number | null;
  volatilityIndex: number | null;
  dataQualityNotes: string[];
  explanation: string;
  limitations: string[];
}

export interface InputObservationSnapshot {
  observationIds: string[];
  timestamps: string[];
  values: number[];
  unit: string;
  pollutant: string;
  methodology: string;
  calibrationState?: string | null;
  geographicReference: string;
}

export interface PredictiveForecast {
  id: string;
  locationId: string;
  geographicReference: string;
  pollutant: string;
  unit: string;
  predictionHorizon: PredictionHorizon;
  horizonHours: number;
  generationTimestamp: string;
  targetTimestamp: string;
  inputObservationIds: string[];
  inputSnapshot: InputObservationSnapshot;
  methodology: string;
  methodologyVersion: string;
  isEligible: boolean;
  predictedValue: number | null;
  baselineValue: number | null;
  predictedChangePercent: number | null;
  trendClassification: TrendClassification;
  confidenceClassification: PredictionConfidence;
  confidenceJustification: string;
  weatherInfluence: WeatherInfluenceData | null;
  weatherAssociationNote: string | null;
  limitations: string[];
  warnings: string[];
  isDemo?: boolean;
  createdBy: string;
  createdAt: string;
}

export interface PredictiveRiskAssessment {
  id: string;
  forecastId: string | null;
  locationId: string;
  geographicReference: string;
  assessmentTimestamp: string;
  targetHorizon: PredictionHorizon;
  targetTimestamp: string;
  riskClassification: PredictiveRiskClassification;
  currentObservedCondition: string;
  historicalTrendSummary: string;
  projectedConditionSummary: string;
  potentialDeteriorationRisk: DeteriorationRisk;
  confidenceClassification: PredictionConfidence;
  methodology: string;
  explanation: string;
  limitations: string[];
  isDemo?: boolean;
  assessedBy: string;
  createdAt: string;
}

export interface PredictiveRecommendation {
  id: string;
  assessmentId?: string | null;
  forecastId?: string | null;
  category:
    | "routine_adjustment"
    | "indoor_air_safeguard"
    | "community_vigilance"
    | "sensitive_group_precaution";
  priority: "advisory" | "caution" | "urgent_precaution";
  title: string;
  actionableGuidance: string[];
  targetAudience: string;
  rationale: string;
  limitationsNotice: string;
}

export interface PredictiveIntelligenceBundle {
  locationId: string;
  geographicReference: string;
  pollutant: string;
  horizon: PredictionHorizon;
  currentObserved: {
    value: number;
    unit: string;
    timestamp: string;
    dataFreshness: string;
    methodology: string;
  } | null;
  trendAnalysis: TrendAnalysisResult;
  forecast: PredictiveForecast | null;
  riskAssessment: PredictiveRiskAssessment | null;
  recommendations: PredictiveRecommendation[];
  weatherContext: WeatherInfluenceData | null;
  disclaimers: string[];
}
