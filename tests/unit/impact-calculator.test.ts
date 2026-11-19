import { describe, it, expect } from "vitest";
import {
  calculateAvoidedEmissions,
  calculateRoutineScore,
} from "@/lib/calculations/impact-calculator";

describe("Impact Calculator", () => {
  describe("calculateAvoidedEmissions", () => {
    it("returns 0 grams for zero or negative distance", () => {
      expect(calculateAvoidedEmissions(0, "metro")).toBe(0);
      expect(calculateAvoidedEmissions(-10, "active")).toBe(0);
    });

    it("calculates avoided emissions for active transit (100% saved vs gasoline car)", () => {
      // 10km * 192g/km = 1920g saved
      expect(calculateAvoidedEmissions(10, "active")).toBe(1920);
    });

    it("calculates avoided emissions for electric metro transit", () => {
      // 10km * (192 - 28) = 1640g saved
      expect(calculateAvoidedEmissions(10, "metro")).toBe(1640);
    });

    it("calculates avoided emissions for bus transit", () => {
      // 10km * (192 - 68) = 1240g saved
      expect(calculateAvoidedEmissions(10, "bus")).toBe(1240);
    });
  });

  describe("calculateRoutineScore", () => {
    it("calculates baseline score with bonus for sustainable transit", () => {
      const score = calculateRoutineScore({
        outdoorExposureHours: 1,
        currentAQI: 40,
        sustainableCommute: true,
        indoorPurifierUsed: false,
      });
      expect(score).toBe(100);
    });

    it("penalizes prolonged outdoor exposure during severe AQI (>200)", () => {
      const highExposureScore = calculateRoutineScore({
        outdoorExposureHours: 4,
        currentAQI: 280,
        sustainableCommute: false,
        indoorPurifierUsed: false,
      });
      // 100 - (4 * 15 = 50 max penalty) = 50
      expect(highExposureScore).toBeLessThan(60);
    });
  });
});

