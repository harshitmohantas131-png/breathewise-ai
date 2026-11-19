import { describe, it, expect } from "vitest";
import {
  getAQICategory,
  getHealthAdvice,
  calculatePM25AQI,
} from "@/lib/aq/aqi-calculator";

describe("AQI Calculator", () => {
  describe("getAQICategory", () => {
    it("correctly identifies Good AQI (0-50)", () => {
      expect(getAQICategory(25)).toBe("good");
      expect(getAQICategory(50)).toBe("good");
    });

    it("correctly identifies Moderate AQI (51-100)", () => {
      expect(getAQICategory(51)).toBe("moderate");
      expect(getAQICategory(100)).toBe("moderate");
    });

    it("correctly identifies Unhealthy for Sensitive Groups (101-150)", () => {
      expect(getAQICategory(101)).toBe("unhealthy-sensitive");
      expect(getAQICategory(150)).toBe("unhealthy-sensitive");
    });

    it("correctly identifies Unhealthy AQI (151-200)", () => {
      expect(getAQICategory(151)).toBe("unhealthy");
      expect(getAQICategory(200)).toBe("unhealthy");
    });

    it("correctly identifies Very Unhealthy AQI (201-300)", () => {
      expect(getAQICategory(201)).toBe("very-unhealthy");
      expect(getAQICategory(300)).toBe("very-unhealthy");
    });

    it("correctly identifies Hazardous AQI (>300)", () => {
      expect(getAQICategory(301)).toBe("hazardous");
      expect(getAQICategory(450)).toBe("hazardous");
    });
  });

  describe("getHealthAdvice", () => {
    it("provides safe advice for good air quality", () => {
      const advice = getHealthAdvice("good");
      expect(advice.outdoorActivities).toBe("safe");
      expect(advice.maskRecommended).toBe(false);
      expect(advice.airPurifierRecommended).toBe(false);
    });

    it("recommends mask and purifier during unhealthy or hazardous air", () => {
      const unhealthyAdvice = getHealthAdvice("unhealthy");
      expect(unhealthyAdvice.outdoorActivities).toBe("avoid");
      expect(unhealthyAdvice.maskRecommended).toBe(true);
      expect(unhealthyAdvice.airPurifierRecommended).toBe(true);

      const hazardousAdvice = getHealthAdvice("hazardous");
      expect(hazardousAdvice.outdoorActivities).toBe("avoid");
      expect(hazardousAdvice.maskRecommended).toBe(true);
    });
  });

  describe("calculatePM25AQI", () => {
    it("returns 0 for negative input", () => {
      expect(calculatePM25AQI(-5)).toBe(0);
    });

    it("calculates AQI accurately at breakpoint boundaries", () => {
      expect(calculatePM25AQI(0)).toBe(0);
      expect(calculatePM25AQI(12.0)).toBe(50);
      expect(calculatePM25AQI(35.4)).toBe(100);
      expect(calculatePM25AQI(55.4)).toBe(150);
      expect(calculatePM25AQI(150.4)).toBe(200);
    });
  });
});

