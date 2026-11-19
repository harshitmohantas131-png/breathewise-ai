import { AQICategory } from "./aqi";

export interface RoutineActivity {
  id: string;
  timeWindow: string; // e.g. "06:30 - 08:00"
  title: string;
  category: "commute" | "exercise" | "ventilation" | "errands" | "leisure";
  recommendedAction: string;
  emissionImpact: {
    co2SavedGrams: number;
    alternativeMode: string;
  };
  exposureRisk: AQICategory;
  isOptimized: boolean;
}

export interface DailyRoutinePlan {
  date: string;
  userId?: string;
  location: string;
  overallScore: number; // 0-100 environmental & health score
  summary: string;
  activities: RoutineActivity[];
  totalCO2AvoidedGrams: number;
  indoorTimeRecommendedHours: number;
}

