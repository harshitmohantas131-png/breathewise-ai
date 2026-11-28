/**
 * Environmental Benchmark Registry (Level 10.0.3 Audited)
 *
 * PROVENANCE & SCIENTIFIC CITATIONS:
 * 1. Central Pollution Control Board (CPCB) NAQI:
 *    - Document: National Air Quality Index (NAQI) Final Report
 *    - Official Methodology Reference: https://airquality.cpcb.gov.in/ccr_docs/How_AQI_Calculated.pdf
 *    - Publisher: Ministry of Environment, Forest & Climate Change (MoEFCC), Govt of India
 *    - Release: October 2014
 *    - STATUTORY AVERAGING AND COMPLETENESS STANDARDS:
 *      * CPCB PM2.5 breakpoints are strictly defined for 24-hour average concentrations.
 *      * Short-term (1-hour or instantaneous) telemetry is INELIGIBLE for official CPCB
 *        sub-index classification.
 *      * CPCB STATUTORY MINIMUM: Published CPCB NAQI methodology specifies a minimum of
 *        16 hours of valid data for an individual pollutant sub-index.
 *      * BREATHEWISEAI APPLICATION THRESHOLD: BreatheWiseAI applies a stricter, conservative
 *        quality-control threshold of 18 hours (75% temporal completeness) for application-level reporting.
 *      * COMPOSITE AQI MANDATE: An official CPCB composite AQI requires monitoring of at least
 *        3 criteria pollutants, at least one of which MUST be PM2.5 or PM10. Satisfying individual
 *        pollutant completeness thresholds yields only an individual sub-index, NEVER a complete AQI.
 *    - PM2.5 24-hr Sub-Index Breakpoints:
 *        0.0 – 30.0 µg/m³   -> Good (Sub-index 0–50)
 *       30.1 – 60.0 µg/m³   -> Satisfactory (Sub-index 51–100)
 *       60.1 – 90.0 µg/m³   -> Moderate (Sub-index 101–200)
 *       90.1 – 120.0 µg/m³  -> Poor (Sub-index 201–300)
 *      120.1 – 250.0 µg/m³  -> Very Poor (Sub-index 301–400)
 *      Above 250.0 µg/m³    -> Severe (Sub-index 401–500)
 *
 * 2. United States Environmental Protection Agency (US EPA):
 *    - Standard: 40 CFR Part 58, Appendix G, Table 2
 *    - Document: Technical Assistance Document for the Reporting of Daily Air Quality (EPA-454/B-18-007, 2018)
 *    - Preserved Standard: US EPA 2018 24-hr PM2.5 AQI Breakpoints (7 Distinct Bands):
 *      Band 1:   0.0 – 12.0 µg/m³  -> Good (AQI 0–50)
 *      Band 2:  12.1 – 35.4 µg/m³  -> Moderate (AQI 51–100)
 *      Band 3:  35.5 – 55.4 µg/m³  -> Unhealthy for Sensitive Groups (AQI 101–150)
 *      Band 4:  55.5 – 150.4 µg/m³ -> Unhealthy (AQI 151–200)
 *      Band 5: 150.5 – 250.4 µg/m³ -> Very Unhealthy (AQI 201–300)
 *      Band 6: 250.5 – 350.4 µg/m³ -> Hazardous (AQI 301–400)
 *      Band 7: 350.5 – 500.4 µg/m³ -> Hazardous (AQI 401–500)
 *      Beyond: Above 500.4 µg/m³   -> Hazardous (Beyond AQI 500)
 *    - Does NOT mix with 2024 revisions to the annual primary standard.
 */

import {
  ObservationDataPoint,
  CPCBAveragingStatus,
  CPCBRegulatoryClassificationStatus,
  AveragingPeriodType,
} from "@/types/predictive";

export type CPCBPM25Category =
  | "good"
  | "satisfactory"
  | "moderate"
  | "poor"
  | "very_poor"
  | "severe";

export type USEPAPM25Category =
  | "good"
  | "moderate"
  | "unhealthy_sensitive"
  | "unhealthy"
  | "very_unhealthy"
  | "hazardous";

