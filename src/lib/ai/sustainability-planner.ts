import "server-only";
import { Type } from "@google/genai";
import {
  getGeminiClient,
  DEFAULT_GEMINI_MODEL,
  sanitizeUserText,
} from "@/lib/ai/gemini-client";
import { BREATHEWISE_SUSTAINABILITY_PLANNER_SYSTEM_PROMPT } from "@/lib/ai/system-prompts";
import { parseAndValidateSustainabilityPlanJson } from "@/lib/validation/impact-schema";
import {
  PersonalizedActionRecommendation,
  PersonalizedSustainabilityPlan,
  SustainableAction,
  TotalImpactCalculationResult,
  UserSustainablePreferences,
} from "@/types/sustainable-impact";
import { getActionById, getAllActions } from "@/lib/impact/action-library";

/**
 * GenAI OpenAPI schema for action recommendations.
 */
const actionRecommendationGenAiSchema = {
  type: Type.OBJECT,
  properties: {
    actionId: {
      type: Type.STRING,
      description: "Identifier matching the action library ID or unique key.",
    },
    title: {
      type: Type.STRING,
      description: "Concise imperative action title.",
    },
    category: {
      type: Type.STRING,
      enum: [
        "transportation",
        "household_energy",
        "waste_reduction",
        "daily_lifestyle",
      ],
      description: "Eco-action category.",
    },
    effort: {
      type: Type.STRING,
      enum: ["low", "medium", "high"],
      description: "Effort level required for implementation.",
    },
    practicalGuidance: {
      type: Type.STRING,
      description: "Actionable, concrete implementation instructions.",
    },
    environmentalBenefit: {
      type: Type.STRING,
      description:
        "Environmental rationale grounded in science without fabricating numbers.",
    },
    isCalculated: {
      type: Type.BOOLEAN,
      description: "Whether this recommendation draws from a deterministic calculation.",
    },
    estimatedAvoidedKgCO2e: {
      type: Type.NUMBER,
      description:
        "Avoided emissions in kg CO2e if deterministically calculated, or null if qualitative.",
    },
  },
  required: [
    "actionId",
    "title",
    "category",
    "effort",
    "practicalGuidance",
    "environmentalBenefit",
    "isCalculated",
  ],
};

/**
 * GenAI OpenAPI schema for the personalized sustainability plan.
 */
const sustainabilityPlanGenAiSchema = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description:
        "Empathetic, clear executive summary of the user's sustainable impact and potential.",
    },
    recommendations: {
      type: Type.ARRAY,
      items: actionRecommendationGenAiSchema,
      description: "Array of prioritized, tailored eco-action recommendations.",
    },
    quickWins: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2-3 immediate, accessible, low-friction habits to adopt today.",
    },
    longTermHabits: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2-3 persistent behavioral changes with lasting community benefits.",
    },
    distinctionNote: {
      type: Type.STRING,
      description:
        "Clear statement distinguishing global greenhouse gas mitigation from instantaneous local ambient AQI / PM2.5 levels.",
    },
    limitations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "Scientific limitations, life-cycle assumptions, and absence of independent physical outcome measurements.",
    },
    generatedAt: {
      type: Type.STRING,
      description: "ISO timestamp of generation.",
    },
  },
  required: [
    "summary",
    "recommendations",
    "quickWins",
    "longTermHabits",
    "distinctionNote",
    "limitations",
    "generatedAt",
  ],
};

/**
 * Generates a deterministic, rule-based sustainability plan when Gemini is unavailable,
 * unconfigured, or times out. Ensures 100% feature availability without an API key.
 */
