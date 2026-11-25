import { CommunityObservation } from "@/types/community";
import {
  ActionCategory,
  CommunityAction,
  IntendedParticipantGroup,
  PollutionResponseClassification,
  PollutionTier,
  ResponseTier,
} from "@/types/community-action";
import { getAllCommunityActions } from "./action-library";
import { classifyPollutionResponse } from "./pollution-response";

export interface ActionRecommendationOptions {
  observation?: CommunityObservation | null;
  targetGroup?: IntendedParticipantGroup;
  preferredCategory?: ActionCategory;
  limit?: number;
}

export interface RecommendedActionItem {
  action: CommunityAction;
  relevanceScore: number;
  relevanceRationale: string;
}

export interface RecommendationResult {
  responseClassification: PollutionResponseClassification;
  actions: RecommendedActionItem[];
  totalAvailable: number;
}

/**
 * Maps a deterministic response tier to matching action pollution tiers.
 */
function getMatchingPollutionTiers(tier: ResponseTier): PollutionTier[] {
  switch (tier) {
    case "emergency_response":
      return ["severe", "high", "all"];
    case "active_curtailment":
      return ["high", "moderate", "all"];
    case "preventive_advisory":
      return ["moderate", "low", "all"];
    case "baseline":
      return ["low", "moderate", "all"];
    case "unknown":
    default:
      return ["all", "moderate"];
  }
}

/**
 * Deterministically recommends community actions matching the active pollution tier,
 * stakeholder group, and category preferences.
 */
export function recommendCommunityActions(
  options: ActionRecommendationOptions = {}
): RecommendationResult {
  const { observation = null, targetGroup, preferredCategory, limit = 6 } = options;

  const classification = classifyPollutionResponse(observation);
  const matchingTiers = getMatchingPollutionTiers(classification.responseTier);
  const allActions = getAllCommunityActions();

  // 1. Filter actions
  const filtered = allActions.filter((action) => {
    // Category filter
    if (preferredCategory && action.category !== preferredCategory) {
      return false;
    }

    // Target group filter
    if (targetGroup && !action.intendedParticipants.includes(targetGroup)) {
      return false;
    }

    // Tier applicability filter
    const matchesTier = action.applicablePollutionTiers.some((t) =>
      matchingTiers.includes(t)
    );
    return matchesTier;
  });

  // 2. Score and rank actions deterministically
  const scored = filtered.map((action): RecommendedActionItem => {
    let score = 50;
    let rationale = "General community environmental stewardship action.";

    if (classification.responseTier === "emergency_response") {
      if (action.applicablePollutionTiers.includes("severe")) {
        score += 40;
        rationale =
          "High Priority Emergency Action: Direct immediate exposure reduction during severe winter smog episodes.";
      } else if (action.category === "indoor_air" || action.id === "comm_remote_work_smog") {
        score += 30;
        rationale =
          "Protective Priority: Reduces personal inhalation exposure while outdoor air remains hazardous.";
      } else if (action.id === "comm_anti_open_burning" || action.id === "comm_responsible_generator") {
        score += 35;
        rationale =
          "Curtailment Priority: Halts acute ground-level toxic emission plumes in residential areas.";
      }
    } else if (classification.responseTier === "active_curtailment") {
      if (action.category === "transportation" || action.id === "comm_idle_reduction") {
        score += 30;
        rationale =
          "Traffic Curtailment Priority: Alleviates rush-hour emissions and localized roadway congestion plumes.";
      } else if (action.category === "indoor_air") {
        score += 25;
        rationale =
          "Indoor Protection: Maintains safe indoor breathable air during elevated ambient pollution.";
      }
    } else if (classification.responseTier === "preventive_advisory") {
      if (action.category === "household_energy" || action.category === "waste_management") {
        score += 25;
        rationale =
          "Preventive Stewardship: Lowers background community load and diverts combustible biomass.";
      } else if (action.id === "comm_active_micro_mobility") {
        score += 20;
        rationale =
          "Micro-Mobility Window: Suitable for short errands during afternoon solar dispersion hours.";
      }
    } else {
      // baseline
      if (action.id === "comm_active_micro_mobility" || action.id === "comm_community_composting") {
        score += 30;
        rationale =
          "Clean Air Opportunity: Ideal conditions for active community engagement, outdoor recreation, and pit setup.";
      } else if (action.category === "household_energy") {
        score += 20;
        rationale =
          "Long-term Decarbonization: Standardizes energy efficiency routines during clean conditions.";
      }
    }

    // Boost score if specific target group requested and action matches well
    if (targetGroup && action.intendedParticipants[0] === targetGroup) {
      score += 10;
    }

    return {
      action,
      relevanceScore: score,
      relevanceRationale: rationale,
    };
  });

  // Sort by score descending, then by action title alphabetically for stability
  scored.sort((a, b) => {
    if (b.relevanceScore !== a.relevanceScore) {
      return b.relevanceScore - a.relevanceScore;
    }
    return a.action.title.localeCompare(b.action.title);
  });

  return {
    responseClassification: classification,
    actions: scored.slice(0, limit),
    totalAvailable: scored.length,
  };
}
