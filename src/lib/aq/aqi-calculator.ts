import { AQICategory } from "@/types/aqi";

export interface HealthAdvice {
  generalPopulation: string;
  sensitiveGroups: string;
  outdoorActivities: "safe" | "limit-prolonged" | "avoid";
  maskRecommended: boolean;
  airPurifierRecommended: boolean;
}

/**
 * Categorize a numeric AQI value into standard EPA air quality tier.
 */
export function getAQICategory(aqi: number): AQICategory {
  if (aqi <= 50) return "good";
  if (aqi <= 100) return "moderate";
  if (aqi <= 150) return "unhealthy-sensitive";
  if (aqi <= 200) return "unhealthy";
  if (aqi <= 300) return "very-unhealthy";
  return "hazardous";
}

/**
 * Returns structured health advice and protective actions based on AQI category.
 */
export function getHealthAdvice(category: AQICategory): HealthAdvice {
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

/**
 * EPA Breakpoint calculation converting PM2.5 concentration (µg/m³) to AQI.
 */
export function calculatePM25AQI(pm25: number): number {
  if (pm25 < 0) return 0;

  // EPA PM2.5 Breakpoints: [cLow, cHigh, iLow, iHigh]
  const breakpoints: [number, number, number, number][] = [
    [0.0, 12.0, 0, 50],
    [12.1, 35.4, 51, 100],
    [35.5, 55.4, 101, 150],
    [55.5, 150.4, 151, 200],
    [150.5, 250.4, 201, 300],
    [250.5, 350.4, 301, 400],
    [350.5, 500.4, 401, 500],
  ];

  for (const [cLow, cHigh, iLow, iHigh] of breakpoints) {
    if (pm25 <= cHigh) {
      const aqi = Math.round(((iHigh - iLow) / (cHigh - cLow)) * (pm25 - cLow) + iLow);
      return Math.min(500, Math.max(0, aqi));
    }
  }

  // Beyond highest breakpoint (500+)
  return 500;
}

