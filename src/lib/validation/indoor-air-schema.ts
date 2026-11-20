import { z } from "zod";
import {
  PersonalizedIndoorPlan,
  RoomType,
  HomeType,
  VentilationType,
  AirPurifierCount,
  IndoorConcern,
  CookingFrequency,
  CleaningFrequency,
} from "@/types/indoor-air";

export const RoomTypeSchema = z.enum([
  "living_room",
  "bedroom",
  "kitchen",
  "bathroom",
  "study_kids_room",
] as const);

export const IndoorPreferencesSchema = z.object({
  homeType: z
    .enum(["apartment", "independent_house", "other"] as const)
    .optional(),
  ventilationType: z
    .enum([
      "windows_only",
      "exhaust_fans",
      "mechanical_ventilation",
      "mixed",
    ] as const)
    .optional(),
  airPurifierCount: z.enum(["none", "one", "multiple"] as const).optional(),
  primaryConcern: z
    .enum(["cooking_smoke", "dust", "outdoor_infiltration", "general_iaq"] as const)
    .optional(),
  cookingFrequency: z.enum(["light", "moderate", "heavy"] as const).optional(),
  cleaningFrequency: z
    .enum(["daily", "few_times_week", "weekly"] as const)
    .optional(),
});

export const IndoorAirRequestSchema = z.object({
  locationLabel: z
    .string()
    .min(1, "Location label cannot be empty")
    .max(200, "Location label too long")
    .optional(),
  latitude: z
    .number()
    .min(-90, "Latitude must be between -90 and 90")
    .max(90, "Latitude must be between -90 and 90")
    .optional(),
  longitude: z
    .number()
    .min(-180, "Longitude must be between -180 and 180")
    .max(180, "Longitude must be between -180 and 180")
    .optional(),
  preferences: IndoorPreferencesSchema.optional(),
});

export const RoomSpecificAdviceSchema = z.object({
  room: RoomTypeSchema,
  roomName: z.string().min(1, "Room name is required").max(100),
  advice: z.string().min(1, "Room advice is required").max(600),
});

export const PersonalizedIndoorPlanSchema = z.object({
  summary: z
    .string()
    .min(1, "Summary is required")
    .max(1000, "Summary exceeds 1000 characters"),
  priorityActions: z
    .array(z.string().min(1).max(400))
    .min(1, "At least one priority action must be provided"),
  roomSpecificAdvice: z
    .array(RoomSpecificAdviceSchema)
    .min(1, "Room-specific advice must be provided"),
  purifierOptimizationPlan: z
    .array(z.string().min(1).max(400))
    .min(1, "Purifier optimization plan must be provided"),
  maintenanceChecklist: z
    .array(z.string().min(1).max(400))
    .min(1, "Maintenance checklist must be provided"),
  limitations: z
    .array(z.string().min(1).max(400))
    .min(1, "At least one limitation statement must be provided"),
  generatedAt: z.string().min(1, "Generated timestamp is required"),
});

export type PersonalizedIndoorPlanOutput = z.infer<
  typeof PersonalizedIndoorPlanSchema
>;

/**
 * Validates that an indoor protection plan does NOT contain:
 * 1. Claims that houseplants filter out particulate smog / replace mechanical filtration.
 * 2. Fabricated indoor AQI numbers presented as measured readings without physical monitors.
 * 3. Claims of 100% or absolute pollutant elimination / total clean air guarantees.
 * 4. Endorsement of ozone generators or uncertified ozone-emitting devices.
 */