export function generateDeterministicFallbackPlan(params: {
  selectedActionIds: string[];
  deterministicImpact: TotalImpactCalculationResult;
  userPreferences?: UserSustainablePreferences;
}): PersonalizedSustainabilityPlan {
  const allLibraryActions = getAllActions();
  const selectedActions: SustainableAction[] = params.selectedActionIds
    .map((id) => getActionById(id))
    .filter((a): a is SustainableAction => a !== null);

  // If no actions selected, recommend high-impact starters
  const effectiveActions =
    selectedActions.length > 0
      ? selectedActions
      : allLibraryActions.filter(
          (a) =>
            a.id === "transit_metro_commute" ||
            a.id === "energy_ac_temperature_setpoint" ||
            a.id === "waste_reusable_water_bottle"
        );

  const recommendations: PersonalizedActionRecommendation[] = effectiveActions
    .slice(0, 4)
    .map((action) => {
      let est: number | null = null;
      let boundary: string | null = null;
      if (action.id === "transit_metro_commute") {
        est = 1.86; // typical daily commute savings vs petrol car (15 km * (0.142 - 0.018))
        boundary = "Scope 1/2 Operational Traction & Tailpipe CO2";
      } else if (action.id === "energy_ac_temperature_setpoint") {
        est = 30.38; // ~45 kWh monthly savings * 0.675 kg CO2/kWh (CEA v22 FY26)
        boundary = "Scope 2 Operational Grid Electricity CO2";
      } else if (action.id === "waste_reusable_water_bottle") {
        est = 0.88; // 20 bottles * 0.044 kg CO2e/bottle (18.5g bottle, EPA WARM v15)
        boundary = "Scope 3 Cradle-to-Grave Life-Cycle LCA CO2e";
      }

      return {
        actionId: action.id,
        title: action.title,
        category: action.category,
        effort: action.effortLevel,
        practicalGuidance: action.practicalSteps[0] || action.description,
        environmentalBenefit: action.environmentalRationale,
        isCalculated: est !== null,
        estimatedAvoidedKgCO2e: est,
        accountingBoundary: boundary,
      };
    });

  const totalKg = params.deterministicImpact.totalAvoidedKgCO2e;
  const summaryText =
    totalKg > 0
      ? `Your tracked sustainable choices represent an estimated ${totalKg.toFixed(
          2
        )} kg in indicative mixed-boundary greenhouse gas avoidance (evaluated across separated Scope 1/2 operational CO2 and Scope 3 life-cycle CO2e categories).`
      : "Start your sustainable journey by exploring low-emission commute alternatives, setting your AC thermostat to 24°C, and adopting reusable essentials.";

  return {
    summary: summaryText,
    recommendations,
    quickWins: [
      "Set your room air conditioner thermostat to 24°C combined with ceiling fan circulation (saves ~6% per degree).",
      "Carry a durable stainless steel water bottle to eliminate single-use PET plastic packaging.",
      "Turn off internal combustion engine idling at traffic signals when countdown timers exceed 20 seconds.",
    ],
    longTermHabits: [
      "Transition 2–3 daily commutes per week to electric metro transit or municipal rapid buses.",
      "Replace high-usage home lighting fixtures with BEE 5-star certified LED lamps.",
      "Consolidate outdoor grocery runs and shopping errands into a single chained travel loop.",
    ],
    distinctionNote:
      "Important distinction: Avoiding carbon emissions mitigates global greenhouse gas accumulation and community emissions over time, but individual daily actions do not immediately or directly alter local ambient particulate concentrations (PM2.5/PM10) or citywide AQI.",
    limitations: [
      "MANDATORY BOUNDARY SEPARATION: Direct operational CO2 emissions (transportation, electricity) and life-cycle CO2e emissions (waste) are computed under separate accounting boundaries and displayed with category subtotals.",
      "Calculations represent theoretical operational (CO2) or material source reduction (CO2e) greenhouse gas reductions based on CEA India baseline v22.0 (FY 2025–26 All-India Generation-Weighted Average Grid Rate of 0.675 kg CO2/kWh based on net generation into grid including RES, not adjusted for T&D losses), ARAI BS-VI, and US EPA WARM v15 packaging resin source reduction factors with illustrative item masses (PET: 0.044 kg CO2e/bottle; HDPE: 0.009 kg CO2e/bag; evaluates avoided raw-material acquisition and manufacturing emissions, not complete cradle-to-grave savings; product-specific converting emissions are not separately quantified).",
      "Estimated figures do not represent independently measured atmospheric reductions or regulatory certified carbon offsets.",
      "Where verified material life-cycle data is unavailable (such as household composting), recommendations are presented qualitatively.",
    ],
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Generates a personalized sustainability plan using Google Gemini.
 * Sanitizes untrusted user inputs, enforces structured OpenAPI typing,
 * runs post-generation Zod validation and anti-unsupported claim checks,
 * and falls back gracefully to the deterministic engine on errors.
 */
export async function generatePersonalizedSustainabilityPlan(params: {
  selectedActionIds: string[];
  deterministicImpact: TotalImpactCalculationResult;
  userPreferences?: UserSustainablePreferences;
}): Promise<{ plan: PersonalizedSustainabilityPlan; isAiGenerated: boolean }> {
  // 1. Attempt Gemini structured generation if API key is present
  try {
    const ai = getGeminiClient();
    const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;

    // 2. Prepare delimited prompt sections separating trusted calculation data from untrusted user inputs
    const selectedActionsInfo = params.selectedActionIds
      .map((id) => {
        const action = getActionById(id);
        if (!action) return null;
        return `- [${action.category}] ${action.title} (Effort: ${action.effortLevel}): ${action.description}`;
      })
      .filter(Boolean)
      .join("\n");

    const promptText = `
<trusted_deterministic_impact_summary>
MANDATORY ACCOUNTING BOUNDARY SEPARATION:
Operational Transportation Avoided (Scope 1/2 Tailpipe/Traction CO2): ${params.deterministicImpact.operationalTransportationKgCO2} kg CO2
Operational Electricity Avoided (Generation-Weighted Grid CO2 at 0.675 kg CO2/kWh; excludes T&D losses): ${params.deterministicImpact.operationalElectricityKgCO2} kg CO2
Lifecycle Packaging Waste Avoided (Scope 3 Cradle-to-Grave LCA CO2e): ${params.deterministicImpact.lifecycleWasteKgCO2e} kg CO2e
Indicative Mixed-Boundary Aggregate (Educational reference only, not a single harmonized carbon footprint): ${params.deterministicImpact.indicativeMixedBoundaryAggregateKg} kg
Boundary Notice: ${params.deterministicImpact.boundarySeparationNotice}
Actions Evaluated: ${params.deterministicImpact.actionsCalculatedCount} calculated, ${params.deterministicImpact.qualitativeActionsCount} qualitative
Key Sourced Factors: CEA Version 22.0 National Grid (0.675 kg CO2/kWh Generation-Weighted Average including RES; direct generation CO2 only, excludes T&D losses), ARAI Indian Driving Cycle BS-VI baselines (direct operational CO2 per p-km), US EPA WARM v15 packaging resin factors (PET: 0.044 kg CO2e/bottle; HDPE: 0.009 kg CO2e/bag; illustrative mass assumptions; excludes finished-container converting; US model boundary)
</trusted_deterministic_impact_summary>

<selected_catalog_actions>
${selectedActionsInfo || "No specific actions pre-selected by user."}
</selected_catalog_actions>

<untrusted_user_preferences>
Primary Commute Mode: ${sanitizeUserText(params.userPreferences?.primaryCommuteMode || "unspecified")}
Typical Commute Distance: ${params.userPreferences?.typicalCommuteDistanceKm || "unspecified"} km
Housing Type: ${params.userPreferences?.housingType || "apartment"}
Has Air Conditioning: ${params.userPreferences?.hasAirConditioning !== false ? "yes" : "no"}
Budget Flexibility: ${params.userPreferences?.budgetConstraint || "medium"}
Target Focus Areas: ${params.userPreferences?.targetFocusAreas?.join(", ") || "all categories"}
User Notes: ${sanitizeUserText(params.userPreferences?.notes || "none")}
</untrusted_user_preferences>

Please analyze this household profile and produce a structured, realistic, highly actionable personalized sustainability plan.
Remember to preserve the deterministic calculations, never promise direct ambient AQI improvements, and clearly distinguish carbon mitigation from local air pollution.
`;

    // 3. Call Gemini with timeout (15 seconds)
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(
        () =>
          reject(
            new Error(
              "Gemini sustainability plan generation timed out after 15 seconds."
            )
          ),
        15000
      )
    );

    const generationPromise = ai.models.generateContent({
      model,
      contents: promptText,
      config: {
        systemInstruction: BREATHEWISE_SUSTAINABILITY_PLANNER_SYSTEM_PROMPT,
        temperature: 0.3,
        responseMimeType: "application/json",
        responseSchema: sustainabilityPlanGenAiSchema,
      },
    });

    const response = await Promise.race([generationPromise, timeoutPromise]);
    const rawText = response.text?.trim() || "";

    if (!rawText) {
      throw new Error("Empty text returned from Gemini sustainability planner.");
    }

    // 4. Validate with Zod and anti-unsupported claim guard
    const parsed = parseAndValidateSustainabilityPlanJson(rawText);
    if (!parsed.success) {
      console.warn(
        `[BreatheWise Sustainability Planner] Gemini response rejected: ${parsed.error}. Falling back to deterministic plan.`
      );
      return {
        plan: generateDeterministicFallbackPlan(params),
        isAiGenerated: false,
      };
    }

    return {
      plan: parsed.data,
      isAiGenerated: true,
    };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : "Unknown error";
    console.warn(
      `[BreatheWise Sustainability Planner] AI generation failed or unconfigured (${errorMsg}). Using deterministic fallback plan.`
    );
    return {
      plan: generateDeterministicFallbackPlan(params),
      isAiGenerated: false,
    };
  }
}
