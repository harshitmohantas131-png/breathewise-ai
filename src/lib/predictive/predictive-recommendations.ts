import {
  PredictiveForecast,
  PredictiveRecommendation,
  PredictiveRiskAssessment,
} from "@/types/predictive";

export class PredictiveRecommendationsEngine {
  /**
   * Generates actionable preparedness guidance based on empirical prediction and risk posture.
   */
  public static generateRecommendations(params: {
    forecast: PredictiveForecast | null;
    risk: PredictiveRiskAssessment | null;
    currentValue: number | null;
    pollutant?: string;
  }): PredictiveRecommendation[] {
    const { forecast, risk, currentValue } = params;
    const recommendations: PredictiveRecommendation[] = [];

    const riskClass = risk?.riskClassification || "indeterminate";
    const trend = forecast?.trendClassification || "insufficient_data";
    const horizon = forecast?.predictionHorizon || "6h";
    const horizonHours = forecast?.horizonHours || 6;
    const isIncreasing = trend === "increasing";
    const isCriticalOrHigh = riskClass === "critical" || riskClass === "high";

    const baseLimitation =
      "Precautionary preparedness guidance only. These operational suggestions do not constitute statutory emergency directives or medical advice. Consult medical professionals for clinical respiratory management.";

    // 1. Routine Adjustment Recommendation
    if (isCriticalOrHigh || isIncreasing) {
      recommendations.push({
        id: `rec-routine-${Date.now()}-1`,
        assessmentId: risk?.id,
        forecastId: forecast?.id,
        category: "routine_adjustment",
        priority: isCriticalOrHigh ? "urgent_precaution" : "caution",
        title: isCriticalOrHigh ? `Reschedule Outdoor Workouts & Commutes (${horizon} Window)` : `Optimize Travel & Outdoor Windows`,
        actionableGuidance: [
          `Shift strenuous outdoor aerobic exercise (running, cycling) indoors or postpone until surface boundary layers ventilate.`,
          `If commuting during the next ${horizonHours} hours, travel with vehicle windows rolled up and cabin air recirculation switched on.`,
          `Plan essential outdoor errands before anticipated particulate escalation peaks.`,
        ],
        targetAudience: "Daily commuters, athletes, school-going families, and outdoor workers.",
        rationale: `Trajectory shows ${trend} pollution levels with ${riskClass} risk classification over the next ${horizon}.`,
        limitationsNotice: baseLimitation,
      });
    } else {
      recommendations.push({
        id: `rec-routine-${Date.now()}-1`,
        assessmentId: risk?.id,
        forecastId: forecast?.id,
        category: "routine_adjustment",
        priority: "advisory",
        title: "Standard Outdoor Routine Clearance",
        actionableGuidance: [
          "Normal outdoor commuting and recreational activities are supported under current baseline trends.",
          "Monitor neighborhood stations periodically if local wind patterns drop during late evening.",
        ],
        targetAudience: "General community population.",
        rationale: "Projected air quality remains within manageable moderate or low tiers.",
        limitationsNotice: baseLimitation,
      });
    }

    // 2. Indoor Air Safeguard Recommendation
    if (isCriticalOrHigh || isIncreasing || (currentValue && currentValue > 60)) {
      recommendations.push({
        id: `rec-indoor-${Date.now()}-2`,
        assessmentId: risk?.id,
        forecastId: forecast?.id,
        category: "indoor_air_safeguard",
        priority: isCriticalOrHigh ? "caution" : "advisory",
        title: "Seal Building Envelope & Schedule HEPA Air Purification",
        actionableGuidance: [
          "Latch exterior windows and balcony doors to prevent ambient smog infiltration before nocturnal inversion settles.",
          "Operate certified mechanical HEPA purifiers continuously in primary bedrooms and living areas on medium fan speed.",
          "Refrain from indoor incense, candle burning, unvented frying, or mosquito coils that introduce secondary particulate spikes.",
        ],
        targetAudience: "Households, apartment residents, and office facilities.",
        rationale: "Indoor source control and mechanical filtration prevent ambient spikes from penetrating enclosed breathing zones.",
        limitationsNotice: baseLimitation,
      });
    } else {
      recommendations.push({
        id: `rec-indoor-${Date.now()}-2`,
        assessmentId: risk?.id,
        forecastId: forecast?.id,
        category: "indoor_air_safeguard",
        priority: "advisory",
        title: "Afternoon Ventilation Window Opportunity",
        actionableGuidance: [
          "Utilize midday hours (12:00–15:00) for cross-ventilation if outdoor air remains clean, clearing indoor CO2 buildup.",
          "Inspect HEPA pre-filters and verify air purifiers are clean and ready for evening operation.",
        ],
        targetAudience: "Households and indoor building managers.",
        rationale: "Midday thermal solar heating breaks shallow inversions, creating safe ventilation windows.",
        limitationsNotice: baseLimitation,
      });
    }

    // 3. Community Vigilance Recommendation
    if (isIncreasing || isCriticalOrHigh) {
      recommendations.push({
        id: `rec-community-${Date.now()}-3`,
        assessmentId: risk?.id,
        forecastId: forecast?.id,
        category: "community_vigilance",
        priority: "caution",
        title: "Mobilize Neighborhood Anti-Burning & Low-Emission Vigilance",
        actionableGuidance: [
          "Deploy RWA community marshals to monitor peripheral roads against night waste and leaf burning.",
          "Provide warm blankets and indoor shelter to night security guards to eliminate open wood-fire warming.",
          "Coordinate neighborhood carpooling and encourage electric public transit over single-occupancy diesel vehicles.",
        ],
        targetAudience: "Resident Welfare Associations (RWAs), building marshals, and local volunteers.",
        rationale: "Localized combustion curbs directly lower near-ground emissions when atmospheric dispersion is low.",
        limitationsNotice: baseLimitation,
      });
    } else {
      recommendations.push({
        id: `rec-community-${Date.now()}-3`,
        assessmentId: risk?.id,
        forecastId: forecast?.id,
        category: "community_vigilance",
        priority: "advisory",
        title: "Maintain Routine Neighborhood Air Stewardship",
        actionableGuidance: [
          "Maintain routine community greening, street dust suppression, and neighborhood composting.",
          "Encourage shared rides and active walking/cycling corridors while air quality remains within acceptable thresholds.",
        ],
        targetAudience: "Community members and local neighborhood associations.",
        rationale: "Proactive baseline stewardship prevents localized emission spikes.",
        limitationsNotice: baseLimitation,
      });
    }

    // 4. Sensitive Group Precaution
    recommendations.push({
      id: `rec-sensitive-${Date.now()}-4`,
      assessmentId: risk?.id,
      forecastId: forecast?.id,
      category: "sensitive_group_precaution",
      priority: isCriticalOrHigh ? "urgent_precaution" : "advisory",
      title: isCriticalOrHigh ? "High Alert for Sensitive & Vulnerable Groups" : "General Health Protective Awareness",
      actionableGuidance: [
        "Individuals with asthma, COPD, cardiovascular conditions, elderly citizens, and infants should avoid all strenuous outdoor exertion.",
        "Ensure prescribed bronchodilator rescue inhalers and respiratory medicines are within immediate reach.",
        "Wear a well-fitted, certified N95 or FFP2 particulate respirator if travel through high-traffic corridors is unavoidable.",
      ],
      targetAudience: "Children, elderly individuals, pregnant women, and people with pre-existing cardiopulmonary conditions.",
      rationale: `Air quality trajectory suggests ${riskClass} vulnerability tier; fine particulates exacerbate airway inflammation.`,
      limitationsNotice: baseLimitation,
    });

    return recommendations;
  }
}
