/**
 * Predictive Air Quality & Risk Intelligence Types (Level 10.0.1 Audited)
 *
 * SCIENTIFIC INTEGRITY & EVIDENCE BOUNDARY:
 * - Observed trends reflect historical and recent measurements only.
 * - Trend classifications are NOT forecasts; they describe past trajectory.
 * - Predictive estimates are deterministic baseline projections generated ONLY
 *   when observational coverage, temporal continuity, and methodology criteria are satisfied.
 * - Damping factors are application-defined heuristic parameters, NOT physical laws.
 * - Confidence classifications reflect empirical evidence quality, NOT calibrated probabilities.
 * - Weather influence is evaluated as contextual association, NEVER as verified causality.
 * - Inversion risk requires vertical atmospheric sounding data before confirmation.
 * - CPCB sub-index breakpoints evaluate single pollutant concentrations, NOT official composite AQI.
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

export type StagnationPotential =
  | "low"
  | "moderate"
  | "high"
  | "indeterminate";

export type AtmosphericStability =
  | "unstable"
  | "neutral"
  | "stable"
  | "indeterminate";

export type InversionEvidenceStatus =
  | "confirmed"
  | "unconfirmed_risk_only"
  | "no_evidence"
  | "inversion_unlikely";

export type WetScavengingPotential =
  | "none"
  | "low"
  | "moderate"
  | "high"
  | "indeterminate";

export type ValidationStatus =
  | "insufficient_validation_data"
  | "exploratory_metrics"
  | "validation_data_available"
  | "performance_evaluated";

/**
 * CPCB Averaging Period Eligibility Status
 * Represents application-evaluated compliance with published CPCB NAQI criteria.
 * Note: Internal enum values such as 'official_cpcb_subindex_eligible' are retained
 * for backward-compatible schema contracts and signify that the observation cohort satisfies
 * published statutory completeness (>= 16h) and application QC (>= 18h) criteria.
 * This represents algorithmic criteria evaluation only; not official government certification,
 * accreditation, or endorsement by the Central Pollution Control Board.
 */
export type CPCBAveragingStatus =
  | "eligible_24h_average"
  | "official_cpcb_subindex_eligible"
  | "ineligible_short_term"
  | "ineligible_short_term_projection"
  | "ineligible_insufficient_coverage"
  | "ineligible_incompatible_period"
  | "illustrative_benchmark_comparison";

/**
 * CPCB Regulatory Classification Status
 * Explicit status hierarchy separating observed compliant cohorts from illustrative projections.
 * - "official_cpcb_subindex_eligible": Application-evaluated criteria compliance (>= 16h CPCB statutory,
 *   >= 18h application QC). Does not imply government certification or accreditation.
 * - "ineligible_short_term_projection": Short-term reading/projection ineligible for 24h averaging.
 * - "ineligible_insufficient_coverage": Coverage below minimum thresholds.
 * - "illustrative_benchmark_comparison": Damped trajectory projection evaluated for illustrative comparison.
 */
export type CPCBRegulatoryClassificationStatus =
  | "official_cpcb_subindex_eligible"
  | "ineligible_short_term_projection"
  | "ineligible_insufficient_coverage"
  | "illustrative_benchmark_comparison";

export type AveragingPeriodType =
  | "observed_24h_average"
  | "projected_24h_average"
  | "instantaneous"
  | "short_term";