export type USEPAPM25DetailedCategory =
  | "good"
  | "moderate"
  | "unhealthy_sensitive"
  | "unhealthy"
  | "very_unhealthy"
  | "hazardous_301_400"
  | "hazardous_401_500"
  | "hazardous_beyond_500";

export interface BenchmarkCitation {
  source: string;
  documentTitle: string;
  publishingBody: string;
  versionOrYear: string;
  averagingInterval: string;
  compositeAqiRequirement?: string;
  statutoryStandardNote?: string;
}

export const CPCB_BENCHMARK_CITATION: BenchmarkCitation = {
  source: "Central Pollution Control Board (CPCB)",
  documentTitle: "National Air Quality Index (NAQI) Final Report",
  publishingBody: "Ministry of Environment, Forest & Climate Change (MoEFCC), Government of India",
  versionOrYear: "October 2014",
  averagingInterval: "24-hour average",
  compositeAqiRequirement:
    "Official CPCB AQI requires monitoring of at least 3 criteria pollutants with at least one being PM2.5 or PM10. Evaluating PM2.5 alone provides a pollutant sub-index, not a complete AQI.",
  statutoryStandardNote:
    "CPCB PM2.5 concentration breakpoints are legally based on 24-hour average concentrations requiring at least 75% temporal data completeness (18+ hours). Instantaneous or short-term values do not satisfy CPCB 24-hour sub-index criteria.",
};

export const US_EPA_BENCHMARK_CITATION: BenchmarkCitation = {
  source: "United States Environmental Protection Agency (US EPA)",
  documentTitle: "Technical Assistance Document for the Reporting of Daily Air Quality (EPA-454/B-18-007)",
  publishingBody: "United States Environmental Protection Agency, Office of Air Quality Planning and Standards",
  versionOrYear: "2018 (40 CFR Part 58, Appendix G, Table 2)",
  averagingInterval: "24-hour average",
  statutoryStandardNote:
    "Conforms strictly to the 2018 US EPA daily AQI reporting standard supporting 7 distinct AQI bands, including separate Hazardous bands for AQI 301–400 and AQI 401–500.",
};

export interface CPCBAveragingEligibility {
  isEligible: boolean;
  status: CPCBAveragingStatus;
  regulatoryClassificationStatus: CPCBRegulatoryClassificationStatus;
  averagingPeriod: string;
  averagingPeriodType?: AveragingPeriodType;
  cpcbMinimumObservations: number; // 16 hours
  applicationMinimumObservations: number; // 18 hours
  observedObservationCount?: number;
  isCpcbMinimumDataRequirementSatisfied: boolean;
  isApplicationCompletenessRequirementSatisfied: boolean;
  isOfficialCPCBSubIndexEligible: boolean;
  hoursCovered?: number;
  coveragePercent?: number;
  explanation: string;
}

/**
 * Validates whether an observation or projection complies with the CPCB 24-hour averaging standard.
 * Under CPCB NAQI guidelines:
 * - PM2.5 breakpoints apply exclusively to 24-hour average concentrations.
 * - Short-term instantaneous or multi-hour (<24h) readings are ineligible.
 * - CPCB statutory minimum completeness requires >= 16 hours of valid data for sub-index calculation.
 * - BreatheWiseAI applies a stricter, conservative application threshold of >= 18 hours (75% coverage).
 * - Model-derived projected values can NEVER acquire official CPCB sub-index eligibility;
 *   they are strictly designated as "illustrative_benchmark_comparison".
 */
