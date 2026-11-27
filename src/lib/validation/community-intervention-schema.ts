import { z } from "zod";

const DateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must follow YYYY-MM-DD format");

export const InterventionCategorySchema = z.enum([
  "low_emission_transportation",
  "community_energy_conservation",
  "waste_reduction_and_segregation",
  "indoor_air_quality_improvement",
  "green_space_and_vegetation",
  "pollution_awareness_activities",
]);

export const InterventionStatusSchema = z.enum([
  "planned",
  "active",
  "completed",
  "cancelled",
]);

export const CreateInterventionSchema = z
  .object({
    campaignId: z.string().min(1, "Campaign ID is required"),
    communityId: z.string().min(1, "Community ID is required").optional(),
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
    description: z.string().trim().min(5, "Description must be at least 5 characters").max(1000),
    category: InterventionCategorySchema,
    environmentalObjective: z.string().trim().min(5, "Objective must be at least 5 characters").max(500),
    geographicScope: z.string().trim().min(2, "Geographic scope must be at least 2 characters").max(150),
    plannedStartDate: DateStringSchema,
    plannedEndDate: DateStringSchema,
    actualStartDate: DateStringSchema.nullable().optional(),
    actualEndDate: DateStringSchema.nullable().optional(),
    status: InterventionStatusSchema.optional().default("planned"),
    expectedOutcomeIndicators: z
      .array(z.string().trim().min(1).max(100))
      .min(1, "At least one expected outcome indicator is required")
      .max(10),
  })
  .refine((data) => data.plannedEndDate >= data.plannedStartDate, {
    message: "Planned end date must be on or after planned start date",
    path: ["plannedEndDate"],
  });

export type CreateInterventionInput = z.infer<typeof CreateInterventionSchema>;

export const UpdateInterventionSchema = z.object({
  status: InterventionStatusSchema.optional(),
  title: z.string().trim().min(3).max(120).optional(),
  description: z.string().trim().min(5).max(1000).optional(),
  environmentalObjective: z.string().trim().min(5).max(500).optional(),
  geographicScope: z.string().trim().min(2).max(150).optional(),
  actualStartDate: DateStringSchema.nullable().optional(),
  actualEndDate: DateStringSchema.nullable().optional(),
  expectedOutcomeIndicators: z.array(z.string().trim().min(1).max(100)).max(10).optional(),
});

export type UpdateInterventionInput = z.infer<typeof UpdateInterventionSchema>;

export const ObservationPeriodTypeSchema = z.enum([
  "baseline",
  "during_intervention",
  "post_intervention",
  "follow_up",
]);

export const MeasurementScaleSchema = z.enum([
  "cpcb_naqi",
  "us_epa_aqi",
  "openweather_index",
  "raw_concentration",
]);

export const MeasurementMethodologySchema = z.enum([
  "regulatory_reference_station",
  "indicative_low_cost_sensor",
  "numerical_atmospheric_model",
  "manual_self_reported",
]);

export const DataFreshnessSchema = z.enum(["fresh", "stale", "historical"]);

export const ObservationVerificationStatusSchema = z.enum([
  "self_reported",
  "organizer_recorded",
  "official_feed",
  "independently_verified",
]);

export const RecordObservationSchema = z.object({
  interventionId: z.string().min(1).optional(),
  periodType: ObservationPeriodTypeSchema,
  observationTimestamp: z.string().datetime({ message: "Timestamp must follow valid ISO 8601 format" }),
  geographicReference: z.string().trim().min(2, "Geographic reference must be at least 2 characters").max(150),
  providerName: z.string().trim().min(2, "Provider name must be at least 2 characters").max(100),
  providerMeasurementId: z.string().trim().max(100).nullable().optional(),
  pollutant: z.string().trim().min(1, "Pollutant / indicator is required").max(50),
  originalValue: z.number().finite("Observation value must be finite").min(0, "Observation value must be non-negative"),
  originalUnit: z.string().trim().min(1, "Unit is required").max(30),
  originalScale: MeasurementScaleSchema,
  methodology: MeasurementMethodologySchema,
  calibrationState: z.string().trim().max(100).nullable().optional(),
  averagingInterval: z.string().trim().max(50).nullable().optional(),
  dataFreshness: DataFreshnessSchema.optional().default("historical"),
  sourceAttribution: z.string().trim().min(2, "Source attribution is required").max(200),
  verificationStatus: ObservationVerificationStatusSchema.optional().default("self_reported"),
});

export type RecordObservationInput = z.infer<typeof RecordObservationSchema>;

export const CorrectObservationSchema = z.object({
  originalValue: z.number().finite().min(0),
  correctionReason: z.string().trim().min(5, "Correction reason must be at least 5 characters").max(500),
});

export type CorrectObservationInput = z.infer<typeof CorrectObservationSchema>;

export const RunEvaluationSchema = z.object({
  pollutant: z.string().trim().max(50).optional(),
  comparisonMethodology: z.string().trim().max(100).optional(),
  baselineObservationIds: z.array(z.string().min(1)).max(100).optional(),
  followUpObservationIds: z.array(z.string().min(1)).max(100).optional(),
});

export type RunEvaluationInput = z.infer<typeof RunEvaluationSchema>;