export interface WeatherInfluenceData {
  source: string;
  freshness: "fresh" | "stale" | "historical";
  temperatureCelsius?: number | null;
  relativeHumidityPercent?: number | null;
  windSpeedMps?: number | null;
  windDirectionDegrees?: number | null;
  precipitationMm?: number | null;
  stagnationPotential?: StagnationPotential;
  stabilityClassification?: AtmosphericStability;
  inversionEvidenceStatus?: InversionEvidenceStatus;
  verticalSoundingAvailable?: boolean;
  wetScavengingPotential?: WetScavengingPotential;
  missingVariables?: string[];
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
  averagingPeriod?: string;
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

export interface IllustrativeUncertaintyRange {
  rangeMin: number;
  rangeMax: number;
  halfWidth: number;
  isCalibrated: false;
  calibrationStatus: "uncalibrated_heuristic";
  methodologyDescription: string;
  disclaimer: string;
}

export interface DampingSensitivityOption {
  dampingFactor: number;
  dampingLabel: string;
  projectedDelta: number;
  projectedValue: number;
  isHeuristicParameter: true;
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
  averagingPeriod?: string;
  is24HourAverage?: boolean;
  cpcbEligibilityStatus?: string;
  cpcbEligibilityJustification?: string;
  observed24HourAverage?: {
    value: number;
    sampleCount: number;
    coveragePercent: number;
    isEligible: boolean;
  } | null;
  projected24HourAverage?: {
    value: number;
    sampleCount: number;
    coveragePercent: number;
    isEligible: boolean;
    calculationMethod: string;
  } | null;
  isEligible: boolean;
  predictedValue: number | null;
  baselineValue: number | null;
  predictedChangePercent: number | null;
  trendClassification: TrendClassification;
  confidenceClassification: PredictionConfidence;
  confidenceJustification: string;
  uncertaintyRange?: IllustrativeUncertaintyRange | null;
  dampingSensitivity?: DampingSensitivityOption[];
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
  observedAveragingPeriod?: string;
  projectedAveragingPeriod?: string;
  cpcbAveragingEligibility?: {
    isEligible: boolean;
    status: string;
    explanation: string;
  };
  riskClassification: PredictiveRiskClassification;
  currentObservedCondition: string;
  observedCPCBPM25Category?: string;
  observedUSEPAPM25Category?: string;
  historicalTrendSummary: string;
  projectedConditionSummary: string;
  projectedCPCBPM25Category?: string;
  projectedUSEPAPM25Category?: string;
  potentialDeteriorationRisk: DeteriorationRisk;
  confidenceClassification: PredictionConfidence;
  methodology: string;
  benchmarkCitation?: string;
  singlePollutantDisclaimer?: string;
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
    cpcbPM25Category?: string;
    epaPM25Category?: string;
  } | null;
  trendAnalysis: TrendAnalysisResult;
  forecast: PredictiveForecast | null;
  riskAssessment: PredictiveRiskAssessment | null;
  recommendations: PredictiveRecommendation[];
  weatherContext: WeatherInfluenceData | null;
  disclaimers: string[];
}

// Backtesting Types
export interface BacktestEvaluationWindow {
  windowIndex: number;
  evaluationTimestamp: string;
  targetTimestamp: string;
  horizon: PredictionHorizon;
  predictedValue: number | null;
  actualValue: number | null;
  absoluteError: number | null;
  isEligible: boolean;
  hasActualObservation: boolean;
  exclusionReason?: string | null;
}

export interface PersistenceComparison {
  persistenceMAE: number | null;
  persistenceRMSE: number | null;
  modelVsPersistence:
    | "outperforms_persistence"
    | "underperforms_persistence"
    | "comparable_to_persistence"
    | "insufficient_data";
  skillScorePercent: number | null;
  explanation: string;
}

export interface BacktestMetrics {
  pairedSampleCount: number;
  meanAbsoluteError: number | null;
  rootMeanSquareError: number | null;
  meanBiasError: number | null;
  validationStatus: ValidationStatus;
  validationStatusDescription: string;
  hasSufficientValidationData: boolean;
  isPerformanceEvaluated: boolean;
  insufficientDataReason?: string | null;
  persistenceComparison?: PersistenceComparison | null;
}

export interface HistoricalBacktestReport {
  locationId: string;
  geographicReference: string;
  pollutant: string;
  horizon: PredictionHorizon;
  averagingPeriod: string;
  monitoringStation: string;
  validationType: "retrospective_backtesting";
  validationStatus: ValidationStatus;
  validationStatusDescription: string;
  observationSource: string;
  measurementMethodology: string;
  totalWindowsEvaluated: number;
  eligibleForecastCount: number;
  pairedSampleCount: number;
  missingTargetCount: number;
  excludedSamplesCount: number;
  validationWindow: {
    startTimestamp: string | null;
    endTimestamp: string | null;
    durationHours: number;
  };
  samplingCadenceMinutes: number;
  cadenceToleranceMinutes: number;
  cadenceToleranceJustification: string;
  matchingPolicy: string;
  matchingPolicyLimitations?: string;
  duplicateTargetPolicy: string;
  unmatchedTargetPolicy: string;
  tieBreakingPolicy: string;
  metrics: BacktestMetrics;
  persistenceComparison?: PersistenceComparison | null;
  windows: BacktestEvaluationWindow[];
  provenanceDisclaimer: string;
  executedAt: string;
}
