import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  generatePersonalizedSustainabilityPlan,
  generateDeterministicFallbackPlan,
} from "@/lib/ai/sustainability-planner";
import {
  parseAndValidateSustainabilityPlanJson,
  validateNoUnsupportedEcoClaims,
} from "@/lib/validation/impact-schema";
import { resetCachedClient } from "@/lib/ai/gemini-client";
import {
  PersonalizedSustainabilityPlan,
  TotalImpactCalculationResult,
} from "@/types/sustainable-impact";

const mockGenerateContent = vi.fn();

vi.mock("@google/genai", () => {
  return {
    GoogleGenAI: vi.fn().mockImplementation(() => ({
      models: {
        generateContent: mockGenerateContent,
      },
    })),
    Type: {
      OBJECT: "OBJECT",
      STRING: "STRING",
      NUMBER: "NUMBER",
      INTEGER: "INTEGER",
      BOOLEAN: "BOOLEAN",
      ARRAY: "ARRAY",
    },
  };
});

describe("Gemini Sustainability Planner & Anti-Hallucination Guards", () => {
  const originalEnv = process.env;

  const sampleImpact: TotalImpactCalculationResult = {
    operationalTransportationKgCO2: 9.30,
    operationalElectricityKgCO2: 30.38,
    lifecycleWasteKgCO2e: 0.88,
    indicativeMixedBoundaryAggregateKg: 40.56,
    boundarySeparationNotice: "Boundary Separation Notice: Category subtotals operate under distinct greenhouse gas accounting boundaries...",
    totalAvoidedKgCO2e: 40.56,
    transportationKgCO2e: 9.30,
    electricityKgCO2e: 30.38,
    wasteKgCO2e: 0.88,
    actionsCalculatedCount: 3,
    qualitativeActionsCount: 1,
    individualResults: [],
    provenanceTrail: [],
    methodologyNotes: [],
  };

  const validPlan: PersonalizedSustainabilityPlan = {
    summary:
      "Adopting public transit commutes and raising your air conditioner thermostat saves significant greenhouse gas emissions.",
    recommendations: [
      {
        actionId: "transit_metro_commute",
        title: "Switch Daily Commute to Electric Metro Rail",
        category: "transportation",
        effort: "medium",
        practicalGuidance: "Take the metro on weekdays to avoid solo car traffic.",
        environmentalBenefit: "Electric metro rail emits ~18 g CO2 per passenger-km.",
        isCalculated: true,
        estimatedAvoidedKgCO2e: 9.30,
      },
    ],
    quickWins: [
      "Set room air conditioner to 24°C with ceiling fan circulation.",
    ],
    longTermHabits: [
      "Switch primary office commute to electric metro rail.",
    ],
    distinctionNote:
      "Important distinction: Avoiding carbon emissions mitigates global greenhouse gas accumulation over time, but individual daily actions do not immediately or directly alter local ambient particulate concentrations (PM2.5/PM10) or citywide AQI.",
    limitations: [
      "Calculations represent theoretical life-cycle greenhouse gas reductions.",
    ],
    generatedAt: new Date().toISOString(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    resetCachedClient();
    process.env = { ...originalEnv, GEMINI_API_KEY: "test-gemini-key" };
  });

  afterEach(() => {
    process.env = originalEnv;
    resetCachedClient();
  });

  // ==========================================================================
  // 1. Zod & Anti-Hallucination Validation Tests
  // ==========================================================================
  describe("parseAndValidateSustainabilityPlanJson", () => {
    it("successfully validates a compliant sustainability plan JSON", () => {
      const raw = JSON.stringify(validPlan);
      const result = parseAndValidateSustainabilityPlanJson(raw);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.recommendations.length).toBe(1);
        expect(result.data.recommendations[0].actionId).toBe("transit_metro_commute");
      }
    });

    it("strips markdown code blocks before validating", () => {
      const raw = `\`\`\`json\n${JSON.stringify(validPlan)}\n\`\`\``;
      const result = parseAndValidateSustainabilityPlanJson(raw);
      expect(result.success).toBe(true);
    });

    it("rejects malformed JSON", () => {
      const result = parseAndValidateSustainabilityPlanJson("invalid json {");
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("Malformed JSON");
      }
    });

    it("rejects plans missing required distinctionNote or summary", () => {
      const invalid = { ...validPlan, summary: "too short" };
      const result = parseAndValidateSustainabilityPlanJson(JSON.stringify(invalid));
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("Schema validation failed");
      }
    });
  });

  describe("validateNoUnsupportedEcoClaims", () => {
    it("rejects plans claiming that individual actions will directly reduce citywide AQI", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "Taking the metro will reduce Delhi AQI by 15 points this week.",
      };

      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
      expect(check.violations.some((v) => v.includes("unsupported environmental claim"))).toBe(
        true
      );
    });

    it("rejects plans promising guaranteed clean air or zero pollution", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        quickWins: ["This step guarantees complete safety from smog."],
      };

      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
    });

    it("rejects plans failing to explain the distinction between carbon and ambient AQI", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        distinctionNote: "General environmental note focusing exclusively on lifestyle efficiency and tree planting.",
      };

      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
      expect(check.violations.some((v) => v.includes("distinctionNote fails"))).toBe(true);
    });

    it("rejects plans asserting that cycling or walking has zero lifecycle emissions", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "Bicycling has zero lifecycle emissions and solves city travel without any embodied impact.",
      };

      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
      expect(check.violations.some((v) => v.includes("unsupported environmental claim"))).toBe(true);
    });

    it("rejects plans claiming 0.716, 0.675, or 0.912 is the operating margin factor", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "Electricity is calculated because the operating margin factor is 0.716 kg CO2/kWh.",
      };

      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
      expect(check.violations.some((v) => v.includes("unsupported environmental claim"))).toBe(true);

      const badPlan2: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "CEA reports the operating margin factor is 0.675 kg CO2/kWh for FY 2025-26.",
      };
      const check2 = validateNoUnsupportedEcoClaims(badPlan2);
      expect(check2.valid).toBe(false);

      const badPlan3: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "CEA reports the operating margin factor is 0.912 kg CO2/kWh.",
      };
      const check3 = validateNoUnsupportedEcoClaims(badPlan3);
      expect(check3.valid).toBe(false);
    });

    it("rejects plans asserting outdated CEA build margin (0.785) or combined margin (0.849)", () => {
      const badPlanBM: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "CEA reports the build margin factor is 0.785 tCO2/MWh.",
      };
      expect(validateNoUnsupportedEcoClaims(badPlanBM).valid).toBe(false);

      const badPlanCM: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "CEA reports the combined margin factor is 0.849 tCO2/MWh.",
      };
      expect(validateNoUnsupportedEcoClaims(badPlanCM).valid).toBe(false);
    });

    it("rejects plans claiming WARM source reduction includes landfill or combustion credits", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "WARM source reduction credits include avoided landfill and combustion emissions.",
      };
      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
      expect(check.violations.some((v) => v.includes("unsupported environmental claim"))).toBe(true);
    });

    it("rejects plans claiming packaging figures represent cradle-to-grave packaging savings", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "Packaging source reduction represents cradle-to-grave packaging savings across product life.",
      };
      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
      expect(check.violations.some((v) => v.includes("unsupported environmental claim"))).toBe(true);
    });

    it("rejects plans claiming remote work produces universally zero emissions", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "Remote work produces zero total emissions across all home activities.",
      };

      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
    });

    it("rejects plans asserting rigid break-even numbers for reusable items", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        recommendations: [
          {
            ...validPlan.recommendations[0],
            environmentalBenefit: "A reusable bottle must be used >50 times to break even against disposable bottles.",
          },
        ],
      };

      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
    });

    it("rejects plans claiming that EPA WARM factor is India-specific", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "EPA WARM factor is an India-specific benchmark for municipal packaging waste.",
      };

      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
      expect(check.violations.some((v) => v.includes("unsupported environmental claim"))).toBe(true);
    });

    it("rejects plans claiming CEA factor includes transmission and distribution losses", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "The CEA 0.675 grid factor accounts for transmission and distribution losses at the consumer socket.",
      };

      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
      expect(check.violations.some((v) => v.includes("unsupported environmental claim"))).toBe(true);
    });

    it("rejects plans claiming packaging figures include bottle blow molding or finished-product conversion", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "These avoided figures include bottle blow molding and complete life-cycle container shaping.",
      };

      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
      expect(check.violations.some((v) => v.includes("unsupported environmental claim"))).toBe(true);
    });

    it("rejects plans claiming 18.5g or 5.5g is a universal or certified standard weight", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "18.5g is the standard weight of all plastic bottles in the retail market.",
      };

      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
      expect(check.violations.some((v) => v.includes("unsupported environmental claim"))).toBe(true);
    });

    it("rejects plans claiming Danish EPA reports 5.5g HDPE bags", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "The Danish EPA reports 5.5g HDPE carry bags in Table 2.1 of its 2018 study.",
      };
      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
      expect(check.violations.some((v) => v.includes("unsupported environmental claim"))).toBe(true);
    });

    it("rejects plans claiming EPA or BMC established an 18.5g PET bottle", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "US EPA WARM and Beverage Marketing Corporation established the 18.5g single-serve bottle weight.",
      };
      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
      expect(check.violations.some((v) => v.includes("unsupported environmental claim"))).toBe(true);
    });

    it("rejects plans claiming illustrative packaging masses are certified industry averages", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "The 18.5g bottle is a certified industry average measurement for plastic packaging.",
      };
      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
      expect(check.violations.some((v) => v.includes("unsupported environmental claim"))).toBe(true);

      const badPlan2: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "The 5.5g carry bag is an official certified standard under international plastic frameworks.",
      };
      const check2 = validateNoUnsupportedEcoClaims(badPlan2);
      expect(check2.valid).toBe(false);
    });

    it("rejects plans claiming resin factors represent complete finished-product lifecycle emissions", () => {
      const badPlan: PersonalizedSustainabilityPlan = {
        ...validPlan,
        summary: "These resin factors represent complete finished-product lifecycle emissions including bottle blow molding.",
      };
      const check = validateNoUnsupportedEcoClaims(badPlan);
      expect(check.valid).toBe(false);
      expect(check.violations.some((v) => v.includes("unsupported environmental claim"))).toBe(true);
    });
  });

  // ==========================================================================
  // 2. Gemini Client & Fallback Tests
  // ==========================================================================
  describe("generatePersonalizedSustainabilityPlan", () => {
    it("calls Gemini with structured schema and returns validated plan", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify(validPlan),
      });

      const res = await generatePersonalizedSustainabilityPlan({
        selectedActionIds: ["transit_metro_commute"],
        deterministicImpact: sampleImpact,
      });

      expect(res.isAiGenerated).toBe(true);
      expect(res.plan.recommendations[0].title).toBe(
        "Switch Daily Commute to Electric Metro Rail"
      );
      expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    });

    it("falls back gracefully to deterministic plan when Gemini API key is missing", async () => {
      delete process.env.GEMINI_API_KEY;

      const res = await generatePersonalizedSustainabilityPlan({
        selectedActionIds: ["transit_metro_commute"],
        deterministicImpact: sampleImpact,
      });

      expect(res.isAiGenerated).toBe(false);
      expect(res.plan).toBeDefined();
      expect(res.plan.distinctionNote).toContain("Important distinction");
      expect(mockGenerateContent).not.toHaveBeenCalled();
    });

    it("falls back to deterministic plan when Gemini returns text violating anti-claim guard", async () => {
      const hallucinatedPlan = {
        ...validPlan,
        summary: "Your actions will reduce citywide AQI by 25 points tomorrow.",
      };

      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify(hallucinatedPlan),
      });

      const res = await generatePersonalizedSustainabilityPlan({
        selectedActionIds: ["transit_metro_commute"],
        deterministicImpact: sampleImpact,
      });

      expect(res.isAiGenerated).toBe(false);
      expect(res.plan.distinctionNote).toContain("Important distinction");
    });
  });

  describe("generateDeterministicFallbackPlan", () => {
    it("generates complete plan with recommendations, quick wins, and boundaries", () => {
      const plan = generateDeterministicFallbackPlan({
        selectedActionIds: ["transit_metro_commute", "energy_ac_temperature_setpoint"],
        deterministicImpact: sampleImpact,
      });

      expect(plan.summary).toContain("40.56 kg");
      expect(plan.quickWins.length).toBeGreaterThanOrEqual(2);
      expect(plan.longTermHabits.length).toBeGreaterThanOrEqual(2);
      expect(plan.distinctionNote).toContain("Important distinction");
      expect(plan.limitations.length).toBeGreaterThan(0);
      expect(plan.recommendations[0].estimatedAvoidedKgCO2e).toBeCloseTo(1.86, 2);
      expect(plan.recommendations[1].estimatedAvoidedKgCO2e).toBeCloseTo(30.38, 2);
    });
  });
});