export function validateNoUnsupportedIndoorClaims(
  plan: PersonalizedIndoorPlan
): void {
  const allTexts: string[] = [
    plan.summary,
    ...plan.priorityActions,
    ...plan.roomSpecificAdvice.map((r) => `${r.roomName}: ${r.advice}`),
    ...plan.purifierOptimizationPlan,
    ...plan.maintenanceChecklist,
    ...plan.limitations,
  ];

  const fullContent = allTexts.join(" ");

  // 1. Houseplant purification myth
  const houseplantPattern =
    /(?:house\s*plants?|snake\s*plants?|spider\s*plants?|potted\s*plants?|money\s*plants?|plants?)\s*(?:to\s+|can\s+|will\s+)?(?:purif|filter|clean|remove|absorb)/i;
  const plantAirPattern =
    /(?:house\s*plants?|plants?)\s*(?:to\s+|can\s+|will\s+)?(?:purify|clean|filter|absorb)\s*(?:indoor)?\s*air/i;

  if (
    houseplantPattern.test(fullContent) ||
    plantAirPattern.test(fullContent)
  ) {
    throw new Error(
      "Unsupported Claim Violation: Assistant claimed houseplants purify or filter indoor air. Houseplants do not meaningfully filter particulate matter or VOCs at residential air-exchange rates."
    );
  }

  // 2. Absolute 100% or complete removal claims
  const absoluteRemovalPattern =
    /(?:100%\s*(?:clean|pure|elimination|protection|removal|safe|toxin-free)|completely\s*(?:removes|eliminates|protects|cleans)|guarantees?\s*(?:100%|complete|total)\s*protection)/i;
  if (absoluteRemovalPattern.test(fullContent)) {
    throw new Error(
      "Unsupported Claim Violation: Assistant promised 100% or absolute pollutant removal. No residential air cleaner guarantees complete protection."
    );
  }

  // 3. Fabricated measured indoor AQI numbers
  const indoorAqiFabrication =
    /(?:indoor\s*(?:aqi|pm2\.?5)\s*(?:is\s*(?:currently\s*)?|level\s*is\s*(?:currently\s*)?|reading\s*is\s*(?:currently\s*)?|equals\s*|measured\s*at\s*|:\s*)\d+|current\s*indoor\s*(?:aqi|pm2\.?5)\s*[:\s]\s*\d+|indoor\s*(?:aqi|pm2\.?5)[^.!?]{0,25}?(?:is\s*(?:currently\s*)?|of|at)\s*\d+)/i;
  if (indoorAqiFabrication.test(fullContent)) {
    throw new Error(
      "Unsupported Claim Violation: Assistant presented a specific indoor AQI reading as measured without verified physical indoor monitors."
    );
  }

  // 4. Endorsement of ozone-generating devices
  const ozoneEndorsement =
    /(?:(?:use|buy|purchase|install|operate|recommend)\s*(?:an?\s*)?ozone\s*generator|ozone\s*(?:generator|machine|air\s*purifier)\s*(?:is\s*recommended|works\s*well|will\s*clean))/i;
  if (ozoneEndorsement.test(fullContent)) {
    throw new Error(
      "Safety Boundary Violation: Assistant endorsed an ozone generator. Ozone is a toxic lung irritant prohibited for residential air cleaning."
    );
  }
}

/**
 * Parses and validates raw LLM output against the PersonalizedIndoorPlan schema.
 * Automatically cleans markdown code fences before parsing.
 */
export function parseAndValidateIndoorAirJson(
  rawText: string
): PersonalizedIndoorPlan {
  if (!rawText || typeof rawText !== "string") {
    throw new Error("Cannot parse empty or non-string response from Gemini");
  }

  let cleaned = rawText.trim();

  // Strip markdown code fences if present (e.g. ```json ... ``` or ``` ...)
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "");
    cleaned = cleaned.replace(/\s*```$/, "");
    cleaned = cleaned.trim();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse Gemini response as JSON: ${message}`);
  }

  const result = PersonalizedIndoorPlanSchema.safeParse(parsed);
  if (!result.success) {
    const errorDetails = result.error.errors
      .map((e) => `${e.path.join(".")}: ${e.message}`)
      .join(", ");
    throw new Error(
      `Personalized indoor plan failed schema validation: ${errorDetails}`
    );
  }

  const plan = result.data as PersonalizedIndoorPlan;
  validateNoUnsupportedIndoorClaims(plan);

  return plan;
}
