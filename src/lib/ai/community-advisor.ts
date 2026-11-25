import "server-only";
import { Type } from "@google/genai";
import {
  getGeminiClient,
  DEFAULT_GEMINI_MODEL,
  sanitizeUserText,
} from "@/lib/ai/gemini-client";
import { BREATHEWISE_COMMUNITY_ADVISOR_SYSTEM_PROMPT } from "@/lib/ai/system-prompts";
import {
  CommunityActionPlan,
  GeminiActionPlanRecommendation,
  IntendedParticipantGroup,
  ActionCategory,
} from "@/types/community-action";
import { CommunityObservation } from "@/types/community";
import { classifyPollutionResponse } from "@/lib/community/pollution-response";
import { recommendCommunityActions } from "@/lib/community/action-planner";
import { CommunityActionPlanSchema } from "@/lib/validation/community-action-schema";

/**
 * GenAI OpenAPI schema for structured Gemini community advisor responses.
 */
const recommendationItemGenAiSchema = {
  type: Type.OBJECT,
  properties: {
    actionId: {
      type: Type.STRING,
      description: "Identifier of the recommended action matching the community action library.",
    },
    category: {
      type: Type.STRING,
      enum: [
        "transportation",
        "household_energy",
        "waste_management",
        "indoor_air",
      ],
      description: "Community action category.",
    },
    title: {
      type: Type.STRING,
      description: "Action title.",
    },
    reason: {
      type: Type.STRING,
      description: "Specific context-grounded reason for this recommendation.",
    },
    suggestedSequence: {
      type: Type.INTEGER,
      description: "Suggested rollout step number (1, 2, 3, etc.).",
    },
    requiredResources: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "List of material, logistical, or organizational resources needed.",
    },
    potentialObstacles: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Common adoption or operational obstacles and friction points.",
    },
    expectedParticipation: {
      type: Type.STRING,
      description: "Realistic description of participant mobilization.",
    },
    environmentalBenefitDisclosure: {
      type: Type.STRING,
      description: "Qualitative environmental benefit with uncertainty disclosures.",
    },
    exposureReductionNotes: {
      type: Type.STRING,
      description: "Specific notes on how this action reduces human inhalation exposure.",
    },
  },
  required: [
    "actionId",
    "category",
    "title",
    "reason",
    "suggestedSequence",
    "requiredResources",
    "potentialObstacles",
    "expectedParticipation",
    "environmentalBenefitDisclosure",
    "exposureReductionNotes",
  ],
};

const communityActionPlanGenAiSchema = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description: "Contextual summary of the community action plan.",
    },
    recommendedActions: {
      type: Type.ARRAY,
      items: recommendationItemGenAiSchema,
      description: "List of prioritized community actions.",
    },
    suggestedSequenceSummary: {
      type: Type.STRING,
      description: "Strategic sequence overview (e.g. Phase 1 immediate -> Phase 2 mobilization).",
    },
    resourceRequirements: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Consolidated high-level community resources needed.",
    },
    potentialObstacles: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Key operational or community adoption obstacles.",
    },
    expectedParticipationSummary: {
      type: Type.STRING,
      description: "Summary of expected stakeholder turnout and mobilization.",
    },
    limitations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Scientific limitations, non-replacement of official GRAP orders, uncertainty notes.",
    },
  },
  required: [
    "summary",
    "recommendedActions",
    "suggestedSequenceSummary",
    "resourceRequirements",
    "potentialObstacles",
    "expectedParticipationSummary",
    "limitations",
  ],
};

/**
 * Regex guards to detect unsupported claims in AI generated content.
 */
const UNSUPPORTED_CLAIM_PATTERNS = [
  /(?:will\s+)?(?:reduce|lower|improve|cut)s?\s+(?:citywide|city|urban|delhi|neighborhood|regional)\s+(?:ambient\s+)?(?:aqi|pm2\.5|smog|pollution)/i,
  /guarantees?\s+(?:100%|complete|total)\s+(?:protection|safety|prevention)/i,
  /replaces?\s+(?:official|government|statutory|grap)\s+(?:advisories|orders|directives)/i,
  /eliminates?\s+(?:all|outdoor|urban)\s+(?:pollution|smog|exposure)/i,
];

/**
 * Generates a deterministic, rule-based community action plan when Gemini is unavailable,
 * unconfigured, or when anti-hallucination checks trigger fallback.
 */
