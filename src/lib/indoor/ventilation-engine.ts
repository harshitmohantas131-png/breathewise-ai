import {
  VentilationRecommendation,
  VentilationStatus,
  VentilationType,
} from "@/types/indoor-air";
import { EnvironmentalContextSnapshot } from "@/types/assistant";

export interface VentilationDecisionParams {
  contextSnapshot: EnvironmentalContextSnapshot;
  ventilationType?: VentilationType;
  /**
   * Reference time in epoch ms for evaluating staleness (defaults to Date.now()).
   * Configurable for deterministic testing.
   */
  referenceTimeMs?: number;
  /**
   * Maximum acceptable age of telemetry before marking as stale (defaults to 3 hours).
   */
  maxAgeMs?: number;
}

/**
 * Standard indoor air pollutant accumulation warning.
 * Always emphasized regardless of whether windows are kept open or closed.
 */
export const INDOOR_BUILDUP_WARNING =
  "Closing exterior windows reduces outdoor smog infiltration, but indoor activities (cooking, unvented heating, human respiration) cause rapid accumulation of indoor pollutants, moisture, and CO2. Always run local exhaust fans in kitchens and bathrooms when cooking or showering, even when windows are shut. Do not attempt to seal the home indefinitely.";

/**
 * Maximum allowable telemetry age (3 hours in milliseconds).
 * NOTE: This 3-hour limit is a conservative BreatheWiseAI internal application design policy
 * to avoid recommending window opening based on stale observations during rapid diurnal smog shifts.
 * It is NOT an official regulatory standard or threshold set by WHO, CPCB, or US EPA.
 */
export const DEFAULT_MAX_TELEMETRY_AGE_MS = 3 * 60 * 60 * 1000;

/**
 * Checks if telemetry data is valid, non-negative, finite, and fresh.
 */
export function validateTelemetryFreshness(
  snapshot: EnvironmentalContextSnapshot,
  referenceTimeMs: number = Date.now(),
  maxAgeMs: number = DEFAULT_MAX_TELEMETRY_AGE_MS
): {
  isValid: boolean;
  reason?: string;
} {
  if (!snapshot.isAvailable) {
    return {
      isValid: false,
      reason: snapshot.unavailabilityReason || "Outdoor telemetry is currently unavailable.",
    };
  }

  const pm25 = snapshot.pollutants?.pm25;
  if (
    pm25 === undefined ||
    typeof pm25 !== "number" ||
    isNaN(pm25) ||
    !isFinite(pm25) ||
    pm25 < 0
  ) {
    return {
      isValid: false,
      reason: "Outdoor PM2.5 measurement is missing, non-numeric, or negative.",
    };
  }

  if (!snapshot.timestamp) {
    return {
      isValid: false,
      reason: "Telemetry observation timestamp is missing.",
    };
  }

  const timestampMs = new Date(snapshot.timestamp).getTime();
  if (isNaN(timestampMs)) {
    return {
      isValid: false,
      reason: "Telemetry observation timestamp is malformed.",
    };
  }

  const ageMs = referenceTimeMs - timestampMs;
  // If timestamp is from the future by more than 5 minutes (clock skew tolerance)
  if (ageMs < -5 * 60 * 1000) {
    return {
      isValid: false,
      reason: "Telemetry observation timestamp appears in the future.",
    };
  }

  if (ageMs > maxAgeMs) {
    const ageHours = (ageMs / (60 * 60 * 1000)).toFixed(1);
    return {
      isValid: false,
      reason: `Telemetry observation is stale (${ageHours} hours old; exceeds BreatheWiseAI application freshness policy of ${(maxAgeMs / 3600000).toFixed(0)} hours. Note: this 3-hour limit is a conservative BreatheWiseAI application design policy to avoid acting on outdated telemetry during rapid winter smog shifts, not an official regulatory threshold set by WHO, CPCB, or US EPA).`,
    };
  }

  return { isValid: true };
}

