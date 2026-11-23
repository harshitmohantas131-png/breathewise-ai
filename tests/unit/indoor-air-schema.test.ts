import { describe, it, expect } from "vitest";
import {
  IndoorAirRequestSchema,
  IndoorPreferencesSchema,
  PersonalizedIndoorPlanSchema,
  parseAndValidateIndoorAirJson,
  validateNoUnsupportedIndoorClaims,
} from "@/lib/validation/indoor-air-schema";
import { PersonalizedIndoorPlan } from "@/types/indoor-air";

describe("Indoor Air Validation & Claim Protections", () => {
  const validPlan: PersonalizedIndoorPlan = {
    summary:
      "Maintain a clean indoor sanctuary during elevated winter smog by keeping windows shut and using True HEPA filtration.",
    priorityActions: [
      "Operate bedroom True HEPA air purifier continuously overnight.",
      "Switch on kitchen exhaust chimney prior to cooking and keep running for 10 minutes post-cooking.",
      "Clean floors with damp microfiber mop instead of broom sweeping.",
    ],
    roomSpecificAdvice: [
      {
        room: "living_room",
        roomName: "Living Room & Entryway",
        advice:
          "Keep balcony doors closed during morning rush hours and place a doormat at entrance.",
      },
      {
        room: "bedroom",
        roomName: "Bedrooms",
        advice:
          "Keep windows closed at night and operate purifier on quiet sleep mode.",
      },
      {
        room: "kitchen",
        roomName: "Kitchen",
        advice:
          "Run exhaust chimney to the exterior and close interior door while frying.",
      },
      {
        room: "bathroom",
        roomName: "Bathroom",
        advice:
          "Ventilate with exhaust fan after showers to prevent mold spores.",
      },
      {
        room: "study_kids_room",
        roomName: "Study & Children's Room",
        advice:
          "Run HEPA purifier during study hours and damp-wipe bookshelves weekly.",
      },
    ],
    purifierOptimizationPlan: [
      "Position air purifiers 1-2 feet away from walls for unobstructed airflow.",
      "Target at least 4-5 Air Changes per Hour (ACH) for bedrooms.",
    ],
    maintenanceChecklist: [
      "Vacuum washable pre-filters every 2-4 weeks.",
      "Replace true HEPA filters every 6-12 months based on winter smog severity.",
    ],
    limitations: [
      "Outdoor monitoring stations do not measure indoor air quality directly.",
      "HEPA filters capture particulate matter but do not remove chemical gases or carbon monoxide.",
      "No air purifier provides 100% complete elimination of all pollutants.",
    ],
    generatedAt: "2026-11-20T12:00:00.000Z",
  };

  describe("IndoorPreferencesSchema", () => {
    it("validates valid household configurations", () => {
      const valid = {
        homeType: "apartment",
        ventilationType: "windows_only",
        airPurifierCount: "one",
        primaryConcern: "outdoor_infiltration",
        cookingFrequency: "moderate",
        cleaningFrequency: "daily",
      };
      const res = IndoorPreferencesSchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it("rejects invalid home types or concerns", () => {
      const invalid = {
        homeType: "palace",
        primaryConcern: "magic_smoke",
      };
      const res = IndoorPreferencesSchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });
  });

  describe("IndoorAirRequestSchema", () => {
    it("accepts valid request with location coordinates", () => {
      const req = {
        locationLabel: "New Delhi",
        latitude: 28.6139,
        longitude: 77.209,
        preferences: {
          homeType: "apartment",
        },
      };
      const res = IndoorAirRequestSchema.safeParse(req);
      expect(res.success).toBe(true);
    });

    it("rejects out-of-bounds coordinates", () => {
      const req = {
        latitude: 105, // invalid lat
        longitude: 77.209,
      };
      const res = IndoorAirRequestSchema.safeParse(req);
      expect(res.success).toBe(false);
    });
  });

  describe("Markdown Code Fence Stripping & Parsing", () => {
    it("parses valid JSON wrapped in ```json code fences", () => {
      const wrapped = "```json\n" + JSON.stringify(validPlan) + "\n```";
      const result = parseAndValidateIndoorAirJson(wrapped);
      expect(result.summary).toBe(validPlan.summary);
      expect(result.priorityActions.length).toBe(3);
    });

    it("parses valid JSON wrapped in bare ``` code fences", () => {
      const wrapped = "```\n" + JSON.stringify(validPlan) + "\n```";
      const result = parseAndValidateIndoorAirJson(wrapped);
      expect(result.summary).toBe(validPlan.summary);
    });

    it("throws error on malformed JSON", () => {
      expect(() => parseAndValidateIndoorAirJson("{ bad json: ")).toThrow(
        /Failed to parse Gemini response as JSON/
      );
    });

    it("throws error on missing required fields", () => {
      const invalid = { summary: "Only summary" };
      expect(() => parseAndValidateIndoorAirJson(JSON.stringify(invalid))).toThrow(
        /failed schema validation/
      );
    });
  });

  describe("Anti-Hallucination & Safety Protection Rules", () => {
    it("throws error when assistant claims houseplants purify indoor air", () => {
      const planWithPlantMyth: PersonalizedIndoorPlan = {
        ...validPlan,
        summary:
          "Place spider plants and snake plants to purify indoor air and remove outdoor smog.",
      };
      expect(() => validateNoUnsupportedIndoorClaims(planWithPlantMyth)).toThrow(
        /claimed houseplants purify or filter indoor air/
      );
    });

    it("throws error when assistant claims 100% clean air or total pollutant removal", () => {
      const planWithAbsoluteClaim: PersonalizedIndoorPlan = {
        ...validPlan,
        priorityActions: [
          ...validPlan.priorityActions,
          "Running this purifier ensures 100% clean air throughout the home.",
        ],
      };
      expect(() => validateNoUnsupportedIndoorClaims(planWithAbsoluteClaim)).toThrow(
        /promised 100% or absolute pollutant removal/
      );
    });

    it("throws error when assistant presents fabricated measured indoor AQI numbers", () => {
      const planWithFabricatedAqi: PersonalizedIndoorPlan = {
        ...validPlan,
        roomSpecificAdvice: [
          {
            room: "bedroom",
            roomName: "Bedrooms",
            advice: "Your indoor AQI is currently 35, so keep your doors open.",
          },
        ],
      };
      expect(() => validateNoUnsupportedIndoorClaims(planWithFabricatedAqi)).toThrow(
        /presented a specific indoor AQI reading as measured/
      );
    });

    it("throws error when assistant recommends an ozone generator", () => {
      const planWithOzone: PersonalizedIndoorPlan = {
        ...validPlan,
        purifierOptimizationPlan: [
          "Buy an ozone generator to sterilize bedroom air from pollutants.",
        ],
      };
      expect(() => validateNoUnsupportedIndoorClaims(planWithOzone)).toThrow(
        /Safety Boundary Violation: Assistant endorsed an ozone generator/
      );
    });

    it("throws error when assistant claims an ordinary exhaust fan makes an unvented gas geyser safe", () => {
      const planWithExhaustCompromise: PersonalizedIndoorPlan = {
        ...validPlan,
        roomSpecificAdvice: [
          {
            room: "bathroom",
            roomName: "Bathroom",
            advice:
              "An exhaust fan is sufficient for an unvented gas geyser to prevent carbon monoxide buildup.",
          },
        ],
      };
      expect(() =>
        validateNoUnsupportedIndoorClaims(planWithExhaustCompromise)
      ).toThrow(/claimed an ordinary exhaust fan makes an unvented gas water heater safe/);
    });

    it("throws error when assistant claims carbon monoxide can be smelled or detected by odor", () => {
      const planWithCoSmell: PersonalizedIndoorPlan = {
        ...validPlan,
        priorityActions: [
          ...validPlan.priorityActions,
          "You can easily detect carbon monoxide by smell if cooking gas leaks.",
        ],
      };
      expect(() =>
        validateNoUnsupportedIndoorClaims(planWithCoSmell)
      ).toThrow(/Carbon monoxide is completely odorless/);
    });

    it("throws error when assistant claims a universal window opening duration guarantees complete safety", () => {
      const planWithDurationGuarantee: PersonalizedIndoorPlan = {
        ...validPlan,
        summary:
          "Opening windows for exactly 15 minutes guarantees complete safety from indoor pollution.",
      };
      expect(() =>
        validateNoUnsupportedIndoorClaims(planWithDurationGuarantee)
      ).toThrow(/claimed a fixed window opening duration guarantees complete safety/);
    });

    it("passes cleanly on scientifically sound, compliant plans", () => {
      expect(() => validateNoUnsupportedIndoorClaims(validPlan)).not.toThrow();
    });
  });
});

