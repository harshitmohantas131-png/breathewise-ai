import { describe, it, expect } from "vitest";
import {
  calculateAvoidedEmissions,
  calculateRoutineScore,
  calculateTransportationImpact,
  calculateElectricityImpact,
  calculateWasteImpact,
  calculateTotalActionImpact,
  formatEmissionsDisplay,
  roundPrecision,
  isSafeNonNegativeNumber,
} from "@/lib/impact/impact-calculator";
import { WasteCalculationInputSchema } from "@/lib/validation/impact-schema";

describe("Sustainable Impact Deterministic Calculation Engine", () => {
  // ==========================================================================
  // Legacy Level 0 Compatibility Tests
  // ==========================================================================
  describe("Legacy calculateAvoidedEmissions", () => {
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

  describe("Legacy calculateRoutineScore", () => {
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
      expect(highExposureScore).toBeLessThan(60);
    });
  });

  // ==========================================================================
  // Level 5: Numerical Utilities & Validation Tests
  // ==========================================================================
  describe("Numerical Utilities", () => {
    it("correctly identifies safe non-negative finite numbers", () => {
      expect(isSafeNonNegativeNumber(0)).toBe(true);
      expect(isSafeNonNegativeNumber(15.5)).toBe(true);
      expect(isSafeNonNegativeNumber(-1)).toBe(false);
      expect(isSafeNonNegativeNumber(NaN)).toBe(false);
      expect(isSafeNonNegativeNumber(Infinity)).toBe(false);
      expect(isSafeNonNegativeNumber("15")).toBe(false);
    });

    it("rounds numbers to specified precision without floating-point artifacts", () => {
      expect(roundPrecision(1.23456, 2)).toBe(1.23);
      expect(roundPrecision(1.23556, 2)).toBe(1.24);
      expect(roundPrecision(NaN)).toBe(0);
      expect(roundPrecision(Infinity)).toBe(0);
    });

    it("formats emission displays clearly with appropriate units", () => {
      expect(formatEmissionsDisplay(0, "CO2e")).toBe("0.00 kg CO2e");
      expect(formatEmissionsDisplay(0.0005, "CO2e")).toBe("< 1 g CO2e");
      expect(formatEmissionsDisplay(0.45, "CO2")).toBe("450 g CO2");
      expect(formatEmissionsDisplay(2.345, "CO2e")).toBe("2.35 kg CO2e");
    });
  });

  // ==========================================================================
  // Level 5: Transportation Engine Tests
  // ==========================================================================
  describe("calculateTransportationImpact", () => {
    it("calculates avoided emissions for daily metro transit vs petrol car", () => {
      // 15 km * 5 trips = 75 km total
      // Baseline (petrol car): 75 km * 0.142 kg CO2/km = 10.65 kg CO2
      // Alternative (metro): 75 km * 0.018 kg CO2/km = 1.35 kg CO2
      // Avoided: 10.65 - 1.35 = 9.30 kg CO2
      const result = calculateTransportationImpact({
        distanceKm: 15,
        tripsPerWeek: 5,
        weeks: 1,
        baselineMode: "petrol_car",
        alternativeMode: "metro_transit",
      });

      expect(result.category).toBe("transportation");
      expect(result.baselineEmissionsKg).toBeCloseTo(10.65, 2);
      expect(result.alternativeEmissionsKg).toBeCloseTo(1.35, 2);
      expect(result.avoidedEmissionsKg).toBeCloseTo(9.30, 2);
      expect(result.pollutantType).toBe("CO2");
      expect(result.isQualitativeOnly).toBe(false);
      expect(result.steps.length).toBe(4);
      expect(result.steps[0].resultUnit).toBe("passenger-km");
      expect(result.factorsUsed.length).toBe(2);
      expect(result.assumptions.length).toBeGreaterThan(0);
    });

    it("evaluates remote work as avoided commuter vehicular travel emissions with boundary notice", () => {
      const res = calculateTransportationImpact({
        distanceKm: 15,
        tripsPerWeek: 2,
        baselineMode: "petrol_car",
        alternativeMode: "remote_work",
      });
      // 30 km * 0.142 = 4.26 kg CO2
      expect(res.avoidedEmissionsKg).toBeCloseTo(4.26, 2);
      expect(res.steps[2].formula).toContain("Avoided commuter vehicular travel emissions only");
    });

    it("converts vehicle-km factors to passenger-km when occupancy > 1 is specified", () => {
      // 10 km * 5 trips = 50 km total
      // Solo baseline (occupancy 1): 50 * 0.142 = 7.10 kg CO2
      // 2-person occupancy baseline: 50 * (0.142 / 2) = 3.55 kg CO2
      const solo = calculateTransportationImpact({
        distanceKm: 10,
        tripsPerWeek: 5,
        weeks: 1,
        baselineMode: "petrol_car",
        alternativeMode: "active_mobility",
      });
      const carpool = calculateTransportationImpact({
        distanceKm: 10,
        tripsPerWeek: 5,
        weeks: 1,
        baselineMode: "petrol_car",
        alternativeMode: "active_mobility",
        occupancy: 2,
      });

      expect(solo.baselineEmissionsKg).toBeCloseTo(7.10, 2);
      expect(carpool.baselineEmissionsKg).toBeCloseTo(3.55, 2);
      expect(carpool.avoidedEmissionsKg).toBeCloseTo(3.55, 2);
    });

    it("calculates avoided emissions for active mobility (walking/cycling)", () => {
      // 3 km * 4 trips = 12 km
      // Baseline: 12 km * 0.142 = 1.704 kg CO2
      // Alternative: 12 km * 0.000 = 0.000 kg CO2
      // Avoided: 1.704 kg CO2
      const result = calculateTransportationImpact({
        distanceKm: 3,
        tripsPerWeek: 4,
        weeks: 1,
        baselineMode: "petrol_car",
        alternativeMode: "active_mobility",
      });

      expect(result.avoidedEmissionsKg).toBeCloseTo(1.704, 2);
      expect(result.alternativeEmissionsKg).toBe(0);
    });

    it("calculates carpooling avoided emissions", () => {
      // Carpool factor: 0.071 kg CO2/p-km
      const result = calculateTransportationImpact({
        distanceKm: 20,
        tripsPerWeek: 5,
        weeks: 1,
        baselineMode: "petrol_car",
        alternativeMode: "carpool_2p",
      });

      // 100 km * (0.142 - 0.071) = 7.1 kg
      expect(result.avoidedEmissionsKg).toBeCloseTo(7.1, 1);
    });

    it("rejects negative distance with informative error", () => {
      expect(() =>
        calculateTransportationImpact({
          distanceKm: -5,
          tripsPerWeek: 2,
          baselineMode: "petrol_car",
          alternativeMode: "metro_transit",
        })
      ).toThrowError(/Invalid distance/);
    });

    it("rejects NaN or non-finite inputs", () => {
      expect(() =>
        calculateTransportationImpact({
          distanceKm: NaN,
          tripsPerWeek: 5,
          baselineMode: "petrol_car",
          alternativeMode: "metro_transit",
        })
      ).toThrowError(/Invalid distance/);

      expect(() =>
        calculateTransportationImpact({
          distanceKm: 10,
          tripsPerWeek: Infinity,
          baselineMode: "petrol_car",
          alternativeMode: "metro_transit",
        })
      ).toThrowError(/Invalid trips/);
    });

    it("rejects unsupported mode selection", () => {
      expect(() =>
        calculateTransportationImpact({
          distanceKm: 10,
          tripsPerWeek: 5,
          baselineMode: "unsupported_mode" as any,
          alternativeMode: "metro_transit",
        })
      ).toThrowError(/Unsupported transit mode selection/);
    });
  });

  // ==========================================================================
  // Level 5: Household Electricity Engine Tests
  // ==========================================================================
  describe("calculateElectricityImpact", () => {
    it("calculates avoided emissions using official CEA India grid factor (0.675 kg CO2/kWh)", () => {
      // 45 kWh saved * 0.675 = 30.375 kg CO2
      const result = calculateElectricityImpact({
        electricitySavedKwh: 45,
        periodDays: 30,
      });

      expect(result.category).toBe("household_energy");
      expect(result.avoidedEmissionsKg).toBeCloseTo(30.375, 2);
      expect(result.pollutantType).toBe("CO2");
      expect(result.isQualitativeOnly).toBe(false);
      expect(result.factorsUsed[0].id).toBe("GRID_INDIA_CEA");
      expect(result.factorsUsed[0].source.publisher).toContain(
        "Central Electricity Authority"
      );
      expect(result.factorsUsed[0].unit).toBe("kg CO2/kWh");
      expect(result.steps[1].resultUnit).toBe("kg CO2");
      expect(result.steps[1].description).toContain("excludes T&D losses");
      expect(result.steps[1].formula).toContain("excludes T&D losses");
    });

    it("rejects negative electricity consumption with informative error", () => {
      expect(() =>
        calculateElectricityImpact({
          electricitySavedKwh: -15,
        })
      ).toThrowError(/Invalid electricity/);
    });

    it("rejects unknown grid factor IDs", () => {
      expect(() =>
        calculateElectricityImpact({
          electricitySavedKwh: 50,
          gridFactorId: "NON_EXISTENT_FACTOR",
        })
      ).toThrowError(/Grid emission factor 'NON_EXISTENT_FACTOR' is not recognized/);
    });
  });

  // ==========================================================================
  // Level 5: Waste Engine Tests
  // ==========================================================================
  describe("calculateWasteImpact", () => {
    it("calculates packaging emissions avoided for reusable water bottles using US EPA WARM factor", () => {
      // 20 bottles * 0.044 kg CO2e/bottle (18.5g PET bottle) = 0.88 kg CO2e
      const result = calculateWasteImpact({
        itemType: "reusable_water_bottle",
        countAvoided: 20,
      });

      expect(result.category).toBe("waste_reduction");
      expect(result.avoidedEmissionsKg).toBeCloseTo(0.88, 2);
      expect(result.isQualitativeOnly).toBe(false);
      expect(result.factorsUsed[0].source.publisher).toContain("Environmental Protection Agency");
      expect(result.steps[0].formula).toContain("0.044 kg CO2e/bottle");
      expect(result.steps[0].description).toContain("illustrative 18.5g bottle");
      expect(result.steps[0].description).toContain("avoided raw-material acquisition and manufacturing");
    });

    it("calculates avoided emissions for reusable shopping bags", () => {
      // 15 bags * 0.009 kg CO2e/bag (5.5g HDPE carry bag) = 0.135 kg CO2e
      const result = calculateWasteImpact({
        itemType: "reusable_shopping_bag",
        countAvoided: 15,
      });

      expect(result.avoidedEmissionsKg).toBeCloseTo(0.135, 2);
      expect(result.isQualitativeOnly).toBe(false);
      expect(result.steps[0].formula).toContain("0.009 kg CO2e/bag");
      expect(result.steps[0].description).toContain("illustrative 5.5g bag");
      expect(result.steps[0].description).toContain("avoided raw-material acquisition and manufacturing");
    });

    it("returns qualitative-only without fabricated numbers for residential composting", () => {
      const result = calculateWasteImpact({
        itemType: "composting_organic",
        countAvoided: 30,
      });

      expect(result.category).toBe("waste_reduction");
      expect(result.isQualitativeOnly).toBe(true);
      expect(result.avoidedEmissionsKg).toBe(0);
      expect(result.displayAvoided).toBe("Qualitative Benefit");
      expect(result.assumptions[0]).toContain("No universal residential methane capture factor");
    });

    it("rejects negative counts with informative error", () => {
      expect(() =>
        calculateWasteImpact({
          itemType: "reusable_water_bottle",
          countAvoided: -5,
        })
      ).toThrowError(/Invalid count/);
    });

    it("supports configurable item mass for PET water bottles", () => {
      // 20 bottles with custom 12g mass (0.012 kg * 2.392 kg CO2e/kg = 0.0287 kg CO2e/bottle; 20 * 0.028704 = 0.574 kg CO2e)
      const result = calculateWasteImpact({
        itemType: "reusable_water_bottle",
        countAvoided: 20,
        customItemMassGrams: 12,
      });

      expect(result.avoidedEmissionsKg).toBeCloseTo(0.57, 2);
      expect(result.steps[0].formula).toContain("configured 12g");
      expect(result.assumptions.some((a) => a.includes("Configured Item Mass: 12g"))).toBe(true);
    });

    it("supports configurable item mass and verified HDPE material for carry bags", () => {
      // 15 bags with custom 8g mass (0.008 kg * 1.565 kg CO2e/kg = 0.01252 kg CO2e/bag; 15 * 0.01252 = 0.1878 kg CO2e)
      const result = calculateWasteImpact({
        itemType: "reusable_shopping_bag",
        countAvoided: 15,
        customItemMassGrams: 8,
        assumedMaterial: "HDPE",
      });

      expect(result.avoidedEmissionsKg).toBeCloseTo(0.19, 2);
      expect(result.steps[0].formula).toContain("configured 8g");
      expect(result.assumptions.some((a) => a.includes("Configured Item Mass: 8g"))).toBe(true);
      expect(result.assumptions.some((a) => a.includes("Assumed Product Material: HDPE"))).toBe(true);
    });

    it("validates valid material-factor combinations (PET bottle + PET, HDPE bag + HDPE)", () => {
      const bottleResult = calculateWasteImpact({
        itemType: "reusable_water_bottle",
        countAvoided: 10,
        assumedMaterial: "PET",
      });
      expect(bottleResult.avoidedEmissionsKg).toBeCloseTo(0.44, 2);
      expect(bottleResult.factorsUsed[0].id).toBe("WASTE_PET_BOTTLE_AVOIDED");

      const bagResult = calculateWasteImpact({
        itemType: "reusable_shopping_bag",
        countAvoided: 10,
        assumedMaterial: "HDPE",
      });
      expect(bagResult.avoidedEmissionsKg).toBeCloseTo(0.09, 2);
      expect(bagResult.factorsUsed[0].id).toBe("WASTE_PLASTIC_BAG_AVOIDED");
    });

    it("rejects mismatched material combinations with clear validation errors", () => {
      expect(() =>
        calculateWasteImpact({
          itemType: "reusable_water_bottle",
          countAvoided: 10,
          assumedMaterial: "HDPE" as any,
        })
      ).toThrowError(/Invalid material-factor combination.*reusable_water_bottle.*requires material 'PET'/);

      expect(() =>
        calculateWasteImpact({
          itemType: "reusable_shopping_bag",
          countAvoided: 10,
          assumedMaterial: "PET" as any,
        })
      ).toThrowError(/Invalid material-factor combination.*reusable_shopping_bag.*requires material 'HDPE'/);

      expect(() =>
        calculateWasteImpact({
          itemType: "composting_organic",
          countAvoided: 10,
          assumedMaterial: "PET" as any,
        })
      ).toThrowError(/Invalid material-factor combination.*composting_organic.*does not accept plastic resin/);
    });

    it("confirms custom mass validation rejects zero, negative, NaN, Infinity and values above 1000g", () => {
      const invalidMasses = [0, -5, -0.01, NaN, Infinity, -Infinity, 1001, 2500];

      invalidMasses.forEach((badMass) => {
        expect(() =>
          calculateWasteImpact({
            itemType: "reusable_water_bottle",
            countAvoided: 10,
            customItemMassGrams: badMass,
          })
        ).toThrowError(/Invalid customItemMassGrams/);
      });
    });

    it("confirms default illustrative masses remain 18.5g PET and 5.5g HDPE when omitted", () => {
      const bottle = calculateWasteImpact({
        itemType: "reusable_water_bottle",
        countAvoided: 1,
      });
      expect(bottle.avoidedEmissionsKg).toBeCloseTo(0.044, 3);
      expect(bottle.assumptions.some((a) => a.includes("18.5g"))).toBe(true);

      const bag = calculateWasteImpact({
        itemType: "reusable_shopping_bag",
        countAvoided: 1,
      });
      expect(bag.avoidedEmissionsKg).toBeCloseTo(0.009, 3);
      expect(bag.assumptions.some((a) => a.includes("5.5g"))).toBe(true);
    });

    it("enforces schema-level validation for material-factor integrity and mass bounds", () => {
      // Valid cases
      expect(
        WasteCalculationInputSchema.safeParse({
          itemType: "reusable_water_bottle",
          countAvoided: 5,
          assumedMaterial: "PET",
          customItemMassGrams: 20,
        }).success
      ).toBe(true);

      expect(
        WasteCalculationInputSchema.safeParse({
          itemType: "reusable_shopping_bag",
          countAvoided: 5,
          assumedMaterial: "HDPE",
          customItemMassGrams: 6,
        }).success
      ).toBe(true);

      // Mismatched materials
      expect(
        WasteCalculationInputSchema.safeParse({
          itemType: "reusable_water_bottle",
          countAvoided: 5,
          assumedMaterial: "HDPE",
        }).success
      ).toBe(false);

      expect(
        WasteCalculationInputSchema.safeParse({
          itemType: "reusable_shopping_bag",
          countAvoided: 5,
          assumedMaterial: "PET",
        }).success
      ).toBe(false);

      expect(
        WasteCalculationInputSchema.safeParse({
          itemType: "composting_organic",
          countAvoided: 5,
          assumedMaterial: "PET",
        }).success
      ).toBe(false);

      // Mass > 1000g rejected
      expect(
        WasteCalculationInputSchema.safeParse({
          itemType: "reusable_water_bottle",
          countAvoided: 5,
          customItemMassGrams: 1500,
        }).success
      ).toBe(false);
    });
  });

  // ==========================================================================
  // Level 5: Total Aggregate Impact Engine Tests
  // ==========================================================================
  describe("calculateTotalActionImpact", () => {
    it("aggregates avoided emissions across transport, electricity, and waste with separated boundaries", () => {
      const total = calculateTotalActionImpact({
        selectedActionIds: ["transit_metro_commute", "energy_ac_temperature_setpoint"],
        customTransportation: {
          distanceKm: 15,
          tripsPerWeek: 5,
          weeks: 1,
          baselineMode: "petrol_car",
          alternativeMode: "metro_transit",
        },
        customElectricity: {
          electricitySavedKwh: 45,
          periodDays: 30,
        },
        customWaste: {
          itemType: "reusable_water_bottle",
          countAvoided: 20,
        },
      });

      // Transport: 9.30 + Electricity: 30.375 + Waste: 0.88 = 40.555 -> 40.56 kg
      expect(total.totalAvoidedKgCO2e).toBeCloseTo(40.56, 1);
      expect(total.transportationKgCO2e).toBeCloseTo(9.30, 1);
      expect(total.electricityKgCO2e).toBeCloseTo(30.38, 1);
      expect(total.wasteKgCO2e).toBeCloseTo(0.88, 1);
      expect(total.operationalTransportationKgCO2).toBeCloseTo(9.30, 1);
      expect(total.operationalElectricityKgCO2).toBeCloseTo(30.38, 1);
      expect(total.lifecycleWasteKgCO2e).toBeCloseTo(0.88, 1);
      expect(total.indicativeMixedBoundaryAggregateKg).toBeCloseTo(40.56, 1);
      expect(total.boundarySeparationNotice).toBeDefined();
      expect(total.actionsCalculatedCount).toBe(3);
      expect(total.provenanceTrail.length).toBeGreaterThan(0);
      expect(
        total.methodologyNotes.some((n) => /weighted[- ]average/i.test(n))
      ).toBe(true);
    });

    it("handles empty or zero actions gracefully without throwing", () => {
      const emptyTotal = calculateTotalActionImpact({
        selectedActionIds: [],
      });

      expect(emptyTotal.totalAvoidedKgCO2e).toBe(0);
      expect(emptyTotal.actionsCalculatedCount).toBe(0);
      expect(emptyTotal.qualitativeActionsCount).toBe(0);
      expect(emptyTotal.individualResults).toEqual([]);
      expect(emptyTotal.provenanceTrail.length).toBeGreaterThan(0);
    });
  });
});
