import {
  CommunityIntervention,
  InterventionOutcomeAssessment,
  CommunityRecommendation,
  InterventionCategory,
  EvaluationStatus,
  EvidenceQuality,
} from "@/types/community-intervention";

export class InterventionRecommendationEngine {
  public static generateRecommendation(
    intervention: CommunityIntervention,
    assessment: InterventionOutcomeAssessment
  ): CommunityRecommendation {
    const id = `rec-${intervention.id}-${Date.now().toString(36)}`;
    const category = intervention.category;
    const status = assessment.evaluationStatus;
    const quality = assessment.evidenceQuality;

    const guidance = this.deriveGuidance(category, status, quality, assessment);

    return {
      id,
      interventionId: intervention.id,
      category,
      evaluationStatus: status,
      status,
      evidenceQuality: quality,
      actionTitle: guidance.headline,
      headline: guidance.headline,
      guidance: guidance.summary,
      summary: guidance.summary,
      nextSteps: guidance.actionItems,
      actionItems: guidance.actionItems,
      causalityNote:
        "Advisory Notice: These recommendations are heuristic operational suggestions based on observational air quality comparisons. Local ambient air quality is influenced by regional meteorological boundaries, seasonal temperature inversions, and background transport. Temporal correlation does not establish certified intervention causation.",
      scientificCaution:
        "Advisory Notice: These recommendations are heuristic operational suggestions based on observational air quality comparisons. Local ambient air quality is influenced by regional meteorological boundaries, seasonal temperature inversions, and background transport. Temporal correlation does not establish certified intervention causation.",
      suggestedNextInterventions: guidance.suggestedNextInterventions,
    };
  }

  private static deriveGuidance(
    category: InterventionCategory,
    status: EvaluationStatus,
    quality: EvidenceQuality,
    assessment: InterventionOutcomeAssessment
  ): {
    headline: string;
    summary: string;
    actionItems: string[];
    suggestedNextInterventions: string[];
  } {
    if (status === "insufficient_data") {
      return {
        headline: "Establish Structured Baseline & Follow-Up Telemetry",
        summary:
          assessment.missingDataExplanation ||
          "Assessment requires at least one valid baseline observation and one follow-up observation on an identical scale before trend analysis can be performed.",
        actionItems: [
          "Deploy or designate a regular observation station within the intervention's geographic scope.",
          "Record baseline measurements during the same time window (e.g. 07:00-09:00 or 20:00-22:00) as planned activities.",
          "Ensure both baseline and post-intervention readings utilize the same measurement provider and physical metric.",
        ],
        suggestedNextInterventions: [
          "Establish permanent community indicative sensor node",
          "Conduct 7-day standardized baseline monitoring study",
        ],
      };
    }

    if (status === "non_comparable") {
      return {
        headline: "Harmonize Measurement Scale and Monitoring Station",
        summary: `Observations could not be compared directly due to methodology or scale divergence: ${assessment.comparabilityReasons.join("; ")}.`,
        actionItems: [
          "Align observation scales: do not compare raw concentrations (µg/m³) against ordinal index scores (OpenWeather 1–5).",
          "Ensure both observation sets use the exact same station coordinates or provider methodology.",
          "Re-evaluate using a standardized sensor pair with overlapping temporal coverage.",
        ],
        suggestedNextInterventions: [
          "Re-run evaluation filtering strictly by regulatory CAAQMS reference readings",
          "Calibrate indicative low-cost sensors against local regulatory monitors",
        ],
      };
    }

    if (status === "observed_improvement") {
      const deltaText = assessment.numericalDelta?.percentageChange !== null && assessment.numericalDelta?.percentageChange !== undefined
        ? `with a recorded concentration drop of ${Math.abs(assessment.numericalDelta.percentageChange).toFixed(1)}%`
        : "with an improvement in categorical air quality index tier";

      return {
        headline: `Sustain and Consolidate Intervention Protocol (${this.formatCategory(category)})`,
        summary: `Observational comparison indicates localized ambient improvement during or after the intervention window, ${deltaText}. Note that meteorological factors (such as wind clearance) may also have contributed.`,
        actionItems: [
          `Maintain operational cadence for "${this.formatCategory(category)}" across peak exposure hours.`,
          "Log continuous follow-up measurements over 14 additional days to determine persistence beyond short-term weather shifts.",
          "Document volunteer participation density and share operational playbooks with neighboring RWAs/schools.",
        ],
        suggestedNextInterventions: [
          "Extend operational window to adjacent vulnerable corridors",
          "Introduce complementary vegetation and misting buffer zones",
        ],
      };
    }

    if (status === "observed_worsening") {
      const deltaText = assessment.numericalDelta?.percentageChange !== null && assessment.numericalDelta?.percentageChange !== undefined
        ? `recorded an increase of ${assessment.numericalDelta.percentageChange.toFixed(1)}%`
        : "showed a worsening categorical index tier";

      return {
        headline: "Investigate Regional Confounders & Escalate Precautionary Measures",
        summary: `Follow-up telemetry ${deltaText}. This pattern is characteristic of regional winter stagnation, boundary-layer contraction, or upwind emission plumes overriding localized community mitigation.`,
        actionItems: [
          "Verify regional CPCB/EPA station trends to assess whether worsening was city-wide or strictly localized.",
          "Issue immediate precautionary advisories: restrict high-intensity outdoor activity for students and vulnerable residents.",
          "Inspect local perimeter for unauthorized biomass burning or localized generator emissions that could offset mitigation efforts.",
        ],
        suggestedNextInterventions: [
          "Deploy emergency indoor HEPA filtration in community common halls",
          "Coordinate with municipal ward authorities on strict anti-burning enforcement",
        ],
      };
    }

    // Default: no_clear_change
    return {
      headline: "Maintain Long-Term Monitoring & Scale Up Community Participation",
      summary:
        "Ambient levels remained within the application-defined change tolerance band (±5.0%) between baseline and follow-up periods. This descriptive threshold reflects product-level tolerance rather than proof that meteorological background noise has been eliminated. Individual community actions require cumulative time and regional alignment to yield detectable ambient shifts.",
      actionItems: [
        "Continue consistent intervention protocols without premature discontinuation.",
        "Expand participant compliance: increase volunteer or enforcement coverage across the intervention zone.",
        "Aggregate multiple weeks of data to smooth out day-to-day meteorological fluctuation.",
      ],
      suggestedNextInterventions: [
        "Broaden intervention perimeter to cover peripheral vehicular ingress routes",
        "Form multi-society alliance for joint green buffer maintenance",
      ],
    };
  }

  private static formatCategory(category: InterventionCategory): string {
    switch (category) {
      case "low_emission_transportation":
        return "Low-Emission Transportation";
      case "community_energy_conservation":
        return "Community Energy Conservation";
      case "waste_reduction_and_segregation":
        return "Waste Reduction & Anti-Burning";
      case "indoor_air_quality_improvement":
        return "Indoor Air Quality Improvement";
      case "green_space_and_vegetation":
        return "Green Space & Urban Canopy";
      case "pollution_awareness_activities":
        return "Pollution Awareness";
      default:
        return category;
    }
  }
}
