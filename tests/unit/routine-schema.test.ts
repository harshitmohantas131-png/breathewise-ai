import { describe, it, expect } from "vitest";
import {
  PeriodRoutinePlanSchema,
  DailyRoutineResponseSchema,
  DailyRoutineRequestSchema,
  DailyRoutinePreferencesSchema,
  parseAndValidateRoutineJson,
  validateNoUnsupportedNumericalClaims,
} from "@/lib/validation/routine-schema";
import { DailyRoutineResponse } from "@/types/routine";

describe("Daily Routine Validation Schemas", () => {
  const validPeriodPlan = {
    period: "morning" as const,
    airQualityContext:
      "Forecast indicates elevated PM2.5 (~120 µg/m³) due to shallow boundary layer inversion.",
    recommendedActivities: [
      "Indoor yoga or stretching",
      "Stagger commute after 09:30 AM if flexible",
    ],
    activitiesToAvoid: [
      "High-intensity outdoor jogging along arterial roads",
      "Early morning open-air aerobic exercises",
    ],
    indoorActions: [
      "Run HEPA air purifier on medium-high speed",
      "Keep exterior windows sealed against morning traffic emissions",
    ],
    outdoorActions: [
      "Wear a certified, well-fitted N95 or FFP2 respirator if commuting",
      "Opt for underground metro transit rather than open two-wheeler transit",
    ],
    reasoning:
      "Morning temperature inversions trap vehicular exhaust near ground level, leading to the diurnal peak in particulate concentration.",
    confidence: "high" as const,
  };

  const validDailyRoutine: DailyRoutineResponse = {
    date: "2026-11-20",
    locationLabel: "New Delhi (Central)",
    dataAvailability: "full_forecast",
    overallSummary:
      "Air quality today is expected to follow typical winter patterns with elevated particulate levels during morning and late evening hours, while early afternoon offers a brief relative dilution window.",
    morning: { ...validPeriodPlan, period: "morning" },
    afternoon: {
      ...validPeriodPlan,
      period: "afternoon",
      airQualityContext:
        "Solar radiation encourages boundary layer mixing, moderately diluting surface PM2.5.",
      confidence: "high",
    },
    evening: {
      ...validPeriodPlan,
      period: "evening",
      airQualityContext:
        "Evening rush-hour emissions combined with cooling surface compress the dispersion layer.",
      confidence: "high",
    },
    night: {
      ...validPeriodPlan,
      period: "night",
      airQualityContext:
        "Cold nocturnal boundary layer traps residual pollutants and freight corridor emissions.",
      confidence: "moderate",
    },
    commuteRecommendations: [
      "Utilize electric metro transit to bypass surface traffic corridors",
      "Combine midday errands to avoid peak commuting hours",
    ],
    indoorRecommendations: [
      "Operate HEPA purifiers continuously in occupied living spaces",
      "Avoid indoor incense, kerosene heaters, or unvented combustion",
    ],
    sustainableAlternatives: [
      "Choose electrified public transit over single-occupancy petrol/diesel vehicles",
      "Cut vehicle engines at red signals and railway crossings to prevent unnecessary idling",
      "Consolidate multiple errands into a single trip to avoid cold engine starts",
    ],
    scientificLimitations: [
      "Surface observations reflect OpenWeather instantaneous measurements.",
      "Indicative sub-indices are distinct from official 24-hour CPCB NAQI.",
      "Readings reflect the immediate local monitoring station vicinity.",
    ],
    dataSources: [
      "OpenWeather Air Pollution API",
      "Atmospheric Dispersion Forecast Model",
    ],
    generatedAt: "2026-11-20T08:00:00.000Z",
  };

  describe("PeriodRoutinePlanSchema", () => {
    it("validates a compliant period plan successfully", () => {
      const result = PeriodRoutinePlanSchema.safeParse(validPeriodPlan);
      expect(result.success).toBe(true);
    });

    it("rejects an invalid period enum value", () => {
      const result = PeriodRoutinePlanSchema.safeParse({
        ...validPeriodPlan,
        period: "midnight",
      });
      expect(result.success).toBe(false);
    });

    it("rejects an invalid confidence level", () => {
      const result = PeriodRoutinePlanSchema.safeParse({
        ...validPeriodPlan,
        confidence: "absolute_certainty",
      });
      expect(result.success).toBe(false);
    });

    it("rejects empty recommended activities array", () => {
      const result = PeriodRoutinePlanSchema.safeParse({
        ...validPeriodPlan,
        recommendedActivities: [],
      });
      expect(result.success).toBe(false);
    });

    it("rejects empty airQualityContext", () => {
      const result = PeriodRoutinePlanSchema.safeParse({
        ...validPeriodPlan,
        airQualityContext: "",
      });
      expect(result.success).toBe(false);
    });
  });

  describe("DailyRoutineResponseSchema", () => {
    it("validates a complete, compliant daily routine plan", () => {
      const result = DailyRoutineResponseSchema.safeParse(validDailyRoutine);
      expect(result.success).toBe(true);
    });

    it("rejects if any of the four diurnal periods is missing", () => {
      const invalid = { ...validDailyRoutine } as Record<string, unknown>;
      delete invalid.night;

      const result = DailyRoutineResponseSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it("rejects an invalid dataAvailability enum", () => {
      const result = DailyRoutineResponseSchema.safeParse({
        ...validDailyRoutine,
        dataAvailability: "complete_and_perfect",
      });
      expect(result.success).toBe(false);
    });

    it("rejects empty sustainableAlternatives array", () => {
      const result = DailyRoutineResponseSchema.safeParse({
        ...validDailyRoutine,
        sustainableAlternatives: [],
      });
      expect(result.success).toBe(false);
    });

    it("rejects empty scientificLimitations array", () => {
      const result = DailyRoutineResponseSchema.safeParse({
        ...validDailyRoutine,
        scientificLimitations: [],
      });
      expect(result.success).toBe(false);
    });
  });

  describe("parseAndValidateRoutineJson", () => {
    it("parses raw JSON string successfully", () => {
      const jsonStr = JSON.stringify(validDailyRoutine);
      const res = parseAndValidateRoutineJson(jsonStr);
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.locationLabel).toBe("New Delhi (Central)");
        expect(res.data.morning.period).toBe("morning");
      }
    });

    it("strips markdown code blocks (```json ... ```)", () => {
      const fenced = `\`\`\`json\n${JSON.stringify(validDailyRoutine, null, 2)}\n\`\`\``;
      const res = parseAndValidateRoutineJson(fenced);
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.date).toBe("2026-11-20");
      }
    });

    it("returns error for empty string", () => {
      const res = parseAndValidateRoutineJson("   ");
      expect(res.success).toBe(false);
    });

    it("returns error for malformed non-JSON string", () => {
      const res = parseAndValidateRoutineJson("This is not JSON at all");
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error).toContain("Failed to parse model output as JSON");
      }
    });
  });

  describe("validateNoUnsupportedNumericalClaims", () => {
    it("passes when recommendations use qualitative, defensible explanations", () => {
      const check = validateNoUnsupportedNumericalClaims(validDailyRoutine);
      expect(check.valid).toBe(true);
      expect(check.violations).toHaveLength(0);
    });

    it("does not reject legitimate measured environmental readings or concentrations", () => {
      const routineWithGroundedTelemetry: DailyRoutineResponse = {
        ...validDailyRoutine,
        morning: {
          ...validPeriodPlan,
          airQualityContext:
            "Observed PM2.5 of 115.5 µg/m³ and PM10 of 190.2 µg/m³ with CPCB sub-index 260.",
          reasoning:
            "Peak PM2.5 reached 140 µg/m³ near traffic corridor; OpenWeather index is 4/5.",
        },
      };

      const check = validateNoUnsupportedNumericalClaims(
        routineWithGroundedTelemetry
      );
      expect(check.valid).toBe(true);
      expect(check.violations).toHaveLength(0);
    });

    it("does not confuse ordinary time labels, dates, or errand counts with emission claims", () => {
      const routineWithTimeLabels: DailyRoutineResponse = {
        ...validDailyRoutine,
        date: "2026-11-20",
        overallSummary:
          "Diurnal cycle shows higher particulate concentration between 06:00 and 10:00 IST.",
        sustainableAlternatives: [
          "Combining 2 errands into 1 metro trip reduces total journeys.",
          "Shift morning commute after 09:30 IST to avoid peak traffic accumulation.",
        ],
      };

      const check = validateNoUnsupportedNumericalClaims(routineWithTimeLabels);
      expect(check.valid).toBe(true);
      expect(check.violations).toHaveLength(0);
    });

    it("flags unsupported fabricated quantitative CO2 savings claims", () => {
      const routineWithFabricatedData: DailyRoutineResponse = {
        ...validDailyRoutine,
        sustainableAlternatives: [
          "Taking the metro saved 3.5 kg of CO2 on your commute today.",
        ],
      };

      const check = validateNoUnsupportedNumericalClaims(
        routineWithFabricatedData
      );
      expect(check.valid).toBe(false);
      expect(check.violations.length).toBeGreaterThan(0);
      expect(check.violations[0]).toContain(
        "Unsupported quantitative emission claim detected in sustainableAlternatives[0]"
      );
    });

    it("flags unsupported quantitative grams/tons of carbon/PM2.5 claims", () => {
      const routineWithCarbonGrams: DailyRoutineResponse = {
        ...validDailyRoutine,
        sustainableAlternatives: [
          "Anti-idling avoids 500 grams of carbon per trip.",
        ],
      };

      const check = validateNoUnsupportedNumericalClaims(
        routineWithCarbonGrams
      );
      expect(check.valid).toBe(false);
      expect(check.violations.length).toBeGreaterThan(0);
      expect(check.violations[0]).toContain(
        "Unsupported quantitative emission claim detected in sustainableAlternatives[0]"
      );
    });

    it("flags unsupported percentage emission reduction claims", () => {
      const routineWithFabricatedPercent: DailyRoutineResponse = {
        ...validDailyRoutine,
        overallSummary:
          "Today's routine cuts emissions by 45% across your entire day.",
      };

      const check = validateNoUnsupportedNumericalClaims(
        routineWithFabricatedPercent
      );
      expect(check.valid).toBe(false);
      expect(check.violations.length).toBeGreaterThan(0);
      expect(check.violations[0]).toContain(
        "Unsupported percentage reduction claim detected in overallSummary"
      );
    });

    it("flags arbitrary quantitative carbon reduction assertions", () => {
      const routineWithArbitraryClaim: DailyRoutineResponse = {
        ...validDailyRoutine,
        sustainableAlternatives: [
          "Public transit yields 12 kg of CO2 reduction today.",
        ],
      };

      const check = validateNoUnsupportedNumericalClaims(
        routineWithArbitraryClaim
      );
      expect(check.valid).toBe(false);
      expect(check.violations.length).toBeGreaterThan(0);
      expect(check.violations[0]).toContain(
        "Unsupported quantitative carbon claim detected in sustainableAlternatives[0]"
      );
    });
  });

  describe("DailyRoutineRequestSchema", () => {
    it("accepts valid location and non-sensitive practical preferences", () => {
      const result = DailyRoutineRequestSchema.safeParse({
        location: {
          lat: 28.6139,
          lon: 77.209,
          city: "New Delhi",
        },
        preferences: {
          householdType: "family",
          commuteMode: "public_transport",
          outdoorActivityFrequency: "occasional",
        },
      });
      expect(result.success).toBe(true);
    });

    it("accepts empty object (all fields optional)", () => {
      const result = DailyRoutineRequestSchema.safeParse({});
      expect(result.success).toBe(true);
    });

    it("rejects latitude out of range", () => {
      const result = DailyRoutineRequestSchema.safeParse({
        location: { lat: 105, lon: 77.2 },
      });
      expect(result.success).toBe(false);
    });

    it("rejects longitude out of range", () => {
      const result = DailyRoutineRequestSchema.safeParse({
        location: { lat: 28.6, lon: -195 },
      });
      expect(result.success).toBe(false);
    });

    it("rejects invalid householdType", () => {
      const result = DailyRoutinePreferencesSchema.safeParse({
        householdType: "dormitory_roommates",
      });
      expect(result.success).toBe(false);
    });

    it("does not accept free-text health notes in preferences schema", () => {
      const parsed = DailyRoutinePreferencesSchema.safeParse({
        householdType: "family",
        notes: "Sensitive health note",
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        // Zod strips unspecified keys or doesn't expose notes on typed output
        expect((parsed.data as any).notes).toBeUndefined();
      }
    });
  });
});

