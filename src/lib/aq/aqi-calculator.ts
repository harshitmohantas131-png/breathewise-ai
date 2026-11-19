import { AQICategory, CPCBCategory, USEPACategory, OpenWeatherAQIIndex } from "@/types/aqi";

export interface HealthAdvice {
  generalPopulation: string;
  sensitiveGroups: string;
  outdoorActivities: "safe" | "limit-prolonged" | "avoid";
  maskRecommended: boolean;
  airPurifierRecommended: boolean;
}

// ==============================================================================
// 1. UNITED STATES ENVIRONMENTAL PROTECTION AGENCY (US EPA) AQI
// Standard: 40 CFR Part 58, Appendix G | Document EPA-454/B-18-007
// ==============================================================================

/**
 * US EPA PM2.5 Breakpoints: [cLow, cHigh, iLow, iHigh]
 * Source: US EPA Technical Assistance Document for the Reporting of Daily Air Quality (2018)
 */
export const US_EPA_PM25_BREAKPOINTS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0.0, 12.0, 0, 50],         // Good
  [12.1, 35.4, 51, 100],      // Moderate
  [35.5, 55.4, 101, 150],     // Unhealthy for Sensitive Groups
  [55.5, 150.4, 151, 200],    // Unhealthy
  [150.5, 250.4, 201, 300],   // Very Unhealthy
  [250.5, 350.4, 301, 400],   // Hazardous
  [350.5, 500.4, 401, 500],   // Hazardous (upper tier)
];

/**
 * Categorize a numeric AQI value into standard US EPA air quality tier.
 */
export function getUSEPAAQICategory(aqi: number): USEPACategory {
  if (aqi <= 50) return "good";
  if (aqi <= 100) return "moderate";
  if (aqi <= 150) return "unhealthy-sensitive";
  if (aqi <= 200) return "unhealthy";
  if (aqi <= 300) return "very-unhealthy";
  return "hazardous";
}

/**
 * Linear interpolation formula converting PM2.5 concentration (µg/m³) into US EPA AQI.
 * NOTE: This is strictly on the US EPA scale, NOT India's CPCB scale.
 */
export function calculateUSEPAPM25AQI(pm25: number): number {
  if (pm25 < 0) return 0;

  for (const [cLow, cHigh, iLow, iHigh] of US_EPA_PM25_BREAKPOINTS) {
    if (pm25 <= cHigh) {
      const aqi = Math.round(((iHigh - iLow) / (cHigh - cLow)) * (pm25 - cLow) + iLow);
      return Math.min(500, Math.max(0, aqi));
    }
  }

  // Beyond highest breakpoint (500+)
  return 500;
}

/**
 * Returns structured health advice based on US EPA AQI category.
 */
export function getUSEPAHealthAdvice(category: USEPACategory): HealthAdvice {
  switch (category) {
    case "good":
      return {
        generalPopulation: "Air quality is ideal for outdoor activities. Enjoy clean fresh air.",
        sensitiveGroups: "No restrictions. Perfectly safe for all groups.",
        outdoorActivities: "safe",
        maskRecommended: false,
        airPurifierRecommended: false,
      };
    case "moderate":
      return {
        generalPopulation: "Air quality is acceptable for most people.",
        sensitiveGroups: "Individuals unusually sensitive to ozone or particles should consider reducing prolonged outdoor exertion.",
        outdoorActivities: "safe",
        maskRecommended: false,
        airPurifierRecommended: false,
      };
    case "unhealthy-sensitive":
      return {
        generalPopulation: "Most people are not immediately affected, but keep track of changing conditions.",
        sensitiveGroups: "People with respiratory or heart conditions, children, and older adults should limit prolonged outdoor exertion.",
        outdoorActivities: "limit-prolonged",
        maskRecommended: true,
        airPurifierRecommended: true,
      };
    case "unhealthy":
      return {
        generalPopulation: "Everyone may begin to experience health symptoms. Limit heavy outdoor exertion.",
        sensitiveGroups: "Active children and adults, and people with respiratory disease, should avoid prolonged outdoor exertion.",
        outdoorActivities: "avoid",
        maskRecommended: true,
        airPurifierRecommended: true,
      };
    case "very-unhealthy":
      return {
        generalPopulation: "Health alert: Serious risk of health effects for the entire population. Move activities indoors.",
        sensitiveGroups: "People with respiratory or heart disease should remain indoors and keep activity levels low.",
        outdoorActivities: "avoid",
        maskRecommended: true,
        airPurifierRecommended: true,
      };
    case "hazardous":
      return {
        generalPopulation: "Emergency health warning: High risk of adverse respiratory and cardiovascular effects for everyone.",
        sensitiveGroups: "All individuals should remain indoors, keep windows sealed, and run HEPA air filtration continuously.",
        outdoorActivities: "avoid",
        maskRecommended: true,
        airPurifierRecommended: true,
      };
  }
}