export function validateCPCBAveragingPeriodEligibility(params: {
  averagingPeriod?: string;
  is24HourAverage?: boolean;
  observationSpanHours?: number;
  validHourlyReadings?: number;
  isProjected?: boolean;
}): CPCBAveragingEligibility {
  const {
    averagingPeriod = "1h",
    is24HourAverage = false,
    validHourlyReadings,
    isProjected = false,
  } = params;

  const observedCount = validHourlyReadings ?? (is24HourAverage ? 24 : 1);
  const isCpcbMinMet = observedCount >= 16;
  const isAppCompletenessMet = observedCount >= 18;

  // Invariant: Projected values NEVER acquire official CPCB sub-index eligibility
  if (isProjected) {
    return {
      isEligible: false,
      status: "illustrative_benchmark_comparison",
      regulatoryClassificationStatus: "illustrative_benchmark_comparison",
      averagingPeriod: averagingPeriod === "24h" || is24HourAverage ? "24h" : averagingPeriod,
      averagingPeriodType: "projected_24h_average",
      cpcbMinimumObservations: 16,
      applicationMinimumObservations: 18,
      observedObservationCount: observedCount,
      isCpcbMinimumDataRequirementSatisfied: false,
      isApplicationCompletenessRequirementSatisfied: false,
      isOfficialCPCBSubIndexEligible: false,
      hoursCovered: observedCount,
      coveragePercent: Math.min(100, Math.round((observedCount / 24) * 100)),
      explanation:
        "Model-derived projected average evaluated against CPCB breakpoints for illustrative comparison only. Projections cannot acquire official CPCB regulatory eligibility.",
    };
  }

  if (averagingPeriod === "24h" || is24HourAverage) {
    const coveragePct = Math.round((observedCount / 24) * 100);

    // Below CPCB statutory minimum (16 hours)
    if (observedCount < 16) {
      return {
        isEligible: false,
        status: "ineligible_insufficient_coverage",
        regulatoryClassificationStatus: "ineligible_insufficient_coverage",
        averagingPeriod: "24h",
        averagingPeriodType: "observed_24h_average",
        cpcbMinimumObservations: 16,
        applicationMinimumObservations: 18,
        observedObservationCount: observedCount,
        isCpcbMinimumDataRequirementSatisfied: false,
        isApplicationCompletenessRequirementSatisfied: false,
        isOfficialCPCBSubIndexEligible: false,
        hoursCovered: observedCount,
        coveragePercent: coveragePct,
        explanation: `Ineligible for CPCB 24-hr sub-index comparison: Found ${observedCount} hourly observations in the 24-hour window (${coveragePct}% coverage). Below CPCB statutory minimum of 16 hours. Missing hourly data is not fabricated or interpolated.`,
      };
    }

    // Meets CPCB statutory minimum (16h), but below BreatheWiseAI conservative application threshold (18h)
    if (observedCount < 18) {
      return {
        isEligible: false,
        status: "ineligible_insufficient_coverage",
        regulatoryClassificationStatus: "ineligible_insufficient_coverage",
        averagingPeriod: "24h",
        averagingPeriodType: "observed_24h_average",
        cpcbMinimumObservations: 16,
        applicationMinimumObservations: 18,
        observedObservationCount: observedCount,
        isCpcbMinimumDataRequirementSatisfied: true,
        isApplicationCompletenessRequirementSatisfied: false,
        isOfficialCPCBSubIndexEligible: false,
        hoursCovered: observedCount,
        coveragePercent: coveragePct,
        explanation: `CPCB statutory minimum (>= 16 hours) is satisfied with ${observedCount} observations, but BreatheWiseAI's conservative quality-control threshold requires >= 18 hours (75% coverage). Missing data is not interpolated or fabricated.`,
      };
    }

    // Meets both CPCB minimum (16h) and BreatheWiseAI conservative threshold (18h)
    return {
      isEligible: true,
      status: "eligible_24h_average",
      regulatoryClassificationStatus: "official_cpcb_subindex_eligible",
      averagingPeriod: "24h",
      averagingPeriodType: "observed_24h_average",
      cpcbMinimumObservations: 16,
      applicationMinimumObservations: 18,
      observedObservationCount: observedCount,
      isCpcbMinimumDataRequirementSatisfied: true,
      isApplicationCompletenessRequirementSatisfied: true,
      isOfficialCPCBSubIndexEligible: true,
      hoursCovered: observedCount,
      coveragePercent: coveragePct,
      explanation: `Observed 24-hour average satisfies both CPCB statutory minimum (>= 16 hours) and BreatheWiseAI conservative quality-control criteria (${observedCount} hours recorded). Application-evaluated eligibility only; not an official government certification.`,
    };
  }

  // Short-term / instantaneous readings
  return {
    isEligible: false,
    status: "ineligible_short_term",
    regulatoryClassificationStatus: "ineligible_short_term_projection",
    averagingPeriod,
    averagingPeriodType: "instantaneous",
    cpcbMinimumObservations: 16,
    applicationMinimumObservations: 18,
    observedObservationCount: 1,
    isCpcbMinimumDataRequirementSatisfied: false,
    isApplicationCompletenessRequirementSatisfied: false,
    isOfficialCPCBSubIndexEligible: false,
    explanation: `Ineligible for CPCB sub-index comparison: Evaluated value represents a short-term (${averagingPeriod}) reading. CPCB NAQI PM2.5 breakpoints are defined exclusively for 24-hour average concentrations. Short-term values do not satisfy CPCB 24-hour sub-index criteria.`,
  };
}

