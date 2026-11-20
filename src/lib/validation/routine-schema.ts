import { z } from "zod";
import {
  DailyPeriod,
  ConfidenceLevel,
  DataAvailabilityStatus,
  DailyRoutineResponse,
} from "@/types/routine";

/**
 * Zod schema for an individual diurnal time period plan.
 */
export const PeriodRoutinePlanSchema = z.object({
  period: z.enum(["morning", "afternoon", "evening", "night"] as const),
  airQualityContext: z
    .string()
    .min(1, "Air quality context cannot be empty")
    .max(400, "Air quality context exceeds maximum 400 characters"),
  recommendedActivities: z
    .array(z.string().min(1).max(300))
    .min(1, "At least one recommended activity must be provided"),
  activitiesToAvoid: z
    .array(z.string().min(1).max(300))
    .min(1, "At least one activity to avoid must be provided"),
  indoorActions: z
    .array(z.string().min(1).max(300))
    .min(1, "At least one indoor action must be provided"),
  outdoorActions: z
    .array(z.string().min(1).max(300))
    .min(1, "At least one outdoor action must be provided"),
  reasoning: z
    .string()
    .min(1, "Reasoning cannot be empty")
    .max(600, "Reasoning exceeds maximum 600 characters"),
  confidence: z.enum(["high", "moderate", "low"] as const),
});

export type PeriodRoutinePlanOutput = z.infer<typeof PeriodRoutinePlanSchema>;

/**
 * Zod schema for the complete daily routine response from Gemini.
 */
export const DailyRoutineResponseSchema = z.object({
  date: z.string().min(1, "Date is required"),
  locationLabel: z.string().min(1, "Location label is required"),
  dataAvailability: z.enum([
    "full_forecast",
    "current_only",
    "telemetry_unavailable",
  ] as const),
  overallSummary: z
    .string()
    .min(1, "Overall summary is required")
    .max(1000, "Overall summary exceeds maximum 1000 characters"),
  morning: PeriodRoutinePlanSchema,
  afternoon: PeriodRoutinePlanSchema,
  evening: PeriodRoutinePlanSchema,
  night: PeriodRoutinePlanSchema,
  commuteRecommendations: z
    .array(z.string().min(1).max(400))
    .min(1, "At least one commute recommendation must be provided"),
  indoorRecommendations: z
    .array(z.string().min(1).max(400))
    .min(1, "At least one indoor recommendation must be provided"),
  sustainableAlternatives: z
    .array(z.string().min(1).max(400))
    .min(1, "At least one sustainable alternative must be provided"),
  scientificLimitations: z
    .array(z.string().min(1).max(500))
    .min(1, "At least one scientific limitation note must be provided"),
  dataSources: z
    .array(z.string().min(1).max(300))
    .min(1, "At least one data source reference must be provided"),
  generatedAt: z.string().min(1, "Generated timestamp is required"),
});

export type DailyRoutineResponseOutput = z.infer<
  typeof DailyRoutineResponseSchema
>;

/**
 * Zod schema for user lifestyle and routine preferences.
 * Only practical lifestyle fields are collected (no health or medical history).
 */
export const DailyRoutinePreferencesSchema = z.object({
  householdType: z
    .enum(["individual", "family", "elderly_household"])
    .optional(),
  commuteMode: z
    .enum(["walking", "cycling", "public_transport", "car"])
    .optional(),
  outdoorActivityFrequency: z.enum(["daily", "occasional", "rare"]).optional(),
});

/**
 * Zod schema for incoming client requests to POST /api/daily-routine.
 */
export const DailyRoutineRequestSchema = z.object({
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
      city: z
        .string()
        .max(100, "City name exceeds 100 characters")
        .optional(),
    })
    .optional(),
  preferences: DailyRoutinePreferencesSchema.optional(),
});

export type DailyRoutineRequestInput = z.infer<typeof DailyRoutineRequestSchema>;

/**
 * Safely parses and validates Gemini's raw string output against DailyRoutineResponseSchema.
 */