// Backward-compatibility aliases for existing callers
export const getAQICategory = getUSEPAAQICategory;
export const calculatePM25AQI = calculateUSEPAPM25AQI;
export const getHealthAdvice = getUSEPAHealthAdvice;

// ==============================================================================
// 2. INDIA CENTRAL POLLUTION CONTROL BOARD (CPCB) NAQI
// Standard: National Air Quality Index, Ministry of Environment, Forest & Climate Change (MoEFCC), Oct 2014
// Scale: 0 to 500+ (6 categories: Good, Satisfactory, Moderate, Poor, Very Poor, Severe)
// ==============================================================================

/**
 * CPCB 24-hour PM2.5 Breakpoints: [bLow, bHigh, iLow, iHigh]
 * Source: CPCB NAQI Report (2014), Table 1: Sub-index and Breakpoint Concentrations
 */
export const CPCB_PM25_BREAKPOINTS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 30, 0, 50],         // Good
  [31, 60, 51, 100],      // Satisfactory
  [61, 90, 101, 200],     // Moderate
  [91, 120, 201, 300],    // Poor
  [121, 250, 301, 400],   // Very Poor
  [251, 500, 401, 500],   // Severe
];

/**
 * CPCB 24-hour PM10 Breakpoints: [bLow, bHigh, iLow, iHigh]
 * Source: CPCB NAQI Report (2014), Table 1
 */
export const CPCB_PM10_BREAKPOINTS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 50, 0, 50],         // Good
  [51, 100, 51, 100],     // Satisfactory
  [101, 250, 101, 200],   // Moderate
  [251, 350, 201, 300],   // Poor
  [351, 430, 301, 400],   // Very Poor
  [431, 500, 401, 500],   // Severe
];

/**
 * Categorize a numeric AQI value according to India's CPCB NAQI scale.
 */
export function getCPCBCategory(aqi: number): CPCBCategory {
  if (aqi <= 50) return "good";
  if (aqi <= 100) return "satisfactory";
  if (aqi <= 200) return "moderate";
  if (aqi <= 300) return "poor";
  if (aqi <= 400) return "very-poor";
  return "severe";
}

/**
 * Calculates CPCB sub-index for PM2.5 using official 2014 CPCB breakpoints.
 */
export function calculateCPCBPM25SubIndex(pm25: number): number {
  if (pm25 < 0) return 0;

  for (const [bLow, bHigh, iLow, iHigh] of CPCB_PM25_BREAKPOINTS) {
    if (pm25 <= bHigh) {
      const subIndex = Math.round(((iHigh - iLow) / (bHigh - bLow)) * (pm25 - bLow) + iLow);
      return Math.min(500, Math.max(0, subIndex));
    }
  }

  // Linear extrapolation above highest breakpoint (> 500 µg/m³) capped at 500
  return 500;
}

/**
 * Calculates CPCB sub-index for PM10 using official 2014 CPCB breakpoints.
 */
