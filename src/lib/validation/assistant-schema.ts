import { z } from "zod";

/**
 * Zod schema for validating Gemini's structured response.
 * Follows the Level 2 contract strictly:
 * - message: Main natural-language answer
 * - summary: Short summary of the pollution situation
 * - recommendations: Practical actions
 * - indoorGuidance: Relevant indoor protection advice
 * - outdoorGuidance: Relevant outdoor activity advice
 * - limitations: Important data or scientific limitations
 * - followUpQuestions: Suggested questions users may ask next
 */
export const StructuredAssistantResponseSchema = z.object({
  message: z.string().min(1, "Main message cannot be empty"),
  summary: z.string().min(1, "Summary cannot be empty"),
  recommendations: z
    .array(z.string().min(1))
    .min(1, "At least one actionable recommendation must be provided"),
  indoorGuidance: z.array(z.string()).default([]),
  outdoorGuidance: z.array(z.string()).default([]),
  limitations: z.array(z.string()).default([]),
  followUpQuestions: z.array(z.string()).default([]),
});

export type StructuredAssistantResponseOutput = z.infer<
  typeof StructuredAssistantResponseSchema
>;

/**
 * Optional user preferences for personalized, privacy-conscious advice.
 */
export const UserPreferencesSchema = z.object({
  householdType: z
    .enum(["individual", "family", "elderly_household"])
    .optional(),
  outdoorActivityFrequency: z.enum(["daily", "occasional", "rare"]).optional(),
  commuteMode: z
    .enum(["walking", "cycling", "public_transport", "car"])
    .optional(),
  generalPreferences: z
    .string()
    .max(200, "General preferences cannot exceed 200 characters")
    .optional(),
});

/**
 * Schema for a single turn in conversation history.
 */
export const HistoryTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z
    .string()
    .min(1, "History message content cannot be empty")
    .max(2000, "History message content exceeds 2000 characters"),
});

/**
 * Schema for client requests to the chat endpoint: POST /api/assistant/chat
 */
export const AssistantChatRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(1000, "Message exceeds the maximum limit of 1000 characters"),
  history: z
    .array(HistoryTurnSchema)
    .max(10, "Conversation history cannot exceed 10 turns")
    .default([]),
  location: z
    .object({
      lat: z
        .number({ invalid_type_error: "Latitude must be a valid number" })
        .min(-90, "Latitude must be between -90 and 90")
        .max(90, "Latitude must be between -90 and 90"),
      lon: z
        .number({ invalid_type_error: "Longitude must be a valid number" })
        .min(-180, "Longitude must be between -180 and 180")
        .max(180, "Longitude must be between -180 and 180"),
    })
    .optional(),
  preferences: UserPreferencesSchema.optional(),
});

export type AssistantChatRequestInput = z.infer<
  typeof AssistantChatRequestSchema
>;

/**
 * Helper to safely parse and validate model JSON output.
 */
export function parseAndValidateAssistantJson(
  rawText: string
): { success: true; data: StructuredAssistantResponseOutput } | {
  success: false;
  error: string;
} {
  if (!rawText || !rawText.trim()) {
    return {
      success: false,
      error: "Model returned an empty text payload.",
    };
  }

  try {
    // If model wrapped response in markdown code fences, strip them
    let cleaned = rawText.trim();
    if (cleaned.startsWith("```json")) {
      cleaned = cleaned.replace(/^```json\s*/, "").replace(/\s*```$/, "");
    } else if (cleaned.startsWith("```")) {
      cleaned = cleaned.replace(/^```\s*/, "").replace(/\s*```$/, "");
    }

    const parsedJson = JSON.parse(cleaned);
    const validationResult = StructuredAssistantResponseSchema.safeParse(parsedJson);

    if (!validationResult.success) {
      const issueSummary = validationResult.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ");
      return {
        success: false,
        error: `Model output failed schema validation: ${issueSummary}`,
      };
    }

    return {
      success: true,
      data: validationResult.data,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: `Failed to parse model JSON: ${
        err instanceof Error ? err.message : "Invalid JSON format"
      }`,
    };
  }
}
