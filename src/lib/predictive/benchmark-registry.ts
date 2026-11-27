/**
 * Environmental Benchmark Registry (Level 10.0.2 Audited)
 *
 * PROVENANCE & SCIENTIFIC CITATIONS:
 * 1. Central Pollution Control Board (CPCB) NAQI:
 *    - Document: National Air Quality Index (NAQI) Final Report
 *    - Publisher: Ministry of Environment, Forest & Climate Change (MoEFCC), Govt of India
 *    - Release: October 2014
 *    - MANDATORY 24-HOUR AVERAGING REQUIREMENT:
 *      CPCB PM2.5 breakpoints are strictly defined for 24-hour average concentrations.
 *      Short-term (1-hour or instantaneous) telemetry is INELIGIBLE for official CPCB
 *      sub-index classification. Valid 24-hour averages require at least 18 hourly
 *      observations (75% temporal completeness).
 *    - PM2.5 24-hr Sub-Index Breakpoints:
 *        0.0 – 30.0 µg/m³   -> Good (Sub-index 0–50)
 *       30.1 – 60.0 µg/m³   -> Satisfactory (Sub-index 51–100)
 *       60.1 – 90.0 µg/m³   -> Moderate (Sub-index 101–200)
 *       90.1 – 120.0 µg/m³  -> Poor (Sub-index 201–300)
 *      120.1 – 250.0 µg/m³  -> Very Poor (Sub-index 301–400)
 *      Above 250.0 µg/m³    -> Severe (Sub-index 401–500)
 *    - COMPOSITE AQI MANDATE: An official CPCB AQI requires monitoring of at least
 *      3 criteria pollutants, at least one of which MUST be PM2.5 or PM10.
 *      Evaluating PM2.5 alone yields a PM2.5 sub-index or concentration category,
 *      NEVER the complete official composite CPCB AQI.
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

import { ObservationDataPoint } from "@/types/predictive";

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
    "CPCB PM2.5 concentration breakpoints are legally based on 24-hour average concentrations requiring at least 75% temporal data completeness (18+ hours). Instantaneous or short-term values cannot be certified as official CPCB sub-indices.",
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
  status:
    | "eligible_24h_average"
    | "ineligible_short_term"
    | "ineligible_insufficient_coverage"
    | "ineligible_incompatible_period";
  averagingPeriod: string;
  hoursCovered?: number;
  coveragePercent?: number;
  explanation: string;
}

/**
 * Validates whether an observation or projection complies with the CPCB 24-hour averaging standard.
 * Under CPCB guidelines:
 * - PM2.5 breakpoints apply exclusively to 24-hour average concentrations.
 * - Short-term instantaneous or multi-hour (<24h) readings are ineligible.
 * - Minimum completeness requires >= 18 hours (75% coverage).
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

  if (averagingPeriod === "24h" || is24HourAverage) {
    if (validHourlyReadings != null && validHourlyReadings < 18) {
      const coveragePct = Math.round((validHourlyReadings / 24) * 100);
      return {
        isEligible: false,
        status: "ineligible_insufficient_coverage",
        averagingPeriod: "24h",
        hoursCovered: validHourlyReadings,
        coveragePercent: coveragePct,
        explanation: `Ineligible for official CPCB 24-hr sub-index: Found only ${validHourlyReadings} hourly observations in the 24-hour window (${coveragePct}% coverage). CPCB standards require at least 18 hours (75% completeness). Missing hourly data is not fabricated or interpolated.`,
      };
    }

    return {
      isEligible: true,
      status: "eligible_24h_average",
      averagingPeriod: "24h",
      hoursCovered: validHourlyReadings ?? 24,
      coveragePercent: validHourlyReadings ? Math.round((validHourlyReadings / 24) * 100) : 100,
      explanation: isProjected
        ? "Projected 24-hour average satisfies CPCB temporal duration criteria based on continuous horizon trajectory integration."
        : `Observed 24-hour average satisfies CPCB data completeness criteria (${validHourlyReadings ?? 24} hours recorded).`,
    };
  }

  return {
    isEligible: false,
    status: "ineligible_short_term",
    averagingPeriod,
    explanation: `Ineligible for official CPCB sub-index: Evaluated value represents a short-term (${averagingPeriod}) reading. CPCB NAQI PM2.5 breakpoints are defined exclusively for 24-hour average concentrations. Short-term values cannot be certified as official CPCB sub-indices.`,
  };
}

/**
 * Classifies a PM2.5 concentration (in µg/m³) according to official CPCB 2014 sub-index breakpoints.
 * Strictly tests boundaries, handling integer and decimal transitions accurately.
 * Includes explicit averaging-period metadata and eligibility status.
 */
