import { z } from "zod";
import { MonitoringClassificationSchema, DataFreshnessStatusSchema } from "./community-schema";

export const ActionCategorySchema = z.enum([
  "transportation",
  "household_energy",
  "waste_management",
  "indoor_air",
]);

export const IntendedParticipantGroupSchema = z.enum([
  "individual",
  "rwa",
  "educational_institution",
  "local_community",
  "office_workplace",
]);

export const ActionDifficultySchema = z.enum(["easy", "moderate", "advanced"]);

export const PollutionTierSchema = z.enum([
  "all",
  "low",
  "moderate",
  "high",
  "severe",
]);

export const ResponseTierSchema = z.enum([
  "baseline",
  "preventive_advisory",
  "active_curtailment",
  "emergency_response",
  "unknown",
]);

export const TelemetryConfidenceSchema = z.enum([
  "high",
  "medium",
  "low",
  "none",
]);

export const CampaignStatusSchema = z.enum([
  "planned",
  "ongoing",
  "completed",
  "cancelled",
]);

export const GuidanceReasonSchema = z.enum([
  "measured_telemetry",
  "stale_telemetry_precaution",
  "missing_telemetry_precaution",
]);

export const PollutionResponseClassificationSchema = z.object({
  responseTier: ResponseTierSchema,
  operationalTierDefinition: z.string(),
  isPrecautionaryGuidance: z.boolean(),
  guidanceReason: GuidanceReasonSchema,
  scale: z.enum(["cpcb", "us-epa", "openweather"]),
  aqiValue: z.number().nullable(),
  category: z.string(),
  classification: MonitoringClassificationSchema,
  freshnessStatus: DataFreshnessStatusSchema,
  freshnessAgeMinutes: z.number(),
  confidence: TelemetryConfidenceSchema,
  isOfficialRegulatoryReading: z.boolean(),
  indicativeNotice: z.string(),
  headline: z.string(),
  recommendedCommunityPriorities: z.array(z.string()),
  schoolsGuidance: z.string(),
  rwaGuidance: z.string(),
  workplaceGuidance: z.string(),
  statutoryDisclaimer: z.string(),
});

export const CommunityActionSchema = z.object({
  id: z.string().min(1).max(100),
  category: ActionCategorySchema,
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(1000),
  intendedParticipants: z.array(IntendedParticipantGroupSchema).min(1),
  implementationDifficulty: ActionDifficultySchema,
  estimatedDuration: z.string().min(1).max(100),
  expectedEnvironmentalBenefit: z.string().min(1).max(500),
  exposureReductionRelevance: z.string().min(1).max(500),
  supportingEvidence: z.string().min(1).max(500),
  importantLimitations: z.array(z.string()).min(1),
  applicablePollutionTiers: z.array(PollutionTierSchema).min(1),
  potentialAvoidedKgCO2ePerUnit: z.number().nullable().optional(),
  accountingBoundary: z.string().nullable().optional(),
  calculationAssumptions: z.array(z.string()).optional(),
});

export const GeminiActionPlanRecommendationSchema = z.object({
  actionId: z.string().min(1),
  category: ActionCategorySchema,
  title: z.string().min(1).max(200),
  reason: z.string().min(1).max(500),
  suggestedSequence: z.number().int().min(1).max(20),
  requiredResources: z.array(z.string()).default([]),
  potentialObstacles: z.array(z.string()).default([]),
  expectedParticipation: z.string().min(1).max(300),
  environmentalBenefitDisclosure: z.string().min(1).max(500),
  exposureReductionNotes: z.string().min(1).max(500),
});

export const CommunityActionPlanSchema = z.object({
  locationId: z.string().min(1),
  locationName: z.string().min(1),
  responseClassification: PollutionResponseClassificationSchema,
  summary: z.string().min(1).max(2000),
  recommendedActions: z.array(GeminiActionPlanRecommendationSchema).min(1),
  suggestedSequenceSummary: z.string().min(1).max(1000),
  resourceRequirements: z.array(z.string()).default([]),
  potentialObstacles: z.array(z.string()).default([]),
  expectedParticipationSummary: z.string().min(1).max(1000),
  limitations: z.array(z.string()).min(1),
  isAiGenerated: z.boolean(),
  generatedAt: z.string(),
});

/**
 * Request schema for POST /api/community/action-plan
 */
export const CommunityActionPlanRequestSchema = z.object({
  locationId: z.string().min(1, "Location ID is required.").max(100),
  participantGroup: IntendedParticipantGroupSchema.optional(),
  preferredCategory: ActionCategorySchema.optional(),
  customContext: z
    .string()
    .max(500, "Context notes must not exceed 500 characters.")
    .optional(),
});

/**
 * Request schema for POST /api/community/campaigns (create)
 */
export const CreateCampaignRequestSchema = z.object({
  title: z
    .string()
    .min(3, "Campaign title must be at least 3 characters.")
    .max(100, "Campaign title must not exceed 100 characters."),
  objective: z
    .string()
    .min(5, "Objective must be at least 5 characters.")
    .max(500, "Objective must not exceed 500 characters."),
  targetParticipantGroup: IntendedParticipantGroupSchema,
  selectedActionIds: z
    .array(z.string().min(1))
    .min(1, "At least one community action must be selected.")
    .max(10, "Cannot select more than 10 actions per campaign."),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Start date must be in YYYY-MM-DD format."),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "End date must be in YYYY-MM-DD format."),
  requiredResources: z.array(z.string().max(100)).max(10).optional().default([]),
  locationId: z.string().max(100).optional(),
  notes: z.string().max(500).optional(),
}).refine(
  (data) => {
    return new Date(data.endDate) >= new Date(data.startDate);
  },
  {
    message: "End date must be on or after start date.",
    path: ["endDate"],
  }
);

/**
 * Request schema for PATCH /api/community/campaigns (status update)
 */
export const UpdateCampaignStatusSchema = z.object({
  id: z.string().min(1, "Campaign ID is required."),
  status: CampaignStatusSchema,
  notes: z.string().max(500).optional(),
});
