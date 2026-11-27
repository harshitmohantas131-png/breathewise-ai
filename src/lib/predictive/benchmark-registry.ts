/**
 * Environmental Benchmark Registry (Level 10.0.1)
 *
 * PROVENANCE & SCIENTIFIC CITATIONS:
 * 1. Central Pollution Control Board (CPCB) NAQI:
 *    - Document: National Air Quality Index (NAQI) Final Report
 *    - Publisher: Ministry of Environment, Forest & Climate Change (MoEFCC), Govt of India
 *    - Release: October 2014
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
 *    - Standard: 40 CFR Part 58, Appendix G
 *    - Document: Technical Assistance Document for the Reporting of Daily Air Quality (EPA-454/B-18-007, 2018)
 *    - PM2.5 24-hr Breakpoints:
 *        0.0 – 12.0 µg/m³   -> Good (AQI 0–50)
 *       12.1 – 35.4 µg/m³   -> Moderate (AQI 51–100)
 *       35.5 – 55.4 µg/m³   -> Unhealthy for Sensitive Groups (AQI 101–150)
 *       55.5 – 150.4 µg/m³  -> Unhealthy (AQI 151–200)
 *      150.5 – 250.4 µg/m³  -> Very Unhealthy (AQI 201–300)
 *      250.5 – 500.4 µg/m³  -> Hazardous (AQI 301–500)
 */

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

export interface BenchmarkCitation {
  source: string;
  documentTitle: string;
  publishingBody: string;
  versionOrYear: string;
  averagingInterval: string;
  compositeAqiRequirement?: string;
}

export const CPCB_BENCHMARK_CITATION: BenchmarkCitation = {
  source: "Central Pollution Control Board (CPCB)",
  documentTitle: "National Air Quality Index (NAQI) Final Report",
  publishingBody: "Ministry of Environment, Forest & Climate Change (MoEFCC), Government of India",
  versionOrYear: "October 2014",
  averagingInterval: "24-hour average",
  compositeAqiRequirement:
    "Official CPCB AQI requires monitoring of at least 3 criteria pollutants with at least one being PM2.5 or PM10. Evaluating PM2.5 alone provides a pollutant sub-index, not a complete AQI.",
};

export const US_EPA_BENCHMARK_CITATION: BenchmarkCitation = {
  source: "United States Environmental Protection Agency (US EPA)",
  documentTitle: "Technical Assistance Document for the Reporting of Daily Air Quality (EPA-454/B-18-007)",
  publishingBody: "United States Environmental Protection Agency, Office of Air Quality Planning and Standards",
  versionOrYear: "2018 (40 CFR Part 58, Appendix G)",
  averagingInterval: "24-hour average",
};

/**
 * Classifies a PM2.5 concentration (in µg/m³) according to official CPCB 2014 sub-index breakpoints.
 * Strictly tests boundaries, handling integer and decimal transitions accurately.
 */
export function classifyCPCBPM25Concentration(pm25: number): {
  category: CPCBPM25Category;
  categoryLabel: string;
  breakpointRange: string;
  subIndexRange: string;
  citation: BenchmarkCitation;
  isSinglePollutantSubIndex: true;
} {
  const rounded = Math.round(pm25 * 10) / 10;

  if (rounded <= 30.0) {
    return {
      category: "good",
      categoryLabel: "Good",
      breakpointRange: "0–30 µg/m³",
      subIndexRange: "0–50",
      citation: CPCB_BENCHMARK_CITATION,
      isSinglePollutantSubIndex: true,
    };
  }
  if (rounded <= 60.0) {
    return {
      category: "satisfactory",
      categoryLabel: "Satisfactory",
      breakpointRange: "31–60 µg/m³",
      subIndexRange: "51–100",
      citation: CPCB_BENCHMARK_CITATION,
      isSinglePollutantSubIndex: true,
    };
  }
  if (rounded <= 90.0) {
    return {
      category: "moderate",
      categoryLabel: "Moderate",
      breakpointRange: "61–90 µg/m³",
      subIndexRange: "101–200",
      citation: CPCB_BENCHMARK_CITATION,
      isSinglePollutantSubIndex: true,
    };
  }
  if (rounded <= 120.0) {
    return {
      category: "poor",
      categoryLabel: "Poor",
      breakpointRange: "91–120 µg/m³",
      subIndexRange: "201–300",
      citation: CPCB_BENCHMARK_CITATION,
      isSinglePollutantSubIndex: true,
    };
  }
  if (rounded <= 250.0) {
    return {
      category: "very_poor",
      categoryLabel: "Very Poor",
      breakpointRange: "121–250 µg/m³",
      subIndexRange: "301–400",
      citation: CPCB_BENCHMARK_CITATION,
      isSinglePollutantSubIndex: true,
    };
  }
  return {
    category: "severe",
    categoryLabel: "Severe",
    breakpointRange: "Above 250 µg/m³",
    subIndexRange: "401–500+",
    citation: CPCB_BENCHMARK_CITATION,
    isSinglePollutantSubIndex: true,
  };
}

/**
 * Classifies a PM2.5 concentration (in µg/m³) according to US EPA (40 CFR Part 58) breakpoints.
 */
export function classifyUSEPAPM25Concentration(pm25: number): {
  category: USEPAPM25Category;
  categoryLabel: string;
  breakpointRange: string;
  aqiRange: string;
  citation: BenchmarkCitation;
} {
  const rounded = Math.round(pm25 * 10) / 10;

  if (rounded <= 12.0) {
    return {
      category: "good",
      categoryLabel: "Good",
      breakpointRange: "0.0–12.0 µg/m³",
      aqiRange: "0–50",
      citation: US_EPA_BENCHMARK_CITATION,
    };
  }
  if (rounded <= 35.4) {
    return {
      category: "moderate",
      categoryLabel: "Moderate",
      breakpointRange: "12.1–35.4 µg/m³",
      aqiRange: "51–100",
      citation: US_EPA_BENCHMARK_CITATION,
    };
  }
  if (rounded <= 55.4) {
    return {
      category: "unhealthy_sensitive",
      categoryLabel: "Unhealthy for Sensitive Groups",
      breakpointRange: "35.5–55.4 µg/m³",
      aqiRange: "101–150",
      citation: US_EPA_BENCHMARK_CITATION,
    };
  }
  if (rounded <= 150.4) {
    return {
      category: "unhealthy",
      categoryLabel: "Unhealthy",
      breakpointRange: "55.5–150.4 µg/m³",
      aqiRange: "151–200",
      citation: US_EPA_BENCHMARK_CITATION,
    };
  }
  if (rounded <= 250.4) {
    return {
      category: "very_unhealthy",
      categoryLabel: "Very Unhealthy",
      breakpointRange: "150.5–250.4 µg/m³",
      aqiRange: "201–300",
      citation: US_EPA_BENCHMARK_CITATION,
    };
  }
  return {
    category: "hazardous",
    categoryLabel: "Hazardous",
    breakpointRange: "Above 250.4 µg/m³",
    aqiRange: "301–500",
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
