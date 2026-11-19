/**
 * BreatheWiseAI Impact & Emission Calculations
 *
 * Emission factors (based on average passenger vehicle emissions per km):
 * - Average gasoline passenger car: ~192g CO2/km
 * - Electric train / Metro per passenger: ~28g CO2/km
 * - City bus per passenger: ~68g CO2/km
 * - Cycling / Walking: 0g CO2/km
 */

export const EMISSION_FACTORS_G_PER_KM = {
  gasoline_car: 192,
  metro_transit: 28,
  bus_transit: 68,
  bicycle_walk: 0,
} as const;

/**
 * Calculates avoided CO2 emissions in grams when opting for sustainable transit alternatives over a solo car trip.
 */
export function calculateAvoidedEmissions(
  distanceKm: number,
  mode: "metro" | "bus" | "active"
): number {
  if (distanceKm <= 0) return 0;

  const baselineCarEmissions = distanceKm * EMISSION_FACTORS_G_PER_KM.gasoline_car;
  let alternativeEmissions = 0;

  switch (mode) {
    case "metro":
      alternativeEmissions = distanceKm * EMISSION_FACTORS_G_PER_KM.metro_transit;
      break;
    case "bus":
      alternativeEmissions = distanceKm * EMISSION_FACTORS_G_PER_KM.bus_transit;
      break;
    case "active":
      alternativeEmissions = 0;
      break;
  }

  const saved = Math.max(0, baselineCarEmissions - alternativeEmissions);
  return Math.round(saved);
}

/**
 * Calculates estimated daily score (0-100) based on outdoor exposure mitigation and low-emission choices.
 */
export function calculateRoutineScore(params: {
  outdoorExposureHours: number;
  currentAQI: number;
  sustainableCommute: boolean;
  indoorPurifierUsed: boolean;
}): number {
  let score = 100;

  // Penalize high exposure during severe AQI
  if (params.currentAQI > 200) {
    score -= Math.min(50, params.outdoorExposureHours * 15);
  } else if (params.currentAQI > 100) {
    score -= Math.min(30, params.outdoorExposureHours * 8);
  }

  // Bonus for sustainable transit and indoor purifier usage
  if (params.sustainableCommute) {
    score = Math.min(100, score + 15);
  }
  if (params.indoorPurifierUsed && params.currentAQI > 100) {
    score = Math.min(100, score + 10);
  }

  return Math.max(10, Math.min(100, Math.round(score)));
}