/**
 * Classifies a PM2.5 concentration (in µg/m³) according to official CPCB 2014 sub-index breakpoints.
 * Strictly tests boundaries, handling integer and decimal transitions accurately.
 * Includes explicit averaging-period metadata, CPCB 16h/18h completeness accounting, and regulatory eligibility status.
 */
export function classifyCPCBPM25Concentration(
  pm25: number,
  options?: {
    averagingPeriod?: string;
    is24HourAverage?: boolean;
    observationCount?: number;
    isProjected?: boolean;
  }
): {
  category: CPCBPM25Category;
  categoryLabel: string;
  breakpointRange: string;
  subIndexRange: string;
  citation: BenchmarkCitation;
  isSinglePollutantSubIndex: true;
  averagingPeriod: string;
  is24HourStandardCompliant: boolean;
  isOfficialCpcbSubIndexEligible: boolean;
  cpcbEligibilityStatus: CPCBAveragingStatus;
  regulatoryClassificationStatus: CPCBRegulatoryClassificationStatus;
  averagingPeriodEligibility: "eligible" | "ineligible";
  cpcbMinimumObservations: number;
  applicationMinimumObservations: number;
  observedObservationCount: number;
  isCpcbMinimumDataRequirementSatisfied: boolean;
  isApplicationCompletenessRequirementSatisfied: boolean;
  eligibilityNote: string;
} {
  const rounded = Math.round(pm25 * 10) / 10;
  const is24h = Boolean(options?.is24HourAverage || options?.averagingPeriod === "24h");
  const period = options?.averagingPeriod || (is24h ? "24h" : "1h_instantaneous");
  const isProj = Boolean(options?.isProjected);

  const eligibility = validateCPCBAveragingPeriodEligibility({
    averagingPeriod: period,
    is24HourAverage: is24h,
    validHourlyReadings: options?.observationCount,
    isProjected: isProj,
  });

  const baseResult = {
    citation: CPCB_BENCHMARK_CITATION,
    isSinglePollutantSubIndex: true as const,
    averagingPeriod: period,
    is24HourStandardCompliant: eligibility.isEligible,
    isOfficialCpcbSubIndexEligible: eligibility.isOfficialCPCBSubIndexEligible,
    cpcbEligibilityStatus: eligibility.status,
    regulatoryClassificationStatus: eligibility.regulatoryClassificationStatus,
    averagingPeriodEligibility: eligibility.isEligible ? ("eligible" as const) : ("ineligible" as const),
    cpcbMinimumObservations: eligibility.cpcbMinimumObservations,
    applicationMinimumObservations: eligibility.applicationMinimumObservations,
    observedObservationCount: eligibility.observedObservationCount ?? (is24h ? 24 : 1),
    isCpcbMinimumDataRequirementSatisfied: eligibility.isCpcbMinimumDataRequirementSatisfied,
    isApplicationCompletenessRequirementSatisfied: eligibility.isApplicationCompletenessRequirementSatisfied,
    eligibilityNote: eligibility.explanation,
  };

  if (rounded <= 30.0) {
    return {
      category: "good",
      categoryLabel: "Good",
      breakpointRange: "0–30 µg/m³",
      subIndexRange: "0–50",
      ...baseResult,
    };
  }
  if (rounded <= 60.0) {
    return {
      category: "satisfactory",
      categoryLabel: "Satisfactory",
      breakpointRange: "31–60 µg/m³",
      subIndexRange: "51–100",
      ...baseResult,
    };
  }
  if (rounded <= 90.0) {
    return {
      category: "moderate",
      categoryLabel: "Moderate",
      breakpointRange: "61–90 µg/m³",
      subIndexRange: "101–200",
      ...baseResult,
    };
  }
  if (rounded <= 120.0) {
    return {
      category: "poor",
      categoryLabel: "Poor",
      breakpointRange: "91–120 µg/m³",
      subIndexRange: "201–300",
      ...baseResult,
    };
  }
  if (rounded <= 250.0) {
    return {
      category: "very_poor",
      categoryLabel: "Very Poor",
      breakpointRange: "121–250 µg/m³",
      subIndexRange: "301–400",
      ...baseResult,
    };
  }
  return {
    category: "severe",
    categoryLabel: "Severe",
    breakpointRange: "Above 250 µg/m³",
    subIndexRange: "401–500+",
    ...baseResult,
  };
}

