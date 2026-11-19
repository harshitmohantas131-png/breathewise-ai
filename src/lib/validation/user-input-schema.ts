import { z } from "zod";

export * from "./assistant-schema";

export const AssistantMessageSchema = z.object({
  message: z.string().min(1, "Message cannot be empty").max(2000, "Message exceeds 2000 characters"),
  context: z
    .object({
      currentAQI: z.number().optional(),
      locationName: z.string().optional(),
      hasSensitiveMembers: z.boolean().optional(),
    })
    .optional(),
});

export const RoutinePreferenceSchema = z.object({
  commuteMode: z.enum(["transit", "cycling", "walking", "electric_vehicle", "ice_vehicle"]),
  commuteDistanceKm: z.number().nonnegative().max(200),
  outdoorWorkoutPreference: z.boolean().default(false),
  hasAsthmaOrRespiratoryCondition: z.boolean().default(false),
});

export const IndoorAirProfileSchema = z.object({
  roomSizeSqMeters: z.number().positive().max(500),
  hasHEPAFilter: z.boolean().default(false),
  windowInsulation: z.enum(["sealed", "moderate", "drafty"]),
  occupantsCount: z.number().int().positive().max(50),
});

export type AssistantMessageInput = z.infer<typeof AssistantMessageSchema>;
export type RoutinePreferenceInput = z.infer<typeof RoutinePreferenceSchema>;
export type IndoorAirProfileInput = z.infer<typeof IndoorAirProfileSchema>;