export function classifyCPCBPM25Concentration(
  pm25: number,
  options?: {
    averagingPeriod?: string;
    is24HourAverage?: boolean;
    observationCount?: number;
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
  cpcbEligibilityStatus: "eligible_24h_average" | "ineligible_short_term" | "ineligible_insufficient_coverage";
  averagingPeriodEligibility: "eligible" | "ineligible";
  eligibilityNote: string;
} {
  const rounded = Math.round(pm25 * 10) / 10;
  const is24h = Boolean(options?.is24HourAverage || options?.averagingPeriod === "24h");
  const period = options?.averagingPeriod || (is24h ? "24h" : "1h_instantaneous");

  const eligibility = validateCPCBAveragingPeriodEligibility({
    averagingPeriod: period,
    is24HourAverage: is24h,
    validHourlyReadings: options?.observationCount,
  });

  const baseResult = {
    citation: CPCB_BENCHMARK_CITATION,
    isSinglePollutantSubIndex: true as const,
    averagingPeriod: period,
    is24HourStandardCompliant: eligibility.isEligible,
    cpcbEligibilityStatus: eligibility.status as "eligible_24h_average" | "ineligible_short_term" | "ineligible_insufficient_coverage",
    averagingPeriodEligibility: eligibility.isEligible ? ("eligible" as const) : ("ineligible" as const),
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
 * Strictly verifies CPCB data completeness requirement:
 * Requires at least 18 hourly observations (>= 75% coverage).
 * Missing hourly observations are NEVER fabricated or interpolated.
 */
export function computeObserved24HourAverage(
  observations: ObservationDataPoint[],
  referenceTime: Date = new Date()
): {
  value: number | null;
  sampleCount: number;
  coveragePercent: number;
  isEligible: boolean;
  limitation?: string;
} {
  const refMs = referenceTime.getTime();
  const windowStartMs = refMs - 24 * 3600 * 1000;

  // Filter observations strictly within the 24 hours preceding reference time
  const windowObs = observations.filter((o) => {
    const t = new Date(o.timestamp).getTime();
    return t >= windowStartMs && t <= refMs && Number.isFinite(o.value) && o.value >= 0;
  });

  const sampleCount = windowObs.length;
  const coveragePercent = Math.round((sampleCount / 24) * 100);

  // CPCB 75% completeness rule: at least 18 hours in 24-hr period
  if (sampleCount < 18) {
    return {
      value: null,
      sampleCount,
      coveragePercent,
      isEligible: false,
      limitation: `Insufficient 24-hour data coverage: Found ${sampleCount} of 24 required hourly observations (${coveragePercent}%). CPCB NAQI standard requires >= 18 hours (75% coverage). Missing data is not interpolated or fabricated.`,
    };
  }

  const sum = windowObs.reduce((acc, o) => acc + o.value, 0);
  const avg = Math.round((sum / sampleCount) * 10) / 10;

  return {
    value: avg,
    sampleCount,
    coveragePercent,
    isEligible: true,
  };
}

/**
 * Computes projected 24-hour average for a 24h horizon forecast.
 * Calculates time-integrated mean of deterministic damped trajectory:
 * \bar{C}_{proj} = (1 / 24) * \sum_{h=1}^{24} (C_0 + slope * h * dampingFactor)
 * Only valid when horizon is 24h.
 */
export function computeProjected24HourAverage(params: {
  baselineValue: number;
  slopePerHour: number;
  dampingFactor: number;
  horizonHours: number;
}): {
  value: number | null;
  sampleCount: number;
  coveragePercent: number;
  isEligible: boolean;
  calculationMethod: string;
} {
  const { baselineValue, slopePerHour, dampingFactor, horizonHours } = params;

  if (horizonHours < 24) {
    return {
      value: null,
      sampleCount: 0,
      coveragePercent: 0,
      isEligible: false,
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
    calculationMethod:
      "Time-integrated mean of deterministic damped trajectory across 24 hourly steps.",
  };
}