export function parseAndValidateRoutineJson(
  rawText: string
):
  | { success: true; data: DailyRoutineResponse }
  | { success: false; error: string } {
  if (!rawText || !rawText.trim()) {
    return { success: false, error: "Empty or whitespace response from model" };
  }

  let cleaned = rawText.trim();

  // Strip Markdown code fences if present (e.g. ```json ... ``` or ``` ...)
  if (cleaned.startsWith("```")) {
    const lines = cleaned.split("\n");
    if (lines[0].startsWith("```")) {
      lines.shift();
    }
    if (lines.length > 0 && lines[lines.length - 1].startsWith("```")) {
      lines.pop();
    }
    cleaned = lines.join("\n").trim();
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "JSON parse failed";
    return {
      success: false,
      error: `Failed to parse model output as JSON: ${msg}. Content: "${cleaned.substring(0, 150)}..."`,
    };
  }

  const validation = DailyRoutineResponseSchema.safeParse(parsedJson);
  if (!validation.success) {
    const errorDetails = validation.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    return {
      success: false,
      error: `Model JSON failed routine contract validation: ${errorDetails}`,
    };
  }

  return {
    success: true,
    data: validation.data as DailyRoutineResponse,
  };
}

/**
 * Validates that the generated routine does not invent unsupported quantitative
 * emission savings claims (e.g., "saved 2.4 kg of CO2" or "reduced PM2.5 by 40%").
 *
 * CRITICAL DISCRIMINATION RULES:
 * 1. Must REJECT fabricated quantitative CO2, PM2.5, or carbon mass savings/reductions.
 * 2. Must REJECT unsupported percentage emission reduction assertions ("cuts emissions by 30%").
 * 3. Must NOT reject legitimate measured environmental telemetry concentrations (e.g. "PM2.5 of 120 µg/m³",
 *    "peak PM2.5 ~115 µg/m³", "sub-index 260", "OpenWeather index 4/5").
 * 4. Must NOT confuse ordinary time labels ("06:00 – 12:00", "at 08:30"), dates ("2026-11-20"),
 *    or activity counts ("combines 2 errands") with emission reduction claims.
 * 5. Qualitative phrasing (e.g. "significantly lowers personal emissions",
 *    "reduces tailpipe pollution") is permitted and encouraged.
 */
const UNSUPPORTED_NUMERICAL_REGEX =
  /\b(?:saved|avoids?|reduced?|cuts?|avoiding)\s+\d+(?:\.\d+)?\s*(?:kg|kilograms?|tons?|tonnes?|grams?|g)\s*(?:of\s*)?(?:co2|carbon|pm2\.5|emissions)\b/i;

const UNSUPPORTED_PERCENT_CLAIM_REGEX =
  /\b(?:cuts?|reduces?|lowers?|avoids?)\s+(?:emissions|pollution|pm2\.5)\s+by\s+\d+(?:\.\d+)?%/i;

const UNSUPPORTED_CARBON_CLAIM_REGEX =
  /\b(?:saves?|yields?|prevents?)\s+\d+(?:\.\d+)?\s*(?:kg|kilograms?|tons?|tonnes?)\s*(?:of\s*)?(?:co2|carbon)\b/i;

export function validateNoUnsupportedNumericalClaims(
  response: DailyRoutineResponse
): { valid: boolean; violations: string[] } {
  const violations: string[] = [];

  const checkText = (text: string, context: string) => {
    if (!text || typeof text !== "string") return;

    if (UNSUPPORTED_NUMERICAL_REGEX.test(text)) {
      violations.push(
        `Unsupported quantitative emission claim detected in ${context}: "${text}"`
      );
    }
    if (UNSUPPORTED_PERCENT_CLAIM_REGEX.test(text)) {
      violations.push(
        `Unsupported percentage reduction claim detected in ${context}: "${text}"`
      );
    }
    if (UNSUPPORTED_CARBON_CLAIM_REGEX.test(text)) {
      violations.push(
        `Unsupported quantitative carbon claim detected in ${context}: "${text}"`
      );
    }
  };

  checkText(response.overallSummary, "overallSummary");

  response.sustainableAlternatives.forEach((item, idx) => {
    checkText(item, `sustainableAlternatives[${idx}]`);
  });

  const periods: DailyPeriod[] = ["morning", "afternoon", "evening", "night"];
  for (const p of periods) {
    const plan = response[p];
    if (plan) {
      checkText(plan.reasoning, `${p}.reasoning`);
      plan.recommendedActivities.forEach((act, idx) => {
        checkText(act, `${p}.recommendedActivities[${idx}]`);
      });
      plan.outdoorActions.forEach((act, idx) => {
        checkText(act, `${p}.outdoorActions[${idx}]`);
      });
    }
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}

