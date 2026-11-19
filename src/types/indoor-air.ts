export interface IndoorMetrics {
  estimatedIndoorAQI: number;
  pm25Level: number;
  co2LevelPpm?: number;
  humidityPercent: number;
  temperatureCelsius: number;
  outdoorAQI: number;
}

export interface VentilationWindow {
  bestTimeStart: string; // "14:00"
  bestTimeEnd: string;   // "15:30"
  expectedOutdoorAQI: number;
  recommendation: "open-briefly" | "keep-sealed" | "filtered-air-only";
  rationale: string;
}

export interface PurifierSchedule {
  mode: "low" | "medium" | "high" | "auto" | "turbo";
  suggestedDurationMinutes: number;
  estimatedPM25ReductionPercent: number;
  energyWattHours: number;
}

