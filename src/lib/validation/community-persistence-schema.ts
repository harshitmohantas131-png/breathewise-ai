import { z } from "zod";

/**
 * Community roles allowed in BreatheWiseAI.
 */
export const CommunityRoleSchema = z.enum(["owner", "organizer", "contributor", "viewer"]);

/**
 * Activity lifecycle statuses.
 */
export const ActivityStatusSchema = z.enum(["planned", "ongoing", "completed", "cancelled"]);

/**
 * Verification statuses for participation records.
 */
export const ParticipationVerificationStatusSchema = z.enum([
  "self_reported",
  "organizer_recorded",
  "independently_verified",
]);

/**
 * Client-assignable verification statuses.
 * STRICT: Clients cannot assign 'independently_verified'; independent verification
 * requires documented evidence and an authorized server-side audit workflow.
 */
export const ClientParticipationVerificationStatusSchema = z.enum([
  "self_reported",
  "organizer_recorded",
]);

/**
 * Date string format YYYY-MM-DD.
 */
const DateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must follow YYYY-MM-DD format");

/**
 * Schema for creating a persistent community campaign.
 */
export const CreatePersistentCampaignSchema = z
  .object({
    communityId: z.string().min(1, "Community ID is required"),
    title: z.string().trim().min(5, "Title must be at least 5 characters").max(120),
    objective: z.string().trim().min(10, "Objective must be at least 10 characters").max(500),
    targetParticipantGroup: z.enum([
      "individual",
      "rwa",
      "educational_institution",
      "local_community",
      "office_workplace",
    ]),
    selectedActionIds: z
      .array(z.string().min(1))
      .min(1, "At least one community action must be selected")
      .max(10, "At most 10 actions may be selected"),
    startDate: DateStringSchema,
    endDate: DateStringSchema,
    requiredResources: z.array(z.string().trim().min(1).max(100)).max(20).optional().default([]),
    locationId: z.string().max(80).optional(),
    isPublic: z.boolean().optional().default(true),
    notes: z.string().trim().max(1000).optional(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export type CreatePersistentCampaignInput = z.infer<typeof CreatePersistentCampaignSchema>;

/**
 * Schema for updating campaign status and notes.
 */
export const UpdatePersistentCampaignSchema = z.object({
  status: z.enum(["planned", "ongoing", "completed", "cancelled"]),
  notes: z.string().trim().max(1000).optional(),
});

export type UpdatePersistentCampaignInput = z.infer<typeof UpdatePersistentCampaignSchema>;

/**
 * Schema for creating a campaign activity.
 */
export const CreateActivitySchema = z
  .object({
    campaignId: z.string().min(1, "Campaign ID is required"),
    communityActionId: z.string().min(1, "Action ID is required"),
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
    description: z.string().trim().min(5, "Description must be at least 5 characters").max(500),
    assignedRole: z.string().trim().min(2, "Assigned role must be at least 2 characters").max(60),
    startDate: DateStringSchema,
    endDate: DateStringSchema,
    targetParticipationCount: z.number().int().positive().max(100000).nullable().optional(),
    locationDescription: z.string().trim().max(150).nullable().optional(),
    resourceRequirements: z.array(z.string().trim().min(1).max(100)).max(20).optional().default([]),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export type CreateActivityInput = z.infer<typeof CreateActivitySchema>;

/**
 * Schema for updating an activity.
 */
export const UpdateActivitySchema = z.object({
  status: ActivityStatusSchema.optional(),
  title: z.string().trim().min(3).max(120).optional(),
  description: z.string().trim().min(5).max(500).optional(),
  assignedRole: z.string().trim().min(2).max(60).optional(),
  locationDescription: z.string().trim().max(150).nullable().optional(),
  targetParticipationCount: z.number().int().positive().max(100000).nullable().optional(),
});

export type UpdateActivityInput = z.infer<typeof UpdateActivitySchema>;

/**
 * Schema for recording voluntary community participation.
 */
export const RecordParticipationSchema = z.object({
  activityId: z.string().min(1, "Activity ID is required"),
  campaignId: z.string().min(1, "Campaign ID is required"),
  contributorName: z.string().trim().min(2, "Contributor name is required").max(80),
  contributionType: z.string().trim().min(2, "Contribution type is required").max(60),
  quantity: z.number().positive("Quantity must be positive").max(100000).nullable().optional(),
  unit: z.string().trim().max(20).nullable().optional(),
  verificationStatus: ClientParticipationVerificationStatusSchema.default("self_reported"),
  notes: z.string().trim().max(500).nullable().optional(),
});

export type RecordParticipationInput = z.infer<typeof RecordParticipationSchema>;

/**
 * Schema for correcting an existing participation record.
 */
export const CorrectParticipationSchema = z.object({
  quantity: z.number().positive().max(100000).nullable().optional(),
  unit: z.string().trim().max(20).nullable().optional(),
  correctionReason: z.string().trim().min(5, "Correction reason is required").max(300),
});

export type CorrectParticipationInput = z.infer<typeof CorrectParticipationSchema>;

/**
 * Schema for assigning or updating community membership role.
 */
export const AssignMembershipRoleSchema = z.object({
  communityId: z.string().min(1, "Community ID is required"),
  userId: z.string().min(1, "User ID is required"),
  role: CommunityRoleSchema,
});

export type AssignMembershipRoleInput = z.infer<typeof AssignMembershipRoleSchema>;

/**
 * Schema for login request.
 */
export const LoginRequestSchema = z.object({
  email: z.string().email("Valid email required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  demoPersona: z.enum(["owner", "organizer", "contributor", "viewer"]).optional(),
});

export type LoginRequestInput = z.infer<typeof LoginRequestSchema>;