export interface USEPAPM25Classification {
  category: USEPAPM25Category;
  detailedCategory: USEPAPM25DetailedCategory;
  categoryLabel: string;
  breakpointRange: string;
  aqiRange: string;
  aqiBandIndex: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  hazardousTier?: "tier_1_301_400" | "tier_2_401_500" | "beyond_500";
  citation: BenchmarkCitation;
}

/**
 * Classifies a PM2.5 concentration (in µg/m³) according to US EPA (40 CFR Part 58, 2018) breakpoints.
 * Rigorously supports 7 distinct AQI bands, separating Hazardous AQI 301–400 from AQI 401–500.
 */
export function classifyUSEPAPM25Concentration(pm25: number): USEPAPM25Classification {
  const rounded = Math.round(pm25 * 10) / 10;

  // Band 1: 0.0 – 12.0 µg/m³ -> Good (AQI 0–50)
  if (rounded <= 12.0) {
    return {
      category: "good",
      detailedCategory: "good",
      categoryLabel: "Good",
      breakpointRange: "0.0–12.0 µg/m³",
      aqiRange: "0–50",
      aqiBandIndex: 1,
      citation: US_EPA_BENCHMARK_CITATION,
    };
  }

  // Band 2: 12.1 – 35.4 µg/m³ -> Moderate (AQI 51–100)
  if (rounded <= 35.4) {
    return {
      category: "moderate",
      detailedCategory: "moderate",
      categoryLabel: "Moderate",
      breakpointRange: "12.1–35.4 µg/m³",
      aqiRange: "51–100",
      aqiBandIndex: 2,
      citation: US_EPA_BENCHMARK_CITATION,
    };
  }

  // Band 3: 35.5 – 55.4 µg/m³ -> Unhealthy for Sensitive Groups (AQI 101–150)
  if (rounded <= 55.4) {
    return {
      category: "unhealthy_sensitive",
      detailedCategory: "unhealthy_sensitive",
      categoryLabel: "Unhealthy for Sensitive Groups",
      breakpointRange: "35.5–55.4 µg/m³",
      aqiRange: "101–150",
      aqiBandIndex: 3,
      citation: US_EPA_BENCHMARK_CITATION,
    };
  }

  // Band 4: 55.5 – 150.4 µg/m³ -> Unhealthy (AQI 151–200)
  if (rounded <= 150.4) {
    return {
      category: "unhealthy",
      detailedCategory: "unhealthy",
      categoryLabel: "Unhealthy",
      breakpointRange: "55.5–150.4 µg/m³",
      aqiRange: "151–200",
      aqiBandIndex: 4,
      citation: US_EPA_BENCHMARK_CITATION,
    };
  }

  // Band 5: 150.5 – 250.4 µg/m³ -> Very Unhealthy (AQI 201–300)
  if (rounded <= 250.4) {
    return {
      category: "very_unhealthy",
      detailedCategory: "very_unhealthy",
      categoryLabel: "Very Unhealthy",
      breakpointRange: "150.5–250.4 µg/m³",
      aqiRange: "201–300",
      aqiBandIndex: 5,
      citation: US_EPA_BENCHMARK_CITATION,
    };
  }

  // Band 6: 250.5 – 350.4 µg/m³ -> Hazardous (AQI 301–400)
  if (rounded <= 350.4) {
    return {
      category: "hazardous",
      detailedCategory: "hazardous_301_400",
      categoryLabel: "Hazardous (AQI 301–400)",
      breakpointRange: "250.5–350.4 µg/m³",
      aqiRange: "301–400",
      aqiBandIndex: 6,
      hazardousTier: "tier_1_301_400",
      citation: US_EPA_BENCHMARK_CITATION,
    };
  }

  // Band 7: 350.5 – 500.4 µg/m³ -> Hazardous (AQI 401–500)
  if (rounded <= 500.4) {
    return {
      category: "hazardous",
      detailedCategory: "hazardous_401_500",
      categoryLabel: "Hazardous (AQI 401–500)",
      breakpointRange: "350.5–500.4 µg/m³",
      aqiRange: "401–500",
      aqiBandIndex: 7,
      hazardousTier: "tier_2_401_500",
      citation: US_EPA_BENCHMARK_CITATION,
    };
  }

  // Above Band 7: > 500.4 µg/m³ -> Hazardous (Beyond AQI 500)
  return {
    category: "hazardous",
    detailedCategory: "hazardous_beyond_500",
    categoryLabel: "Hazardous (Beyond AQI 500)",
    breakpointRange: "Above 500.4 µg/m³",
    aqiRange: "500+",
    aqiBandIndex: 7,
    hazardousTier: "beyond_500",
    citation: US_EPA_BENCHMARK_CITATION,
  };
}

