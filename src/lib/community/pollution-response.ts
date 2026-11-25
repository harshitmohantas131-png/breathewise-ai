import { CommunityObservation } from "@/types/community";
import {
  GuidanceReason,
  PollutionResponseClassification,
  ResponseTier,
  TelemetryConfidence,
} from "@/types/community-action";
import { AQIScale } from "@/types/aqi";

const STATUTORY_RESPONSE_DISCLAIMER =
  "Official Notice: Operational response tiers (baseline, preventive advisory, active curtailment, emergency response) are application-defined guidance classifications designed to prioritize community actions; they are not a substitute for statutory notifications under the Graded Response Action Plan (GRAP), municipal emergency directives, or medical advice. BreatheWiseAI does not issue statutory emergency declarations, regulatory stages, or medical diagnoses. Official government notifications, municipal orders, and statutory directives take absolute precedence over this guidance. No health guarantees are provided.";

const TIER_DEFINITIONS: Record<ResponseTier, string> = {
  baseline:
    "Application-defined Tier 1: Clean Air Maintenance & Sustainable Stewardship (routine environmental habits and long-term decarbonization).",
  preventive_advisory:
    "Application-defined Tier 2: Preventive Advisory (moderate air quality precautions and voluntary emission reductions).",
  active_curtailment:
    "Application-defined Tier 3: Active Curtailment (high exposure warning, sensitive group protection, and source reductions).",
  emergency_response:
    "Application-defined Tier 4: Emergency Response (severe smog exposure avoidance, clean-air safe havens, and acute emission curbs).",
  unknown:
    "Application-defined Precautionary Tier: Telemetry unavailable; guidance is advisory only.",
};

/**
 * Classifies pollution severity and derives community operational response tiers
 * across CPCB, US EPA, and OpenWeather scales without scale cross-contamination.
 */
