import {
  VentilationRecommendation,
  VentilationStatus,
  VentilationType,
} from "@/types/indoor-air";
import { EnvironmentalContextSnapshot } from "@/types/assistant";

export interface VentilationDecisionParams {
  contextSnapshot: EnvironmentalContextSnapshot;
  ventilationType?: VentilationType;
}

/**
 * Standard indoor air pollutant accumulation warning.
 * Always emphasized regardless of whether windows are kept open or closed.
 */
export const INDOOR_BUILDUP_WARNING =
  "Closing exterior windows reduces outdoor smog infiltration, but indoor activities (cooking, unvented heating, human respiration) cause rapid accumulation of indoor pollutants, moisture, and CO2. Always run local exhaust fans in kitchens and bathrooms when cooking or showering, even when windows are shut.";

/**
 * Deterministic Ventilation Decision Engine.
 *
 * Rules:
 * 1. Insufficient Telemetry:
 *    - If outdoor data is unavailable, return `insufficient_outdoor_data` with precautionary guidance.
 * 2. Favorable Outdoor Air:
 *    - OpenWeather <= 2, PM2.5 <= 30 µg/m³, and CPCB subIndex <= 100 -> `ventilate_when_appropriate`.
 * 3. Elevated/Severe Outdoor Air:
 *    - OpenWeather >= 4, PM2.5 > 60 µg/m³, or CPCB subIndex > 200:
 *      - If mechanical ventilation or mixed is available -> `use_filtered_ventilation_if_available`.
 *      - If windows_only or exhaust_fans only -> `keep_windows_closed_during_high_pollution`.
 * 4. Moderate Outdoor Air:
 *    - OpenWeather 3, PM2.5 31–60 µg/m³, or CPCB subIndex 101–200:
 *      - If mechanical ventilation -> `use_filtered_ventilation_if_available`.
 *      - Otherwise -> `keep_windows_closed_during_high_pollution` with note on midday window opportunity.
 */
export function evaluateVentilationDecision({
  contextSnapshot,
  ventilationType = "windows_only",
}: VentilationDecisionParams): VentilationRecommendation {
  const generatedAt = new Date().toISOString();

  // 1. Check telemetry availability
  if (!contextSnapshot.isAvailable || contextSnapshot.pollutants?.pm25 === undefined) {
    return {
      status: "insufficient_outdoor_data",
      headline: "Outdoor Telemetry Unavailable — Exercise Caution",
      summary:
        "Live outdoor air quality data is currently unavailable for your selected location.",
      rationale:
        "Without verified outdoor telemetry, opening windows during high-smog seasons poses an unquantified exposure risk. If cooking or using bathrooms, run local exhaust fans to purge indoor contaminants.",
      outdoorConditionSummary:
        "Outdoor telemetry is currently unavailable or unverified.",
      cautions: [
        "Do not keep rooms sealed indefinitely without running local exhaust fans during cooking or showering.",
        "Watch for indoor stuffiness and CO2 accumulation if multiple people occupy closed spaces.",
        "Avoid indoor combustion (incense, dhoop, mosquito coils) that elevates indoor particulate levels.",
      ],
      indoorBuildupWarning: INDOOR_BUILDUP_WARNING,
      generatedAt,
    };
  }

  const pm25 = contextSnapshot.pollutants.pm25;
  const openWeatherIndex = contextSnapshot.openWeatherIndex ?? 3;
  const cpcbSubIndex = contextSnapshot.cpcbIndicative?.subIndex;
  const cpcbCategory = contextSnapshot.cpcbIndicative?.category ?? "Unknown";

  const outdoorSummary = `Outdoor PM2.5 is ${pm25.toFixed(1)} µg/m³ (OpenWeather Index: ${openWeatherIndex}/5, CPCB Indicative: ${cpcbCategory}${cpcbSubIndex ? ` [${Math.round(cpcbSubIndex)}]` : ""}).`;

  // 2. Favorable Outdoor Conditions
  const isClean =
    openWeatherIndex <= 2 &&
    pm25 <= 30 &&
    (cpcbSubIndex === undefined || cpcbSubIndex <= 100);

  if (isClean) {
    return {
      status: "ventilate_when_appropriate",
      headline: "Favorable Outdoor Conditions — Ventilate Naturally",
      summary:
        "Outdoor particulate levels are relatively low. Open windows for natural cross-ventilation.",
      rationale:
        "Natural air exchange dilutes accumulated indoor CO2, moisture, and cooking aerosols with relatively cleaner outdoor air. Early to mid-afternoon hours (12:00–16:00 IST) are optimal when daytime solar warming breaks shallow thermal inversions.",
      outdoorConditionSummary: outdoorSummary,
      cautions: [
        "Avoid opening windows if immediate local outdoor sources (e.g. nearby trash burning or heavy idling traffic) are visible.",
        "Close windows before late afternoon/evening rush hour as nocturnal inversions begin to trap vehicle emissions.",
        "Use window screens or mesh nets to keep out insects and coarse dust.",
      ],
      indoorBuildupWarning: INDOOR_BUILDUP_WARNING,
      generatedAt,
    };
  }

  // 3. Elevated Outdoor Conditions (Moderate, Poor, Very Poor, Severe)
  const isMechanical =
    ventilationType === "mechanical_ventilation" || ventilationType === "mixed";

  if (isMechanical) {
    return {
      status: "use_filtered_ventilation_if_available",
      headline: "Elevated Outdoor Smog — Filtered Mechanical Ventilation Recommended",
      summary:
        "Outdoor particulate levels are elevated. Keep exterior windows closed and rely on mechanical ventilation with certified filtration or recirculating HEPA purifiers.",
      rationale:
        "Opening windows will rapidly admit fine particulate matter (PM2.5) into your home. Mechanical ventilation equipped with HEPA or high-MERV (MERV 13+) filters supplies fresh, scrubbed air without admitting particulate smog.",
      outdoorConditionSummary: outdoorSummary,
      cautions: [
        "Ensure mechanical ventilation intake filters and indoor HEPA filters are inspected and replaced according to schedule.",
        "Ensure kitchen chimney or exhaust fans vent to the exterior rather than recirculating fumes inside.",
        "Inspect exterior window and balcony door seals for noticeable drafts.",
      ],
      indoorBuildupWarning: INDOOR_BUILDUP_WARNING,
      generatedAt,
    };
  }

  // 4. Elevated Outdoor Conditions with Windows Only / Exhaust Fans Only
  return {
    status: "keep_windows_closed_during_high_pollution",
    headline: "Elevated Outdoor Smog — Keep Windows Closed",
    summary:
      "Outdoor PM2.5 levels are elevated. Keep exterior windows and balcony doors closed to minimize smog infiltration.",
    rationale:
      "Infiltration of fine combustion soot and particulate matter through open windows poses acute respiratory risks. Keep windows firmly latched and use indoor recirculating filtration where possible.",
    outdoorConditionSummary: outdoorSummary,
    cautions: [
      "Never keep the house completely sealed without running kitchen exhaust fans during cooking; trapped cooking aerosols pose immediate hazards.",
      "Crack interior doors between rooms to allow passive air volume buffering and mitigate rapid CO2 concentration.",
      "Clean hard floors with damp microfiber mopping rather than dry broom sweeping to avoid resuspending indoor dust.",
    ],
    indoorBuildupWarning: INDOOR_BUILDUP_WARNING,
    generatedAt,
  };
}

