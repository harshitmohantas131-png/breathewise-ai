import { describe, it, expect } from "vitest";
import {
  calculateAchImperial,
  calculateAchMetric,
  convertCfmToM3h,
  convertM3hToCfm,
  estimateRequiredCadr,
  CFM_TO_M3H,
} from "@/lib/indoor/cadr-calculator";

describe("CADR and ACH Sizing Calculations", () => {
  describe("Unit Conversions", () => {
    it("converts CFM to m³/h with correct factor (~1.699)", () => {
      expect(convertCfmToM3h(100)).toBeCloseTo(169.9, 1);
      expect(convertCfmToM3h(0)).toBe(0);
      expect(convertCfmToM3h(-50)).toBe(0);
    });

    it("converts m³/h to CFM with inverse factor (~0.589)", () => {
      expect(convertM3hToCfm(169.9)).toBeCloseTo(100, 0);
      expect(convertM3hToCfm(0)).toBe(0);
      expect(convertM3hToCfm(-100)).toBe(0);
    });
  });

  describe("Imperial ACH Calculation", () => {
    it("calculates ACH accurately using Imperial units: (CADR [CFM] * 60) / Volume [cu ft]", () => {
      // Room: 200 sq ft, 8.5 ft ceiling = 1700 cu ft volume
      // CADR: 150 CFM
      // ACH = (150 * 60) / 1700 = 9000 / 1700 ≈ 5.29 ACH
      const result = calculateAchImperial({
        cadrCfm: 150,
        roomAreaSqFt: 200,
        ceilingHeightFt: 8.5,
      });

      expect(result.roomVolumeCuFt).toBe(1700);
      expect(result.ach).toBe(5.29);
      expect(result.cadrCfm).toBe(150);
    });

    it("handles default 8.5 ft ceiling height when omitted", () => {
      const result = calculateAchImperial({
        cadrCfm: 100,
        roomAreaSqFt: 150,
      });

      expect(result.roomVolumeCuFt).toBe(1275);
      expect(result.ach).toBeCloseTo((100 * 60) / 1275, 2);
    });

    it("returns zero for invalid or non-positive inputs", () => {
      expect(
        calculateAchImperial({ cadrCfm: 0, roomAreaSqFt: 200 }).ach
      ).toBe(0);
      expect(
        calculateAchImperial({ cadrCfm: -50, roomAreaSqFt: 200 }).ach
      ).toBe(0);
      expect(
        calculateAchImperial({ cadrCfm: 100, roomAreaSqFt: 0 }).ach
      ).toBe(0);
    });
  });

  describe("Metric ACH Calculation", () => {
    it("calculates ACH accurately using Metric units: CADR [m³/h] / Volume [m³]", () => {
      // Room: 20 m², 2.6 m ceiling = 52 m³ volume
      // CADR: 260 m³/h
      // ACH = 260 / 52 = 5.00 ACH
      const result = calculateAchMetric({
        cadrM3h: 260,
        roomAreaM2: 20,
        ceilingHeightM: 2.6,
      });

      expect(result.roomVolumeM3).toBe(52);
      expect(result.ach).toBe(5.0);
      expect(result.cadrM3h).toBe(260);
    });

    it("returns zero for invalid or non-positive metric inputs", () => {
      expect(
        calculateAchMetric({ cadrM3h: 0, roomAreaM2: 20 }).ach
      ).toBe(0);
      expect(
        calculateAchMetric({ cadrM3h: 200, roomAreaM2: -10 }).ach
      ).toBe(0);
    });
  });

  describe("Required CADR Estimation", () => {
    it("estimates required CADR in both CFM and m³/h for target ACH", () => {
      // Room: 200 sq ft, 8.5 ft ceiling = 1700 cu ft
      // Target ACH: 4.5
      // Required CFM = (1700 * 4.5) / 60 = 7650 / 60 = 127.5 CFM
      // Required m³/h = 127.5 * 1.69901 ≈ 216.6 m³/h
      const result = estimateRequiredCadr({
        roomAreaSqFt: 200,
        ceilingHeightFt: 8.5,
        targetAch: 4.5,
      });

      expect(result.roomVolumeCuFt).toBe(1700);
      expect(result.targetAch).toBe(4.5);
      expect(result.requiredCadrCfm).toBe(127.5);
      expect(result.requiredCadrM3h).toBeCloseTo(127.5 * CFM_TO_M3H, 1);
    });

    it("returns zero when room area or target ACH is invalid", () => {
      expect(
        estimateRequiredCadr({ roomAreaSqFt: 0 }).requiredCadrCfm
      ).toBe(0);
      expect(
        estimateRequiredCadr({ roomAreaSqFt: 100, targetAch: 0 })
          .requiredCadrCfm
      ).toBe(0);
    });
  });
});
