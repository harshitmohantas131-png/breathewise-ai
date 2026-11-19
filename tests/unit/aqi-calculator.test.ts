import { describe, it, expect } from "vitest";
import {
  getUSEPAAQICategory,
  getUSEPAHealthAdvice,
  calculateUSEPAPM25AQI,
  getAQICategory,
  getHealthAdvice,
  calculatePM25AQI,
  getCPCBCategory,
  calculateCPCBPM25SubIndex,
  calculateCPCBPM10SubIndex,
  getCPCBHealthAdvice,
  describeOpenWeatherIndex,
} from "@/lib/aq/aqi-calculator";

describe("AQI Calculator & Standards Differentiation", () => {
  describe("US EPA AQI Standard", () => {
    describe("getUSEPAAQICategory (and backward compatible getAQICategory)", () => {
      it("correctly identifies Good AQI (0-50)", () => {
        expect(getUSEPAAQICategory(25)).toBe("good");
        expect(getAQICategory(50)).toBe("good");
      });

      it("correctly identifies Moderate AQI (51-100)", () => {
        expect(getUSEPAAQICategory(51)).toBe("moderate");
        expect(getAQICategory(100)).toBe("moderate");
      });

      it("correctly identifies Unhealthy for Sensitive Groups (101-150)", () => {
        expect(getUSEPAAQICategory(101)).toBe("unhealthy-sensitive");
        expect(getAQICategory(150)).toBe("unhealthy-sensitive");
      });

      it("correctly identifies Unhealthy AQI (151-200)", () => {
        expect(getUSEPAAQICategory(151)).toBe("unhealthy");
        expect(getAQICategory(200)).toBe("unhealthy");
      });

      it("correctly identifies Very Unhealthy AQI (201-300)", () => {
        expect(getUSEPAAQICategory(201)).toBe("very-unhealthy");
        expect(getAQICategory(300)).toBe("very-unhealthy");
      });

      it("correctly identifies Hazardous AQI (>300)", () => {
        expect(getUSEPAAQICategory(301)).toBe("hazardous");
        expect(getAQICategory(450)).toBe("hazardous");
      });
    });

    describe("getUSEPAHealthAdvice", () => {
      it("provides safe advice for good air quality", () => {
        const advice = getUSEPAHealthAdvice("good");
        expect(advice.outdoorActivities).toBe("safe");
        expect(advice.maskRecommended).toBe(false);
        expect(advice.airPurifierRecommended).toBe(false);
      });

      it("recommends mask and purifier during unhealthy or hazardous air", () => {
        const unhealthyAdvice = getHealthAdvice("unhealthy");
        expect(unhealthyAdvice.outdoorActivities).toBe("avoid");
        expect(unhealthyAdvice.maskRecommended).toBe(true);
        expect(unhealthyAdvice.airPurifierRecommended).toBe(true);
      });
    });

    describe("calculateUSEPAPM25AQI", () => {
      it("returns 0 for negative input", () => {
        expect(calculateUSEPAPM25AQI(-5)).toBe(0);
        expect(calculatePM25AQI(-5)).toBe(0);
      });

      it("calculates AQI accurately at breakpoint boundaries", () => {
        expect(calculateUSEPAPM25AQI(0)).toBe(0);
        expect(calculateUSEPAPM25AQI(12.0)).toBe(50);
        expect(calculateUSEPAPM25AQI(35.4)).toBe(100);
        expect(calculateUSEPAPM25AQI(55.4)).toBe(150);
        expect(calculateUSEPAPM25AQI(150.4)).toBe(200);
      });
    });
  });

  describe("India CPCB NAQI Standard (MoEFCC)", () => {
    describe("getCPCBCategory", () => {
      it("correctly categorizes according to India's 6 official CPCB tiers", () => {
        expect(getCPCBCategory(35)).toBe("good");            // 0 - 50
        expect(getCPCBCategory(75)).toBe("satisfactory");    // 51 - 100
        expect(getCPCBCategory(150)).toBe("moderate");       // 101 - 200 (NOTE: under EPA, 150 is Unhealthy for Sensitive)
        expect(getCPCBCategory(250)).toBe("poor");           // 201 - 300
        expect(getCPCBCategory(350)).toBe("very-poor");      // 301 - 400
        expect(getCPCBCategory(450)).toBe("severe");         // 401 - 500+
      });
    });

    describe("calculateCPCBPM25SubIndex", () => {
      it("calculates CPCB sub-index based on official 2014 CPCB breakpoints", () => {
        expect(calculateCPCBPM25SubIndex(0)).toBe(0);
        expect(calculateCPCBPM25SubIndex(30)).toBe(50);      // 30 µg/m³ = 50 (Good)
        expect(calculateCPCBPM25SubIndex(60)).toBe(100);     // 60 µg/m³ = 100 (Satisfactory)
        expect(calculateCPCBPM25SubIndex(90)).toBe(200);     // 90 µg/m³ = 200 (Moderate)
        expect(calculateCPCBPM25SubIndex(120)).toBe(300);    // 120 µg/m³ = 300 (Poor)
        expect(calculateCPCBPM25SubIndex(250)).toBe(400);    // 250 µg/m³ = 400 (Very Poor)
      });
    });

    describe("calculateCPCBPM10SubIndex", () => {
      it("calculates CPCB PM10 sub-index based on official breakpoints", () => {
        expect(calculateCPCBPM10SubIndex(50)).toBe(50);
        expect(calculateCPCBPM10SubIndex(100)).toBe(100);
        expect(calculateCPCBPM10SubIndex(250)).toBe(200);
      });
    });

    describe("getCPCBHealthAdvice", () => {
      it("returns specific CPCB health statements", () => {
        const severeAdvice = getCPCBHealthAdvice("severe");
        expect(severeAdvice.outdoorActivities).toBe("avoid");
        expect(severeAdvice.maskRecommended).toBe(true);
        expect(severeAdvice.airPurifierRecommended).toBe(true);
      });
    });
  });

  describe("OpenWeather Qualitative Scale Separation", () => {
    it("distinguishes OpenWeather 1-5 integer scale from 0-500 numerical AQI", () => {
      const goodInfo = describeOpenWeatherIndex(1);
      expect(goodInfo.label).toBe("Good");
      expect(goodInfo.equivalentCPCBTier).toBe("good");

      const poorInfo = describeOpenWeatherIndex(4);
      expect(poorInfo.label).toBe("Poor");
      expect(poorInfo.equivalentCPCBTier).toBe("poor");
    });
  });
});