export function calculateCPCBPM10SubIndex(pm10: number): number {
  if (pm10 < 0) return 0;

  for (const [bLow, bHigh, iLow, iHigh] of CPCB_PM10_BREAKPOINTS) {
    if (pm10 <= bHigh) {
      const subIndex = Math.round(((iHigh - iLow) / (bHigh - bLow)) * (pm10 - bLow) + iLow);
      return Math.min(500, Math.max(0, subIndex));
    }
  }

  return 500;
}

/**
 * Returns structured health advice compliant with official CPCB health statements.
 */
export function getCPCBHealthAdvice(category: CPCBCategory): HealthAdvice {
  switch (category) {
    case "good":
      return {
        generalPopulation: "Minimal impact. Clean air.",
        sensitiveGroups: "No restrictions. Healthy for all individuals.",
        outdoorActivities: "safe",
        maskRecommended: false,
        airPurifierRecommended: false,
      };
    case "satisfactory":
      return {
        generalPopulation: "Minor breathing discomfort to sensitive people.",
        sensitiveGroups: "People with sensitive respiratory tracts should observe conditions.",
        outdoorActivities: "safe",
        maskRecommended: false,
        airPurifierRecommended: false,
      };
    case "moderate":
      return {
        generalPopulation: "Breathing discomfort to people with lungs, asthma and heart diseases.",
        sensitiveGroups: "Children, older adults and people with respiratory illnesses should limit prolonged exertion.",
        outdoorActivities: "limit-prolonged",
        maskRecommended: false,
        airPurifierRecommended: false,
      };
    case "poor":
      return {
        generalPopulation: "Breathing discomfort to most people on prolonged exposure.",
        sensitiveGroups: "People with respiratory and cardiac illness should avoid prolonged outdoor exertion.",
        outdoorActivities: "avoid",
        maskRecommended: true,
        airPurifierRecommended: true,
      };
    case "very-poor":
      return {
        generalPopulation: "Respiratory illness on prolonged exposure. Significant smog impact.",
        sensitiveGroups: "People with lungs and heart disease should remain indoors.",
        outdoorActivities: "avoid",
        maskRecommended: true,
        airPurifierRecommended: true,
      };
    case "severe":
      return {
        generalPopulation: "Affects healthy people and seriously impacts those with existing diseases. Emergency smog conditions.",
        sensitiveGroups: "Complete outdoor activity avoidance. Keep homes sealed with continuous HEPA filtration.",
        outdoorActivities: "avoid",
        maskRecommended: true,
        airPurifierRecommended: true,
      };
  }
}

// ==============================================================================
// 3. OPENWEATHER AIR POLLUTION API INDEX (1 to 5 Scale)
// CRITICAL WARNING: OpenWeather index is a 1-5 integer rating, NOT a 0-500 AQI!
// In Level 1, raw microgram concentrations from OpenWeather components must be
// transformed via CPCB or US EPA interpolation formulas above.
// ==============================================================================

export function describeOpenWeatherIndex(index: OpenWeatherAQIIndex): {
  label: string;
  equivalentCPCBTier: CPCBCategory;
  note: string;
} {
  switch (index) {
    case 1:
      return {
        label: "Good",
        equivalentCPCBTier: "good",
        note: "Air quality is considered satisfactory, and air pollution poses little or no risk.",
      };
    case 2:
      return {
        label: "Fair",
        equivalentCPCBTier: "satisfactory",
        note: "Air quality is acceptable; however, some pollutants may pose a moderate health concern.",
      };
    case 3:
      return {
        label: "Moderate",
        equivalentCPCBTier: "moderate",
        note: "Members of sensitive groups may experience health effects.",
      };
    case 4:
      return {
        label: "Poor",
        equivalentCPCBTier: "poor",
        note: "Everyone may begin to experience health effects; members of sensitive groups may experience more serious effects.",
      };
    case 5:
      return {
        label: "Very Poor",
        equivalentCPCBTier: "very-poor",
        note: "Health warnings of emergency conditions. The entire population is more likely to be affected.",
      };
  }
}
