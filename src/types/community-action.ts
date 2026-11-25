import { AQIScale } from "./aqi";
import { DataFreshnessStatus, MonitoringClassification } from "./community";

/**
 * High-level categories for community pollution-response and sustainable mitigation actions.
 */
export type ActionCategory =
  | "transportation"
  | "household_energy"
  | "waste_management"
  | "indoor_air";

/**
 * Stakeholder groups who can coordinate or adopt the recommended actions.
 */
export type IntendedParticipantGroup =
  | "individual"
  | "rwa"                    // Resident Welfare Association
  | "educational_institution"// Schools, universities, daycares
  | "local_community"        // Neighborhood blocks, markets, citizen groups
  | "office_workplace";      // Commercial complexes, offices, co-working spaces

/**
 * Operational difficulty level required for implementing an action.
 */
export type ActionDifficulty = "easy" | "moderate" | "advanced";

/**
 * Atmospheric severity tier matching environmental conditions.
 */
export type PollutionTier = "all" | "low" | "moderate" | "high" | "severe";

/**
 * Escalation level for deterministic community pollution response.
 */
export type ResponseTier =
  | "baseline"             // Good / Clean
  | "preventive_advisory"  // Moderate / Satisfactory / Fair
  | "active_curtailment"   // Poor / Unhealthy
  | "emergency_response"   // Very Poor / Severe / Hazardous
  | "unknown";             // Missing or corrupted telemetry

/**
 * Confidence level of the classification based on telemetry freshness and availability.
 */
export type TelemetryConfidence = "high" | "medium" | "low" | "none";

/**
 * Deterministic community response classification derived from telemetry.
 */
export interface PollutionResponseClassification {
  responseTier: ResponseTier;
  scale: AQIScale;
  aqiValue: number | null;
  category: string;
  classification: MonitoringClassification;
  freshnessStatus: DataFreshnessStatus;
  freshnessAgeMinutes: number;
  confidence: TelemetryConfidence;
  isOfficialRegulatoryReading: boolean;
  indicativeNotice: string;
  headline: string;
  recommendedCommunityPriorities: string[];
  schoolsGuidance: string;
  rwaGuidance: string;
  workplaceGuidance: string;
  statutoryDisclaimer: string;
}

/**
 * Curated, science-grounded community action definition.
 */
export interface CommunityAction {
  id: string;
  category: ActionCategory;
  title: string;
  description: string;
  intendedParticipants: IntendedParticipantGroup[];
  implementationDifficulty: ActionDifficulty;
  estimatedDuration: string;
  expectedEnvironmentalBenefit: string;
  exposureReductionRelevance: string;
  supportingEvidence: string;
  importantLimitations: string[];
  applicablePollutionTiers: PollutionTier[];
  potentialAvoidedKgCO2ePerUnit?: number | null;
  accountingBoundary?: string | null;
  calculationAssumptions?: string[];
}

/**
 * Structured recommendation item produced by the Gemini Community Advisor.
 */
export interface GeminiActionPlanRecommendation {
  actionId: string;
  category: ActionCategory;
  title: string;
  reason: string;
  suggestedSequence: number;
  requiredResources: string[];
  potentialObstacles: string[];
  expectedParticipation: string;
  environmentalBenefitDisclosure: string;
  exposureReductionNotes: string;
}

/**
 * Complete community action plan synthesized by Gemini or deterministic fallback.
 */
export interface CommunityActionPlan {
  locationId: string;
  locationName: string;
  responseClassification: PollutionResponseClassification;
  summary: string;
  recommendedActions: GeminiActionPlanRecommendation[];
  suggestedSequenceSummary: string;
  resourceRequirements: string[];
  potentialObstacles: string[];
  expectedParticipationSummary: string;
  limitations: string[];
  isAiGenerated: boolean;
  generatedAt: string;
}

/**
 * Life-cycle status for local community campaigns.
 */
export type CampaignStatus = "planned" | "ongoing" | "completed" | "cancelled";

/**
 * Environmental impact estimation for a community campaign.
 */
export interface CampaignImpactEstimate {
  potentialAvoidedKgCO2e: number | null;
  accountingBoundary: string | null;
  calculationAssumptions: string[];
  isIndependentlyVerified: false; // STRICT: Always false; community participation is never independently verified impact!
}

/**
 * Lightweight local community campaign entity.
 */
export interface CommunityCampaign {
  id: string;
  title: string;
  objective: string;
  targetParticipantGroup: IntendedParticipantGroup;
  selectedActionIds: string[];
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  requiredResources: string[];
  status: CampaignStatus;
  locationId?: string;
  notes?: string;
  estimatedImpact?: CampaignImpactEstimate;
  createdAt: string;
  updatedAt: string;
}