/**
 * Validates whether criteria for computing an official composite CPCB AQI are met.
 * According to CPCB 2014 rules:
 * - At least 3 criteria pollutants must be monitored.
 * - At least one of the 3 pollutants MUST be PM2.5 or PM10.
 */
export function validateOfficialCPCBCompositeEligibility(pollutantsMonitored: string[]): {
  isEligibleForCompositeAqi: boolean;
  monitoredCount: number;
  hasParticulateMatter: boolean;
  explanation: string;
} {
  const normalized = pollutantsMonitored.map((p) => p.toUpperCase().replace(/\s+/g, ""));
  const hasPM25 = normalized.includes("PM2.5") || normalized.includes("PM25");
  const hasPM10 = normalized.includes("PM10");
  const hasParticulateMatter = hasPM25 || hasPM10;
  const count = new Set(normalized).size;

  if (count >= 3 && hasParticulateMatter) {
    return {
      isEligibleForCompositeAqi: true,
      monitoredCount: count,
      hasParticulateMatter,
      explanation:
        "Meets CPCB criteria: at least 3 pollutants monitored including particulate matter (PM2.5 or PM10).",
    };
  }

  return {
    isEligibleForCompositeAqi: false,
    monitoredCount: count,
    hasParticulateMatter,
    explanation:
      "Does NOT meet official CPCB composite AQI criteria: CPCB requires at least 3 distinct criteria pollutants including PM2.5 or PM10. Output represents an individual pollutant sub-index only.",
  };
}

/**
 * Computes observed 24-hour average from historical observations.
 * Strictly verifies CPCB regulatory minimum (16 hours) and BreatheWiseAI conservative completeness (18 hours):
 * - CPCB statutory minimum: >= 16 hours of valid data for sub-index calculation.
 * - BreatheWiseAI conservative quality threshold: >= 18 hours (75% coverage).
 * - Filters out out-of-window observations and invalid values.
 * - De-duplicates observations sharing the same timestamp.
 * - Missing hourly observations are NEVER fabricated, interpolated, or imputed.
 */
