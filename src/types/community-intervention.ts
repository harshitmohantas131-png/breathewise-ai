/**
 * BreatheWiseAI — Level 9.0 Community Intervention Outcome Intelligence Types
 */

export type InterventionCategory =
  | "low_emission_transportation"
  | "community_energy_conservation"
  | "waste_reduction_and_segregation"
  | "indoor_air_quality_improvement"
  | "green_space_and_vegetation"
  | "pollution_awareness_activities";

export type InterventionStatus = "planned" | "active" | "completed" | "cancelled";

export const APPLICATION_DEFINED_CHANGE_TOLERANCE_PERCENT = 5.0;

export const TOLERANCE_INTERPRETATION_DISCLOSURE =
  "Advisory: A ±5.0% change tolerance band is an application-defined operational threshold used for descriptive reporting. It is not a scientifically proven boundary filtering out atmospheric or meteorological background noise in urban airsheds.";

export interface CommunityIntervention {
  id: string;
  campaignId: string;
  communityId: string;
  title: string;
  description: string;
  category: InterventionCategory;
  environmentalObjective: string;
  geographicScope: string;
  plannedStartDate: string; // YYYY-MM-DD
  plannedEndDate: string; // YYYY-MM-DD
  actualStartDate: string | null;
  actualEndDate: string | null;
  status: InterventionStatus;
  expectedOutcomeIndicators: string[];
  isDemo?: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ObservationPeriodType =
  | "baseline"
  | "during_intervention"
  | "post_intervention"
  | "follow_up";

export type MeasurementScale =
  | "cpcb_naqi"
  | "us_epa_aqi"
  | "openweather_index"
  | "raw_concentration";

export type MeasurementMethodology =
  | "regulatory_reference_station"
  | "indicative_low_cost_sensor"
  | "numerical_atmospheric_model"
  | "manual_self_reported";

export type DataFreshness = "fresh" | "stale" | "historical";

export type ObservationVerificationStatus =
  | "self_reported"
  | "organizer_recorded"
  | "official_feed"
  | "independently_verified";

export interface EnvironmentalObservation {
  id: string;
  interventionId: string;
  communityId: string;
  periodType: ObservationPeriodType;
  observationTimestamp: string; // ISO 8601
  geographicReference: string;
  providerName: string;
  providerMeasurementId: string | null;
  pollutant: string; // "pm25" | "pm10" | "aqi" | "no2" | "so2" | "co" | "o3"
  originalValue: number;
  originalUnit: string; // "ug/m3" | "index_points" | "index_tier_1_5" | "ppm" | "ppb"
  originalScale: MeasurementScale;
  methodology: MeasurementMethodology;
  calibrationState?: string | null;
  averagingInterval: string | null; // e.g. "1_hour", "24_hour", "instantaneous"
  dataFreshness: DataFreshness;
  sourceAttribution: string;
  verificationStatus: ObservationVerificationStatus;
  recordedBy: string;
  isCorrection: boolean;
  originalRecordId: string | null;
  correctionReason: string | null;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type EvaluationStatus =
  | "insufficient_data"
  | "non_comparable"
  | "observed_improvement"
  | "no_clear_change"
  | "observed_worsening";

export type DirectionalChange = "improved" | "similar" | "worsened" | "inconclusive";

export type EvidenceQuality = "high" | "moderate" | "low" | "insufficient";

export interface ComparabilityCheckResult {
  isComparable: boolean;
  reasons: string[];
}

export interface ObservationSummary {
  count: number;
  mean?: number | null;
  meanValue: number | null;
  minValue: number | null;
  maxValue: number | null;
  unit: string;
  scale: MeasurementScale;
  methodology: MeasurementMethodology;
  calibrationState?: string | null;
  periodType: ObservationPeriodType;
  earliestTimestamp: string | null;
  latestTimestamp: string | null;
}

export interface NumericalDelta {
  absoluteChange: number | null; // followUp - baseline
  percentageChange: number | null; // suppressed for ordinal index
  unit: string;
  isOrdinalScale: boolean;
}

export interface InterventionOutcomeAssessment {
  id: string;
  interventionId: string;
  communityId: string;
  baselineObservationIds: string[];
  followUpObservationIds: string[];
  comparisonMethodology: string;
  isComparable: boolean;
  comparabilityReasons: string[];
  evaluationStatus: EvaluationStatus;
  baselineSummary: ObservationSummary | null;
  followUpSummary: ObservationSummary | null;
  numericalDelta: NumericalDelta | null;
  directionalChange: DirectionalChange;
  evidenceQuality: EvidenceQuality;
  missingDataExplanation: string | null;
  confoundingFactors: string[];
  causalityDisclaimer: string;
  changeInterpretationMethodology?: string;
  changeTolerancePercentage?: number;
  statisticalInterpretation?: string;
  isDemo?: boolean;
  evaluatedBy: string;
  createdAt: string;
}

export interface InterventionOverviewStats {
  totalInterventions: number;
  plannedInterventions: number;
  activeInterventions: number;
  completedInterventions: number;
  awaitingEvaluation: number;
}

export interface OutcomeOverviewStats {
  totalBaselineObservations: number;
  totalFollowUpObservations: number;
  totalEvaluatedInterventions: number;
  observedImprovementCount: number;
  noClearChangeCount: number;
  observedWorseningCount: number;
  insufficientEvidenceCount: number;
}

export interface CommunityRecommendation {
  id?: string;
  interventionId?: string;
  category?: InterventionCategory;
  evaluationStatus?: EvaluationStatus;
  status: EvaluationStatus;
  evidenceQuality: EvidenceQuality;
  actionTitle: string;
  headline?: string;
  guidance: string;
  summary?: string;
  nextSteps: string[];
  actionItems: string[];
  causalityNote: string;
  scientificCaution?: string;
  suggestedNextInterventions?: string[];
}