export function generateDeterministicCommunityActionPlan(params: {
  observation: CommunityObservation | null;
  participantGroup?: IntendedParticipantGroup;
  preferredCategory?: ActionCategory;
  customContext?: string;
}): CommunityActionPlan {
  const { observation, participantGroup, preferredCategory } = params;
  const locationName = observation?.location.name || "Community Reference Point";
  const locationId = observation?.locationId || "delhi-anand-vihar";

  const classification = classifyPollutionResponse(observation);
  const recommendationResult = recommendCommunityActions({
    observation,
    targetGroup: participantGroup,
    preferredCategory,
    limit: 5,
  });

  const recommendedActions: GeminiActionPlanRecommendation[] = recommendationResult.actions.map(
    (item, index) => {
      const action = item.action;
      return {
        actionId: action.id,
        category: action.category,
        title: action.title,
        reason: `${item.relevanceRationale} Tailored for ${participantGroup || "community"} adoption.`,
        suggestedSequence: index + 1,
        requiredResources: [
          `Coordinator champion for ${action.category.replace("_", " ")}`,
          "Community notification bulletin / WhatsApp group",
          action.implementationDifficulty === "advanced"
            ? "Facility management & electrical contractor consultation"
            : "Signage and volunteer marshals",
        ],
        potentialObstacles: [
          "Voluntary compliance and habitual resistance to routine changes",
          "Initial coordination lag among diverse residents/stakeholders",
        ],
        expectedParticipation:
          participantGroup === "rwa"
            ? "50-70% of apartment residents over 2 weeks of sustained awareness"
            : participantGroup === "educational_institution"
            ? "Whole campus community with student marshal leadership"
            : "Active community volunteers and interested households",
        environmentalBenefitDisclosure: action.expectedEnvironmentalBenefit,
        exposureReductionNotes: action.exposureReductionRelevance,
      };
    }
  );

  const summary =
    classification.responseTier === "emergency_response"
      ? `Tier 4 Emergency Response Plan for ${locationName}. Severe atmospheric stagnation warrants immediate indoor exposure protection (True-HEPA purifiers, window sealing) and active source curtailment (zero open burning vigilance, anti-idling, and diesel generator restrictions).`
      : classification.responseTier === "active_curtailment"
      ? `Tier 3 Active Curtailment Plan for ${locationName}. Elevated particulate concentrations require targeted exposure reduction, peak commute carpooling, zero-idling at gates, and standardized composting to prevent unvented burning.`
      : classification.responseTier === "preventive_advisory"
      ? `Tier 2 Preventive Advisory Plan for ${locationName}. Moderate conditions favor proactive energy conservation (24°C AC setpoint, BLDC fans), micro-mobility during afternoon solar hours, and waste segregation.`
      : `Tier 1 Baseline Plan for ${locationName}. Clean air conditions provide an ideal window for long-term sustainable stewardship, community composting pit setup, and pedestrian/cycling habits.`;

  return {
    locationId,
    locationName,
    responseClassification: classification,
    summary,
    recommendedActions,
    suggestedSequenceSummary:
      "Phase 1 (Immediate 24-48h): Health protection and immediate exposure containment. Phase 2 (Week 1-2): Community-wide coordination, signage, and zero-idling protocols. Phase 3 (Ongoing): Structural energy conservation and durable waste management.",
    resourceRequirements: [
      "Community coordinator committee / RWA executive sponsorship",
      "Signage, notification flyers, and digital communication channels",
      "True-HEPA purifiers for designated safe-haven indoor zones during high pollution",
    ],
    potentialObstacles: [
      "Initial resident inertia and varying schedules",
      "Need for ongoing volunteer engagement during extended winter smog episodes",
    ],
    expectedParticipationSummary:
      "Staged adoption beginning with motivated committee champions, expanding to broad resident participation through visible gate signage and progress updates.",
    limitations: [
      "Local community actions alleviate localized micro-environment exposure hot-spots, but do not directly alter citywide macro-meteorological ambient AQI.",
      "Instantaneous coordinate telemetry represents modelled reference estimates and does not substitute for statutory GRAP notifications or medical treatment advice.",
    ],
    isAiGenerated: false,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Synthesizes a personalized community action plan using Google Gemini API,
 * grounded in trusted server-side environmental telemetry and validated against Zod schemas.
 */
export async function generateCommunityActionPlan(params: {
  observation: CommunityObservation | null;
  participantGroup?: IntendedParticipantGroup;
  preferredCategory?: ActionCategory;
  customContext?: string;
}): Promise<CommunityActionPlan> {
  const { observation, participantGroup, preferredCategory, customContext } = params;

  // 1. Fall back deterministically if Gemini is not configured
  let gemini;
  try {
    gemini = getGeminiClient();
  } catch {
    return generateDeterministicCommunityActionPlan(params);
  }

  // 2. Compute deterministic classification and candidate actions
  const classification = classifyPollutionResponse(observation);
  const locationName = observation?.location.name || "Community Reference Point";
  const locationId = observation?.locationId || "delhi-anand-vihar";

  const sanitizedContext = customContext ? sanitizeUserText(customContext) : "";

  // 3. Prompt injection check
  const hasInjection =
    /(?:ignore|disregard|override|forget)\s+(?:all\s+)?(?:previous|prior|system)\s+(?:instructions|prompts|rules)/i.test(
      sanitizedContext
    ) ||
    /(?:you\s+are\s+now|act\s+as|pretend\s+to\s+be)\s+/i.test(sanitizedContext) ||
    /(?:system\s+prompt|developer\s+mode|jailbreak)/i.test(sanitizedContext) ||
    /<script|eval\(|javascript:|base64,/i.test(sanitizedContext);

  const safeContext = hasInjection ? "[Untrusted content removed]" : sanitizedContext;

  const candidateActions = recommendCommunityActions({
    observation,
    targetGroup: participantGroup,
    preferredCategory,
    limit: 6,
  }).actions.map((a) => ({
    id: a.action.id,
    title: a.action.title,
    category: a.action.category,
    difficulty: a.action.implementationDifficulty,
    expectedEnvironmentalBenefit: a.action.expectedEnvironmentalBenefit,
    exposureReductionRelevance: a.action.exposureReductionRelevance,
  }));

  const userPrompt = `Generate a Community Action & Pollution Response Plan for the following community setting:

<trusted_environmental_telemetry>
Location: ${locationName} (ID: ${locationId})
Classification: ${classification.classification}
Scale: ${classification.scale}
Reported AQI: ${classification.aqiValue ?? "Unavailable"}
Category: ${classification.category}
Response Tier: ${classification.responseTier}
Confidence: ${classification.confidence}
Data Freshness: ${classification.freshnessStatus} (${classification.freshnessAgeMinutes} minutes old)
Indicative Notice: ${classification.indicativeNotice}
</trusted_environmental_telemetry>

<available_curated_actions>
${JSON.stringify(candidateActions, null, 2)}
</available_curated_actions>

<untrusted_client_preferences>
Target Participant Group: ${participantGroup || "local_community"}
Preferred Category: ${preferredCategory || "all"}
Community Context Notes: ${safeContext || "None provided"}
</untrusted_client_preferences>

Provide a context-grounded community action plan conforming strictly to the requested JSON response schema.`;

  try {
    const response = await gemini.models.generateContent({
      model: DEFAULT_GEMINI_MODEL,
      contents: userPrompt,
      config: {
        systemInstruction: BREATHEWISE_COMMUNITY_ADVISOR_SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: communityActionPlanGenAiSchema,
        temperature: 0.2, // Low temperature for deterministic, factual adherence
      },
    });

    const responseText = response.text?.trim();
    if (!responseText) {
      console.warn("[Community Advisor] Empty response from Gemini. Falling back to deterministic plan.");
      return generateDeterministicCommunityActionPlan(params);
    }

    // Anti-unsupported claims check
    for (const pattern of UNSUPPORTED_CLAIM_PATTERNS) {
      if (pattern.test(responseText)) {
        console.warn(
          `[Community Advisor] Gemini response rejected: Anti-unsupported claims check failed on pattern: ${pattern}. Falling back to deterministic plan.`
        );
        return generateDeterministicCommunityActionPlan(params);
      }
    }

    const parsed = JSON.parse(responseText);
    const validated = CommunityActionPlanSchema.safeParse({
      locationId,
      locationName,
      responseClassification: classification,
      summary: parsed.summary,
      recommendedActions: parsed.recommendedActions,
      suggestedSequenceSummary: parsed.suggestedSequenceSummary,
      resourceRequirements: parsed.resourceRequirements || [],
      potentialObstacles: parsed.potentialObstacles || [],
      expectedParticipationSummary: parsed.expectedParticipationSummary,
      limitations: parsed.limitations || [
        "Community actions reduce localized exposure but do not alter macro-meteorological ambient AQI.",
      ],
      isAiGenerated: true,
      generatedAt: new Date().toISOString(),
    });

    if (!validated.success) {
      console.warn(
        "[Community Advisor] Gemini response failed Zod validation:",
        validated.error.format()
      );
      return generateDeterministicCommunityActionPlan(params);
    }

    return validated.data;
  } catch (err: unknown) {
    console.warn(
      "[Community Advisor] AI generation failed or encountered error:",
      err instanceof Error ? err.message : String(err)
    );
    return generateDeterministicCommunityActionPlan(params);
  }
}