export function computeObserved24HourAverage(
  observations: ObservationDataPoint[],
  referenceTime: Date = new Date()
): {
  value: number | null;
  sampleCount: number;
  observedObservationCount: number;
  cpcbMinimumObservations: number;
  applicationMinimumObservations: number;
  isCpcbMinimumDataRequirementSatisfied: boolean;
  isApplicationCompletenessRequirementSatisfied: boolean;
  isOfficialCPCBSubIndexEligible: boolean;
  averagingPeriodType: AveragingPeriodType;
  cpcbEligibilityStatus: CPCBRegulatoryClassificationStatus;
  coveragePercent: number;
  isEligible: boolean;
  explanation?: string;
  limitation?: string;
  outOfWindowCount: number;
  invalidValuesCount: number;
  duplicateTimestampsCount: number;
} {
  const refMs = referenceTime.getTime();
  const windowStartMs = refMs - 24 * 3600 * 1000;

  let outOfWindowCount = 0;
  let invalidValuesCount = 0;
  let duplicateTimestampsCount = 0;

  // Track timestamps for deduplication: keep latest observation per timestamp
  const seenTimestamps = new Map<string, ObservationDataPoint>();

  for (const o of observations) {
    const t = new Date(o.timestamp).getTime();
    if (isNaN(t) || t < windowStartMs || t > refMs) {
      outOfWindowCount++;
      continue;
    }
    if (!Number.isFinite(o.value) || o.value < 0 || isNaN(o.value)) {
      invalidValuesCount++;
      continue;
    }

    const iso = new Date(t).toISOString();
    if (seenTimestamps.has(iso)) {
      duplicateTimestampsCount++;
    }
    seenTimestamps.set(iso, o);
  }

  const validDedupedObs = Array.from(seenTimestamps.values());
  const sampleCount = validDedupedObs.length;
  const coveragePercent = Math.round((sampleCount / 24) * 100);

  const isCpcbMinMet = sampleCount >= 16;
  const isAppCompletenessMet = sampleCount >= 18;

  // Check 1: Below CPCB statutory minimum of 16 hours
  if (!isCpcbMinMet) {
    return {
      value: null,
      sampleCount,
      observedObservationCount: sampleCount,
      cpcbMinimumObservations: 16,
      applicationMinimumObservations: 18,
      isCpcbMinimumDataRequirementSatisfied: false,
      isApplicationCompletenessRequirementSatisfied: false,
      isOfficialCPCBSubIndexEligible: false,
      averagingPeriodType: "observed_24h_average",
      cpcbEligibilityStatus: "ineligible_insufficient_coverage",
      coveragePercent,
      isEligible: false,
      limitation: `Insufficient 24-hour data coverage: Found ${sampleCount} valid hourly observation(s) in the 24-hour window (${coveragePercent}%). Below CPCB statutory minimum of 16 hours for sub-index calculation. Missing data is not interpolated or fabricated.`,
      outOfWindowCount,
      invalidValuesCount,
      duplicateTimestampsCount,
    };
  }

  // Check 2: Meets CPCB statutory minimum (16h), but fails BreatheWiseAI conservative application threshold (18h)
  if (!isAppCompletenessMet) {
    return {
      value: null,
      sampleCount,
      observedObservationCount: sampleCount,
      cpcbMinimumObservations: 16,
      applicationMinimumObservations: 18,
      isCpcbMinimumDataRequirementSatisfied: true,
      isApplicationCompletenessRequirementSatisfied: false,
      isOfficialCPCBSubIndexEligible: false,
      averagingPeriodType: "observed_24h_average",
      cpcbEligibilityStatus: "ineligible_insufficient_coverage",
      coveragePercent,
      isEligible: false,
      limitation: `CPCB statutory minimum (>= 16 hours) is satisfied with ${sampleCount} observations, but BreatheWiseAI's conservative quality-control threshold requires >= 18 hours (75% coverage). Missing data is not interpolated or fabricated.`,
      outOfWindowCount,
      invalidValuesCount,
      duplicateTimestampsCount,
    };
  }

  // Check 3: Compliant with both thresholds (>= 18 hours)
  const sum = validDedupedObs.reduce((acc, o) => acc + o.value, 0);
  const avg = Math.round((sum / sampleCount) * 10) / 10;

  return {
    value: avg,
    sampleCount,
    observedObservationCount: sampleCount,
    cpcbMinimumObservations: 16,
    applicationMinimumObservations: 18,
    isCpcbMinimumDataRequirementSatisfied: true,
    isApplicationCompletenessRequirementSatisfied: true,
    isOfficialCPCBSubIndexEligible: true,
    averagingPeriodType: "observed_24h_average",
    cpcbEligibilityStatus: "official_cpcb_subindex_eligible",
    coveragePercent,
    isEligible: true,
    explanation: `Observed 24-hour average satisfies published CPCB statutory minimum (>= 16 hours) and BreatheWiseAI conservative quality-control criteria (${sampleCount} hours recorded). Application-evaluated eligibility only; not an official government certification.`,
    outOfWindowCount,
    invalidValuesCount,
    duplicateTimestampsCount,
  };
}

