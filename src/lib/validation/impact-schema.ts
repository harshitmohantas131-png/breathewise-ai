/**
 * BreatheWiseAI — Sustainable Impact Validation Schemas & Anti-Hallucination Guards
 *
 * Implements strict Zod schema validation for user requests, calculation inputs,
 * and GenAI personalized sustainability plans, along with scientific anti-unsupported-claims guards.
 */

import { z } from "zod";
import {
  PersonalizedSustainabilityPlan,
  SustainableImpactRequest,
} from "@/types/sustainable-impact";

// ============================================================================
// Input Validation Schemas
// ============================================================================

export const TransportationCalculationInputSchema = z.object({
  distanceKm: z
    .number({ invalid_type_error: "distanceKm must be a number" })
    .finite("distanceKm must be finite")
    .nonnegative("distanceKm cannot be negative")
    .max(1000, "distanceKm cannot exceed 1000 km per trip"),
  tripsPerWeek: z
    .number({ invalid_type_error: "tripsPerWeek must be a number" })
    .int("tripsPerWeek must be an integer")
    .nonnegative("tripsPerWeek cannot be negative")
    .max(100, "tripsPerWeek cannot exceed 100"),
  weeks: z
    .number()
    .int("weeks must be an integer")
    .positive("weeks must be at least 1")
    .max(52, "weeks cannot exceed 52")
    .optional()
    .default(1),
  baselineMode: z.enum(["petrol_car", "diesel_car", "cab_solo"], {
    errorMap: () => ({ message: "Invalid baseline transportation mode." }),
  }),
  alternativeMode: z.enum(
    [
      "metro_transit",
      "city_bus",
      "electric_2w",
      "active_mobility",
      "carpool_2p",
      "remote_work",
    ],
    { errorMap: () => ({ message: "Invalid alternative transportation mode." }) }
  ),
  occupancy: z.number().int().positive().max(10).optional(),
});

export const ElectricityCalculationInputSchema = z.object({
  electricitySavedKwh: z
    .number({ invalid_type_error: "electricitySavedKwh must be a number" })
    .finite("electricitySavedKwh must be finite")
    .nonnegative("electricitySavedKwh cannot be negative")
    .max(10000, "electricitySavedKwh cannot exceed 10,000 kWh"),
  periodDays: z
    .number()
    .int("periodDays must be an integer")
    .positive("periodDays must be positive")
    .max(365, "periodDays cannot exceed 365")
    .optional()
    .default(30),
  gridFactorId: z.string().max(100).optional(),
});