export function classifyPollutionResponse(
  observation: CommunityObservation | null
): PollutionResponseClassification {
  // 1. Handle Missing / Unavailable Telemetry
  if (
    !observation ||
    observation.status === "unavailable" ||
    !observation.reading
  ) {
    return {
      responseTier: "unknown",
      operationalTierDefinition: TIER_DEFINITIONS.unknown,
      isPrecautionaryGuidance: true,
      guidanceReason: "missing_telemetry_precaution",
      scale: "openweather",
      aqiValue: null,
      category: "Unavailable",
      classification: observation?.location?.classification || "modelled_coordinate",
      freshnessStatus: observation?.freshnessStatus || "unknown",
      freshnessAgeMinutes: observation?.freshnessAgeMinutes ?? -1,
      confidence: "none",
      isOfficialRegulatoryReading: false,
      indicativeNotice:
        "Telemetry Unavailable: Upstream monitoring observations are currently unavailable for this coordinate. Guidance represents precautionary baseline advice rather than verified ambient telemetry.",
      headline: "Environmental Telemetry Unavailable (Precautionary Guidance)",
      recommendedCommunityPriorities: [
        "Precautionary Step: Check back when upstream monitoring telemetry becomes available.",
        "Observe visible local conditions and follow standard municipal advisories.",
        "Maintain routine indoor ventilation safety and combustion precautions.",
      ],
      schoolsGuidance:
        "Follow general school environmental policies; verify local municipal smog directives before scheduling major outdoor sports events.",
      rwaGuidance:
        "Encourage general waste segregation and prohibit open burning regardless of telemetry availability.",
      workplaceGuidance:
        "Maintain normal operational schedule while monitoring regional municipal air pollution alerts.",
      statutoryDisclaimer: STATUTORY_RESPONSE_DISCLAIMER,
    };
  }

  const reading = observation.reading;
  const scale = reading.scale;
  const rawAqi = reading.aqi;
  const rawCategory = reading.category ? String(reading.category) : "Unknown";
  const isPhysical = observation.location.classification === "physical_station";
  const isOfficial24Hr = Boolean(reading.metadata?.isOfficial24HrCPCBNAQIAvailable);

  // 2. Telemetry Confidence Evaluation & Precautionary Separation
  let confidence: TelemetryConfidence = "high";
  let freshnessWarning = "";
  const isOutdated = observation.freshnessStatus === "outdated" || observation.freshnessAgeMinutes > 180;
  const isStale = observation.freshnessStatus === "stale" || observation.freshnessAgeMinutes > 60;
  const isPrecautionaryGuidance = isOutdated || isStale;
  const guidanceReason: GuidanceReason = isPrecautionaryGuidance
    ? "stale_telemetry_precaution"
    : "measured_telemetry";

  if (isOutdated) {
    confidence = "low";
    freshnessWarning = `Telemetry is outdated (${observation.freshnessAgeMinutes} minutes old; >3 hours). Particulate concentrations change rapidly under winter inversion dynamics. Guidance is precautionary.`;
  } else if (isStale) {
    confidence = "medium";
    freshnessWarning = `Telemetry is stale (${observation.freshnessAgeMinutes} minutes old). Ambient conditions may have evolved since this reading was recorded. Guidance is precautionary.`;
  }

  // 3. Official vs Indicative Distinction Notice
  const indicativeNotice = isPhysical && isOfficial24Hr
    ? "Official Regulatory CAAQMS Station Reading: Certified continuous 24-hour time-weighted regulatory ambient telemetry."
    : scale === "openweather"
    ? `Indicative Instantaneous Coordinate Estimate (OpenWeather 1–5 qualitative scale; reported index: ${rawAqi}/5). Curated coordinate represents an application-selected reference point, not a physical CAAQMS station or an official 24-hour CPCB NAQI reading.`
    : `Indicative Instantaneous Observation (${scale.toUpperCase()}: ${rawAqi}). Does not constitute a certified statutory 24-hour regulatory average.`;

  // 4. Deterministic Response Tier Evaluation per Scale
  let responseTier: ResponseTier = "baseline";

  if (scale === "openweather") {
    // STRICT: Ordinal qualitative scale 1 to 5. Never treat as continuous 0-500.
    switch (rawAqi) {
      case 1: // Good
        responseTier = "baseline";
        break;
      case 2: // Fair
        responseTier = "preventive_advisory";
        break;
      case 3: // Moderate
        responseTier = "active_curtailment";
        break;
      case 4: // Poor
        responseTier = "active_curtailment";
        break;
      case 5: // Very Poor
        responseTier = "emergency_response";
        break;
      default:
        responseTier = "preventive_advisory";
    }
  } else if (scale === "us-epa") {
    // US EPA Continuous Scale (0 - 500)
    if (rawAqi <= 50) {
      responseTier = "baseline";
    } else if (rawAqi <= 150) {
      responseTier = "preventive_advisory";
    } else if (rawAqi <= 200) {
      responseTier = "active_curtailment";
    } else {
      responseTier = "emergency_response";
    }
  } else {
    // CPCB Indian National AQI (0 - 500)
    if (rawAqi <= 100) {
      responseTier = "baseline";
    } else if (rawAqi <= 200) {
      responseTier = "preventive_advisory";
    } else if (rawAqi <= 300) {
      responseTier = "active_curtailment";
    } else {
      responseTier = "emergency_response";
    }
  }

  // 5. Tier-Specific Guidance & Directives
  let headline = "";
  const priorities: string[] = [];
  let schools = "";
  let rwa = "";
  let workplace = "";

  switch (responseTier) {
    case "emergency_response":
      headline = "Application Operational Tier 4 Emergency Response: Severe Smog Curtailment & Protection";
      priorities.push(
        "Statutory Precedence: Check official CAQM/CPCB/DPCC orders for enforceable legal restrictions; app guidance does not replace statutory orders.",
        "Alert vulnerable community members (elderly, children, respiratory patients) to remain indoors.",
        "Activate community clean-air rooms with True-HEPA air filtration.",
        "Halt all non-essential diesel generator operation and open sweeping.",
        "Enforce zero-idling protocols at all gates and loading zones.",
        "Implement emergency remote-work protocols to minimize outdoor transit exposure."
      );
      schools =
        "Suspend all outdoor morning assemblies, physical education, and sports. Transition to indoor classrooms with sealed doors and active HEPA air filtration. Recommend hybrid/online instruction if municipal advisories mandate.";
      rwa =
        "Deploy guard vigilance teams to halt open leaf/biomass burning immediately. Distribute electric heaters to night staff to prevent trash-burning for warmth. Restrict non-emergency diesel gen-set testing. Maintain common-room HEPA purifiers.";
      workplace =
        "Institute mandatory work-from-home where feasible to remove commuters from roadway exposure. Restrict delivery vehicles from idling in loading bays. Optimize building AHU pre-filters.";
      break;

    case "active_curtailment":
      headline = "Application Operational Tier 3 Active Curtailment: High Exposure Warning & Action";
      priorities.push(
        "Encourage metro/bus transit and carpooling to curb peak traffic accumulation.",
        "Time natural indoor ventilation strictly during midday solar dispersion windows (12:00–15:00 IST).",
        "Enforce zero-idling for school buses and delivery vans at gates.",
        "Conduct community wet-waste composting and ban open sweeping burning.",
      );
      schools =
        "Relocate intense athletic activities indoors or reschedule to afternoon hours. Advise students with asthma or respiratory allergies to wear certified well-fitted N95 masks when commuting.";
      rwa =
        "Organize neighborhood carpool coordination. Audit diesel generator maintenance and exhaust smoke. Remind residents to close windows during morning and evening temperature inversion peaks.";
      workplace =
        "Encourage staggered work hours and carpooling among employees to flatten rush-hour traffic emissions. Limit outdoor maintenance tasks.";
      break;

    case "preventive_advisory":
      headline = "Application Operational Tier 2 Preventive Advisory: Moderate Air Quality Precautions";
      priorities.push(
        "Maintain routine energy conservation (set AC thermostats to 24°C–26°C with fan circulation).",
        "Promote active micro-mobility (walking/cycling) for short neighborhood errands under 2 km.",
        "Standardize household wet and dry waste segregation at the doorstep.",
        "Check household True-HEPA purifier pre-filters and verify gas geyser flues.",
      );
      schools =
        "Standard outdoor activities permitted. Remind students of clean-air habits and vehicle idle reduction at school dismissal.";
      rwa =
        "Promote community composting pits for fallen garden leaves. Share awareness flyers on domestic gas appliance combustion safety and CO alarm installation.";
      workplace =
        "Encourage public transit use and promote energy-efficient office HVAC operating setpoints.";
      break;

    case "baseline":
    default:
      headline = "Application Operational Tier 1 Baseline: Clean Air Maintenance & Sustainable Stewardship";
      priorities.push(
        "Take advantage of clean outdoor conditions for outdoor physical recreation.",
        "Continue durable sustainable habits (waste segregation, reusable essentials, BLDC fan upgrades).",
        "Maintain clean energy routines to support long-term grid decarbonization.",
        "Inspect and service indoor ventilation systems and kitchen exhaust hoods.",
      );
      schools =
        "Full outdoor athletic activities encouraged. Conduct student environmental education on air quality and local ecosystems.";
      rwa =
        "Good window for community tree planting, garden composting setup, and rooftop solar/energy efficiency drives.";
      workplace =
        "Normal operations. Promote clean commute habits (cycling, walking, electric transit) as permanent workplace culture.";
      break;
  }

  if (freshnessWarning) {
    priorities.unshift(`Data Freshness Precaution: ${freshnessWarning}`);
  }

  return {
    responseTier,
    operationalTierDefinition: TIER_DEFINITIONS[responseTier],
    isPrecautionaryGuidance,
    guidanceReason,
    scale,
    aqiValue: rawAqi,
    category: rawCategory,
    classification: observation.location.classification,
    freshnessStatus: observation.freshnessStatus,
    freshnessAgeMinutes: observation.freshnessAgeMinutes,
    confidence,
    isOfficialRegulatoryReading: isPhysical && isOfficial24Hr,
    indicativeNotice,
    headline,
    recommendedCommunityPriorities: priorities,
    schoolsGuidance: schools,
    rwaGuidance: rwa,
    workplaceGuidance: workplace,
    statutoryDisclaimer: STATUTORY_RESPONSE_DISCLAIMER,
  };
}