/**
 * Deterministic Ventilation Decision Engine.
 *
 * RIGOROUS SCALE SEPARATION:
 * 1. OpenWeather Qualitative Scale (1–5): 1=Good, 2=Fair, 3=Moderate, 4=Poor, 5=Very Poor.
 * 2. CPCB Indicative Sub-Index (0–500): Derived from instantaneous surface PM2.5, NOT official 24-hr CPCB NAQI.
 * 3. US EPA AQI (0–500): Separate breakpoints and categories.
 * 4. Raw PM2.5 concentration: Mass concentration in µg/m³.
 *
 * RULES & SAFETY PRINCIPLES:
 * - Stale, missing, or invalid data produces `insufficient_outdoor_data`.
 * - Never advise sealing a home indefinitely or hermetically; fresh air exchange is mandatory to prevent CO2 and moisture buildup.
 * - Do not invent universally safe window opening durations; ventilation timing depends on room volume, air exchange, and outdoor fluctuations.
 */
export function evaluateVentilationDecision({
  contextSnapshot,
  ventilationType = "windows_only",
  referenceTimeMs = Date.now(),
  maxAgeMs = DEFAULT_MAX_TELEMETRY_AGE_MS,
}: VentilationDecisionParams): VentilationRecommendation {
  const generatedAt = new Date().toISOString();

  // 1. Check telemetry validity and freshness
  const freshnessCheck = validateTelemetryFreshness(
    contextSnapshot,
    referenceTimeMs,
    maxAgeMs
  );

  if (!freshnessCheck.isValid) {
    return {
      status: "insufficient_outdoor_data",
      headline: "Outdoor Telemetry Unavailable or Stale — Exercise Caution",
      summary:
        "Live verified outdoor air quality data is currently unavailable, invalid, or stale for your selected location.",
      rationale: `Without verified, timely outdoor telemetry (${freshnessCheck.reason}), opening windows during high-smog seasons poses an unquantified exposure risk. If cooking or using bathrooms, run local exterior exhaust fans to purge indoor contaminants. Do not seal the home indefinitely.`,
      outdoorConditionSummary:
        freshnessCheck.reason || "Outdoor telemetry is currently unavailable or unverified.",
      cautions: [
        "Do not keep rooms sealed indefinitely without running local exhaust fans during cooking or showering.",
        "Watch for indoor stuffiness, fatigue, and CO2 accumulation if multiple occupants share closed spaces.",
        "Avoid indoor combustion (incense, dhoop, mosquito coils, unvented heating) that elevates indoor particulate levels.",
        "Rely on certified recirculating HEPA air purifiers where available until fresh telemetry is verified.",
      ],
      indoorBuildupWarning: INDOOR_BUILDUP_WARNING,
      generatedAt,
    };
  }

  // Safe to access pm25 after freshnessCheck
  const pm25 = contextSnapshot.pollutants!.pm25!;
  const openWeatherIndex = contextSnapshot.openWeatherIndex;
  const cpcbSubIndex = contextSnapshot.cpcbIndicative?.subIndex;
  const cpcbCategory = contextSnapshot.cpcbIndicative?.category ?? "Unspecified";

  // Formulate clear, scale-separated summary
  const outdoorSummary = `Outdoor PM2.5: ${pm25.toFixed(1)} µg/m³; OpenWeather qualitative scale: ${
    openWeatherIndex !== undefined ? `${openWeatherIndex}/5 (${contextSnapshot.openWeatherCategory ?? "Categorized"})` : "Not provided"
  }; CPCB indicative sub-index: ${
    cpcbSubIndex !== undefined ? `${Math.round(cpcbSubIndex)}/500 (${cpcbCategory})` : "Not provided"
  }.`;

  // 2. Favorable Outdoor Conditions Evaluation
  // Evaluates independent scales without mixing thresholds:
  // - OpenWeather scale: 1 (Good) or 2 (Fair)
  // - Raw PM2.5: <= 30 µg/m³ (CPCB 24-hr 'Good' threshold)
  // - CPCB indicative sub-index: <= 100 ('Good' or 'Satisfactory')
  const isOpenWeatherClean = openWeatherIndex === undefined || openWeatherIndex <= 2;
  const isPm25Clean = pm25 <= 30;
  const isCpcbClean = cpcbSubIndex === undefined || cpcbSubIndex <= 100;

  const isFavorableOutdoor = isOpenWeatherClean && isPm25Clean && isCpcbClean;

  if (isFavorableOutdoor) {
    return {
      status: "ventilate_when_appropriate",
      headline: "Favorable Outdoor Conditions — Natural Ventilation Permitted",
      summary:
        "Outdoor particulate levels are relatively low across monitored metrics. Natural cross-ventilation can be utilized to freshen indoor air.",
      rationale:
        "Natural air exchange dilutes accumulated indoor CO2, moisture, and cooking aerosols with relatively cleaner outdoor air. Early to mid-afternoon hours (12:00–16:00 IST) are typically optimal in winter when solar heating breaks shallow nocturnal inversions. Duration should be adjusted based on comfort, room size, and visible outdoor sources.",
      outdoorConditionSummary: outdoorSummary,
      cautions: [
        "Avoid opening windows if immediate local outdoor sources (e.g. nearby biomass burning, street construction, or heavy idling traffic) are visible.",
        "Close windows before late afternoon and evening rush hours as surface cooling and nocturnal inversions begin to trap vehicle exhaust.",
        "Use window screens or mesh nets to keep out insects, pollen, and coarse dust.",
        "Ventilation timing is context-dependent: do not assume outdoor air remains clean throughout the entire day.",
      ],
      indoorBuildupWarning: INDOOR_BUILDUP_WARNING,
      generatedAt,
    };
  }

  // 3. Elevated Outdoor Conditions Evaluation
  // If mechanical ventilation with certified filtration or mixed ventilation is installed:
  const isMechanical =
    ventilationType === "mechanical_ventilation" || ventilationType === "mixed";

  if (isMechanical) {
    return {
      status: "use_filtered_ventilation_if_available",
      headline: "Elevated Outdoor Smog — Filtered Mechanical Ventilation Recommended",
      summary:
        "Outdoor particulate levels are elevated. Keep exterior windows closed and rely on mechanical ventilation with certified filtration or recirculating HEPA purifiers.",
      rationale:
        "Opening exterior windows will admit fine particulate matter (PM2.5) into living spaces. Mechanical ventilation equipped with certified HEPA or high-MERV (MERV 13+) filters supplies tempered, scrubbed air without admitting particulate smog.",
      outdoorConditionSummary: outdoorSummary,
      cautions: [
        "Ensure mechanical ventilation intake filters and indoor HEPA filters are inspected and replaced according to manufacturer schedules.",
        "Ensure kitchen chimney or exhaust fans vent to the exterior rather than recirculating fumes inside.",
        "Do not seal the home indefinitely without mechanical air exchange; verify that filtered ventilation is active and operating.",
        "Inspect exterior window and balcony door seals for noticeable drafts.",
      ],
      indoorBuildupWarning: INDOOR_BUILDUP_WARNING,
      generatedAt,
    };
  }

  // 4. Elevated Outdoor Conditions with Windows Only / Exhaust Fans Only
  return {
    status: "keep_windows_closed_during_high_pollution",
    headline: "Elevated Outdoor Smog — Restrict Natural Window Infiltration",
    summary:
      "Outdoor PM2.5 levels are elevated. Keep exterior windows and balcony doors closed during smog peaks to minimize outdoor infiltration.",
    rationale:
      "Infiltration of fine combustion soot and particulate matter through open windows poses substantial respiratory exposure. Keep exterior windows latched during high-pollution hours and rely on indoor recirculating HEPA filtration where available. Fresh air exchange remains necessary, but should be managed carefully rather than sealing the structure indefinitely.",
    outdoorConditionSummary: outdoorSummary,
    cautions: [
      "DO NOT SEAL THE HOME INDEFINITELY: Sealing a residence without ventilation causes rapid accumulation of indoor CO2, humidity, and volatile emissions.",
      "Local exterior exhaust fans in kitchens and bathrooms MUST still be operated during cooking and showering to expel acute localized emissions.",
      "Crack interior doors between rooms to allow passive air volume buffering and mitigate rapid CO2 concentration in occupied bedrooms.",
      "Clean hard floors with damp microfiber mopping rather than dry broom sweeping to avoid resuspending indoor dust.",
      "If indoor air feels stuffy or CO2 rises, consider a brief cross-aeration window during early afternoon when outdoor dispersion is highest.",
    ],
    indoorBuildupWarning: INDOOR_BUILDUP_WARNING,
    generatedAt,
  };
}