export const WasteCalculationInputSchema = z
  .object({
    itemType: z.enum(
      [
        "reusable_water_bottle",
        "reusable_shopping_bag",
        "composting_organic",
        "general_waste_reduction",
      ],
      { errorMap: () => ({ message: "Invalid waste reduction item type." }) }
    ),
    countAvoided: z
      .number({ invalid_type_error: "countAvoided must be a number" })
      .int("countAvoided must be an integer")
      .nonnegative("countAvoided cannot be negative")
      .max(10000, "countAvoided cannot exceed 10,000"),
    customItemMassGrams: z
      .number({ invalid_type_error: "customItemMassGrams must be a number" })
      .positive("customItemMassGrams must be greater than 0")
      .max(1000, "customItemMassGrams cannot exceed 1000 grams")
      .optional(),
    assumedMaterial: z.enum(["PET", "HDPE"]).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.assumedMaterial) {
      if (data.itemType === "reusable_water_bottle" && data.assumedMaterial !== "PET") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Invalid material-factor combination: itemType 'reusable_water_bottle' requires material 'PET'.",
          path: ["assumedMaterial"],
        });
      }
      if (data.itemType === "reusable_shopping_bag" && data.assumedMaterial !== "HDPE") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Invalid material-factor combination: itemType 'reusable_shopping_bag' requires material 'HDPE'.",
          path: ["assumedMaterial"],
        });
      }
      if (
        (data.itemType === "composting_organic" || data.itemType === "general_waste_reduction") &&
        data.assumedMaterial
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Invalid material-factor combination: itemType '${data.itemType}' does not accept plastic resin material.`,
          path: ["assumedMaterial"],
        });
      }
    }
  });

export const TrackedActionRecordSchema = z.object({
  actionId: z.string().min(1).max(100),
  completed: z.boolean(),
  loggedAt: z.string().min(1).max(100),
  customDistanceKm: z.number().finite().nonnegative().max(1000).optional(),
  customKwhSaved: z.number().finite().nonnegative().max(10000).optional(),
});

export const UserSustainablePreferencesSchema = z.object({
  primaryCommuteMode: z.string().max(100).optional(),
  typicalCommuteDistanceKm: z.number().finite().nonnegative().max(500).optional(),
  housingType: z.enum(["apartment", "independent_house", "other"]).optional(),
  hasAirConditioning: z.boolean().optional(),
  targetFocusAreas: z
    .array(
      z.enum([
        "transportation",
        "household_energy",
        "waste_reduction",
        "daily_lifestyle",
      ])
    )
    .max(4)
    .optional(),
  budgetConstraint: z.enum(["low", "medium", "flexible"]).optional(),
  notes: z.string().max(1000, "User notes cannot exceed 1000 characters").optional(),
});

export const SustainableImpactRequestSchema = z.object({
  selectedActionIds: z.array(z.string().max(100)).max(50).default([]),
  customTransportation: TransportationCalculationInputSchema.optional(),
  customElectricity: ElectricityCalculationInputSchema.optional(),
  customWaste: WasteCalculationInputSchema.optional(),
  userPreferences: UserSustainablePreferencesSchema.optional(),
  trackedActions: z.array(TrackedActionRecordSchema).max(100).optional(),
});

// ============================================================================
// GenAI Output Schemas
// ============================================================================

export const PersonalizedActionRecommendationSchema = z.object({
  actionId: z.string().min(1),
  title: z.string().min(1),
  category: z.enum([
    "transportation",
    "household_energy",
    "waste_reduction",
    "daily_lifestyle",
  ]),
  effort: z.enum(["low", "medium", "high"]),
  practicalGuidance: z.string().min(5),
  environmentalBenefit: z.string().min(5),
  isCalculated: z.boolean(),
  estimatedAvoidedKgCO2e: z.number().nullable().optional(),
  avoidedQuantity: z.number().nullable().optional(),
  avoidedUnit: z.string().nullable().optional(),
  accountingBoundary: z.string().nullable().optional(),
});

export const PersonalizedSustainabilityPlanSchema = z.object({
  summary: z.string().min(20, "Summary must be at least 20 characters."),
  recommendations: z
    .array(PersonalizedActionRecommendationSchema)
    .min(1, "At least 1 recommendation required."),
  quickWins: z
    .array(z.string().min(5))
    .min(1, "At least 1 quick win required."),
  longTermHabits: z
    .array(z.string().min(5))
    .min(1, "At least 1 long-term habit required."),
  distinctionNote: z
    .string()
    .min(
      20,
      "Distinction note must clearly distinguish carbon emissions from ambient AQI."
    ),
  limitations: z
    .array(z.string().min(5))
    .min(1, "At least 1 limitation statement required."),
  generatedAt: z.string(),
});

// ============================================================================
// Anti-Hallucination & Scientific Safeguard Validator
// ============================================================================

const FORBIDDEN_AIR_QUALITY_CLAIMS = [
  /(?:will\s+)?(?:reduce|lower|improve|cut)s?\s+(?:citywide|city|urban|delhi|neighborhood|regional)\s+(?:ambient\s+)?(?:aqi|pm2\.5|smog|pollution)/i,
  /(?:will\s+)?(?:reduce|lower|improve|cut)s?\s+(?:the\s+)?city(?:'s)?\s+(?:ambient\s+)?(?:aqi|pm2\.5|smog|pollution|air)/i,
  /directly\s+(?:lowers?|reduces?|cleans?)\s+ambient\s+pm2\.5/i,
  /(?:cleans?|purifies?)\s+(?:the\s+)?city(?:'s)?\s+air/i,
  /guarantees?\s+(?:clean\s+air|zero\s+pollution|complete\s+safety)/i,
  /eliminates?\s+all\s+(?:smog|pollution)/i,
  /stops?\s+air\s+pollution\s+in\s+your\s+city/i,
  /(?:walking|cycling|bicycling|bicycle)\s+(?:has|produces?|creates?)\s+zero\s+life-?cycle\s+emissions/i,
  /operating\s+margin\s+(?:factor\s+)?(?:is\s+|of\s+)?(?:0\.716|0\.675|0\.912)/i,
  /build\s+margin\s+(?:factor\s+)?(?:is\s+|of\s+)?(?:0\.785)/i,
  /combined\s+margin\s+(?:factor\s+)?(?:is\s+|of\s+)?(?:0\.849)/i,
  /remote\s+work\s+(?:has|produces?|creates?|is)\s+(?:completely\s+|universally\s+)?zero\s+(?:total\s+)?emissions/i,
  /(?:requires?|needs?|must\s+be\s+used)\s+(?:>|more\s+than\s+)?(?:50|100)\s+(?:times|uses|reuses)\s+to\s+break\s+even/i,
  /(?:1\.68|1\.852)\s+(?:kg\s+co2e|mtco2e)/i,
  /(?:warm|epa)\s+(?:factor|model|data|values?)\s+(?:is|are|represents?)\s+(?:an?\s+)?india(?:-specific)?/i,
  /(?:0\.675|cea)(?:[\s\w-]*?)(?:includes?|accounts?\s+for)\s+(?:t&d|transmission\s+and\s+distribution)\s+losses/i,
  /(?:includes?|accounts?\s+for)\s+(?:bottle\s+blow\s+molding|finished\s+product\s+conversion|film\s+extrusion)/i,
  /(?:18\.5\s*g|5\.5\s*g)\s+is\s+(?:the\s+)?(?:standard|universal|certified)\s+(?:weight|mass)/i,
  /(?:18\.5\s*g|5\.5\s*g).{0,30}(?:is\s+(?:the|a)\s+)?(?:certified|official|verified)\s+(?:industry\s+)?(?:average|standard|measurement)/i,
  /(?:certified|official|verified)\s+(?:industry\s+)?(?:average|standard).{0,30}(?:18\.5\s*g|5\.5\s*g)/i,
  /(?:danish\s+epa|unep).{0,40}(?:reports?|measures?|established?|found|tested|lists?).{0,25}5\.5\s*g/i,
  /(?:5\.5\s*g).{0,30}(?:reported|measured|sourced|established|found)\s+by\s+(?:the\s+)?danish\s+epa/i,
  /danish\s+epa.{0,30}(?:hdpe|high-density\s+polyethylene)\s+bag/i,
  /table\s+2(?:\.1)?\s+(?:reports?|lists?|establishes?).{0,20}5\.5\s*g/i,
  /(?:epa|warm|bmc|beverage\s+marketing).{0,40}(?:reports?|measures?|established?|specifie?s?).{0,25}18\.5\s*g/i,
  /(?:18\.5\s*g).{0,30}(?:reported|measured|sourced|established)\s+by\s+(?:the\s+)?(?:epa|warm|bmc|beverage\s+marketing)/i,
  /(?:warm|resin)\s+(?:factors?|coefficients?|data).{0,35}(?:represents?|quantifies?|measures?)\s+complete\s+finished-?product\s+lifecycle/i,
  /(?:resin\s+factors?).{0,35}(?:includes?|accounts?\s+for)\s+(?:all\s+)?(?:finished-?product|container\s+conversion|blow\s+molding|film\s+extrusion)/i,
  /(?:warm|source\s+reduction|plastic\s+factor).{0,35}(?:includes?|adds?|credits?)\s+(?:avoided\s+)?(?:landfill|combustion|incineration|end-of-life\s+credits?)/i,
  /(?:warm|packaging|plastics?).{0,30}(?:represents?\s+)?cradle-to-grave\s+packaging\s+savings/i,
  /(?:bottle|bag|plastic)\s+(?:factor|emissions?|savings?).{0,25}(?:includes?|accounts?\s+for)\s+(?:avoided\s+)?(?:landfill|combustion)\s+emissions/i,
];

/**
 * Validates that an AI-generated sustainability plan does not make unsupported
 * environmental claims, such as asserting that an individual's eco-action directly
 * lowers citywide ambient PM2.5 or guarantees pollution eradication.
 */
export function validateNoUnsupportedEcoClaims(
  plan: PersonalizedSustainabilityPlan
): {
  valid: boolean;
  violations: string[];
} {
  const violations: string[] = [];
  const textCorpus = [
    plan.summary,
    plan.distinctionNote,
    ...plan.quickWins,
    ...plan.longTermHabits,
    ...plan.recommendations.map(
      (r) => `${r.title} ${r.practicalGuidance} ${r.environmentalBenefit}`
    ),
  ].join(" ");

  for (const pattern of FORBIDDEN_AIR_QUALITY_CLAIMS) {
    if (pattern.test(textCorpus)) {
      violations.push(
        `Plan text contains unsupported environmental claim matching pattern: ${pattern.source}`
      );
    }
  }

  // Ensure distinction between GHG carbon reductions and ambient AQI is explicitly present
  const hasCarbonTerm = /carbon|co2|greenhouse|climate|emissions/i.test(plan.distinctionNote);
  const hasAqiTerm = /aqi|pm2\.5|pm10|ambient|smog|air quality/i.test(plan.distinctionNote);
  const hasDistinctionTerm = /distinct|differ|does not directly|not directly|cannot directly|over time/i.test(plan.distinctionNote);

  if (!hasCarbonTerm || !hasAqiTerm || !hasDistinctionTerm) {
    violations.push(
      "Plan distinctionNote fails to clearly state that carbon avoidance does not directly reduce ambient AQI."
    );
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}

/**
 * Parses and validates raw JSON output from Gemini against the Zod schema
 * and runs anti-unsupported claim verification.
 */
export function parseAndValidateSustainabilityPlanJson(
  rawJson: string
): { success: true; data: PersonalizedSustainabilityPlan } | { success: false; error: string } {
  try {
    let cleaned = rawJson.trim();
    if (cleaned.startsWith("```json")) {
      cleaned = cleaned.replace(/^```json\s*/, "").replace(/\s*```$/, "");
    } else if (cleaned.startsWith("```")) {
      cleaned = cleaned.replace(/^```\s*/, "").replace(/\s*```$/, "");
    }

    const parsed = JSON.parse(cleaned);
    const result = PersonalizedSustainabilityPlanSchema.safeParse(parsed);

    if (!result.success) {
      return {
        success: false,
        error: `Schema validation failed: ${result.error.errors.map((e) => e.message).join(", ")}`,
      };
    }

    const claimValidation = validateNoUnsupportedEcoClaims(result.data);
    if (!claimValidation.valid) {
      return {
        success: false,
        error: `Anti-unsupported claims check failed: ${claimValidation.violations.join("; ")}`,
      };
    }

    return { success: true, data: result.data };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "JSON parse error";
    return { success: false, error: `Malformed JSON: ${msg}` };
  }
}