/**
 * Computes projected 24-hour average for a 24h horizon forecast.
 * Calculates time-integrated mean of deterministic damped trajectory:
 * \bar{C}_{proj} = (1 / 24) * \sum_{h=1}^{24} (C_0 + slope * h * dampingFactor)
 * Only valid when horizon is 24h.
 *
 * REGULATORY INVARIANT:
 * Projected values are strictly model-derived and CANNOT acquire official CPCB sub-index eligibility.
 * Output is designated as "illustrative_benchmark_comparison".
 */
export function computeProjected24HourAverage(params: {
  baselineValue: number;
  slopePerHour: number;
  dampingFactor: number;
  horizonHours: number;
  modelProvenance?: string;
}): {
  value: number | null;
  sampleCount: number;
  coveragePercent: number;
  isEligible: boolean;
  isOfficialCPCBSubIndexEligible: false;
  averagingPeriodType: AveragingPeriodType;
  cpcbEligibilityStatus: CPCBRegulatoryClassificationStatus;
  modelProvenance: string;
  horizonHours: number;
  calculationMethod: string;
} {
  const {
    baselineValue,
    slopePerHour,
    dampingFactor,
    horizonHours,
    modelProvenance = "deterministic_damped_trajectory",
  } = params;

  if (horizonHours < 24) {
    return {
      value: null,
      sampleCount: 0,
      coveragePercent: 0,
      isEligible: false,
      isOfficialCPCBSubIndexEligible: false,
      averagingPeriodType: "projected_24h_average",
      cpcbEligibilityStatus: "ineligible_short_term_projection",
      modelProvenance,
      horizonHours,
      calculationMethod: `Ineligible: Forecast horizon is ${horizonHours}h (< 24h). A 24-hour average cannot be derived from a short-term projection without unverified extrapolation assumptions.`,
    };
  }

  let cumulativeSum = 0;
  for (let h = 1; h <= 24; h++) {
    const projectedH = Math.max(0, baselineValue + slopePerHour * h * dampingFactor);
    cumulativeSum += projectedH;
  }

  const projectedAvg = Math.round((cumulativeSum / 24) * 10) / 10;

  return {
    value: projectedAvg,
    sampleCount: 24,
    coveragePercent: 100,
    isEligible: true,
    isOfficialCPCBSubIndexEligible: false,
    averagingPeriodType: "projected_24h_average",
    cpcbEligibilityStatus: "illustrative_benchmark_comparison",
    modelProvenance,
    horizonHours,
    calculationMethod:
      "Time-integrated mean of deterministic damped trajectory across 24 hourly steps (illustrative model projection; not an official CPCB sub-index).",
  };
}
