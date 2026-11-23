import { describe, it, expect } from "vitest";
import {
  EMISSION_FACTOR_REGISTRY,
  FACTOR_SOURCES,
  getEmissionFactor,
  getFactorsByCategory,
} from "@/lib/impact/factor-registry";

describe("Emission Factor Registry & Provenance", () => {
  it("includes official Indian institutional sources (CEA, ARAI, BEE)", () => {
    expect(FACTOR_SOURCES.CEA_2024).toBeDefined();
    expect(FACTOR_SOURCES.CEA_2024.publisher).toContain("Central Electricity Authority");
    expect(FACTOR_SOURCES.CEA_2024.url).toBe("https://cea.nic.in/cdm-co2-baseline-view/");

    expect(FACTOR_SOURCES.CEA_2026).toBeDefined();
    expect(FACTOR_SOURCES.CEA_2026.url).toBe("https://cea.nic.in/cdm-co2-baseline-view?lang=en&mappingId=234");

    expect(FACTOR_SOURCES.ARAI_TERI_2022).toBeDefined();
    expect(FACTOR_SOURCES.ARAI_TERI_2022.publisher).toContain("Automotive Research Association");

    expect(FACTOR_SOURCES.BEE_2023).toBeDefined();
    expect(FACTOR_SOURCES.BEE_2023.publisher).toContain("Bureau of Energy Efficiency");
  });

  it("ensures all registered emission factors have valid positive values and documentation", () => {
    for (const [key, factor] of Object.entries(EMISSION_FACTOR_REGISTRY)) {
      expect(factor.id).toBe(key);
      expect(factor.value).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(factor.value)).toBe(true);
      expect(factor.source).toBeDefined();
      expect(factor.source.url).toMatch(/^https?:\/\//);
      expect(factor.assumptions.length).toBeGreaterThan(0);
      expect(["CO2", "CO2e"]).toContain(factor.pollutantType);
    }
  });

  it("verifies Indian national grid emission factor matches CEA baseline v22.0 (0.675 kg CO2/kWh for FY 2025-26)", () => {
    const gridFactor = getEmissionFactor("GRID_INDIA_CEA");
    expect(gridFactor).not.toBeNull();
    expect(gridFactor?.value).toBe(0.675);
    expect(gridFactor?.unit).toBe("kg CO2/kWh");
    expect(gridFactor?.pollutantType).toBe("CO2");
    expect(gridFactor?.accountingScope).toBe("operational_indirect_grid");
    expect(gridFactor?.financialYear).toBe("FY 2025-26");
    expect(gridFactor?.version).toBe("User Guide Version 22.0");
    expect(gridFactor?.methodologyClassification).toContain("Weighted Average");
  });

  it("verifies CEA grid factor terminology classifies as generation-weighted average and explicitly excludes T&D losses", () => {
    const gridFactor = getEmissionFactor("GRID_INDIA_CEA");
    expect(gridFactor).not.toBeNull();
    expect(gridFactor?.name).toContain("Generation-Weighted Average");
    expect(gridFactor?.tdLossesExcluded).toBe(true);
    expect(gridFactor?.assumptions.some((a) => a.includes("Transmission & Distribution (T&D) losses"))).toBe(true);
    expect(gridFactor?.assumptions.some((a) => a.includes("NOT adjusted for T&D losses and is NOT a consumer-metered delivery factor"))).toBe(true);
    expect(gridFactor?.methodologyClassification).toContain("excludes T&D losses");
  });

  it("verifies CEA Version 22.0 reference values, OM/BM/CM distinctions, and net generation basis", () => {
    const gridFactor = getEmissionFactor("GRID_INDIA_CEA");
    expect(gridFactor).not.toBeNull();
    expect(gridFactor?.value).toBe(0.675);
    expect(gridFactor?.unit).toBe("kg CO2/kWh");
    expect(gridFactor?.pollutantType).toBe("CO2");
    expect(gridFactor?.financialYear).toBe("FY 2025-26");
    expect(gridFactor?.assumptions.some((a) => a.includes("net electricity generation into the grid"))).toBe(true);
    expect(gridFactor?.assumptions.some((a) => a.includes("Simple Operating Margin (OM = 0.963 tCO2/MWh)"))).toBe(true);
    expect(gridFactor?.assumptions.some((a) => a.includes("Build Margin (BM = 0.446 tCO2/MWh)"))).toBe(true);
    expect(gridFactor?.assumptions.some((a) => a.includes("Combined Margin (CM = 0.705 tCO2/MWh)"))).toBe(true);
    expect(FACTOR_SOURCES.CEA_2026.notes).toContain("0.963");
    expect(FACTOR_SOURCES.CEA_2026.notes).toContain("0.446");
    expect(FACTOR_SOURCES.CEA_2026.notes).toContain("0.705");
  });

  it("verifies historical CEA scenarios are preserved as explicitly dated entries", () => {
    const histFY25 = getEmissionFactor("GRID_INDIA_CEA_HISTORICAL_FY25");
    expect(histFY25).not.toBeNull();
    expect(histFY25?.value).toBe(0.710);
    expect(histFY25?.financialYear).toBe("FY 2024-25");
    expect(histFY25?.tdLossesExcluded).toBe(true);

    const histFY23 = getEmissionFactor("GRID_INDIA_CEA_HISTORICAL_FY23");
    expect(histFY23).not.toBeNull();
    expect(histFY23?.value).toBe(0.716);
    expect(histFY23?.financialYear).toBe("FY 2022-23");
    expect(histFY23?.tdLossesExcluded).toBe(true);
  });

  it("verifies transport electricity factors are recalculated using 0.675 kg CO2/kWh", () => {
    const metro = getEmissionFactor("TRANSPORT_METRO");
    expect(metro?.value).toBe(0.018); // 0.0265 * 0.675

    const ev2w = getEmissionFactor("TRANSPORT_ELECTRIC_2W");
    expect(ev2w?.value).toBe(0.024); // 0.035 * 0.675

    const evCar = getEmissionFactor("TRANSPORT_ELECTRIC_CAR");
    expect(evCar?.value).toBe(0.088); // 0.130 * 0.675
  });

  it("verifies transport emission factors are harmonized to operational scope and CO2 gas basis", () => {
    const transportKeys = [
      "TRANSPORT_PETROL_CAR_SOLO",
      "TRANSPORT_DIESEL_CAR_SOLO",
      "TRANSPORT_CAB_SOLO",
      "TRANSPORT_METRO",
      "TRANSPORT_CITY_BUS",
      "TRANSPORT_ELECTRIC_2W",
      "TRANSPORT_ELECTRIC_CAR",
      "TRANSPORT_CARPOOL_2P",
      "TRANSPORT_ACTIVE",
      "TRANSPORT_REMOTE_WORK",
    ];

    transportKeys.forEach((key) => {
      const factor = getEmissionFactor(key);
      expect(factor).not.toBeNull();
      expect(factor?.category).toBe("transportation");
      expect(factor?.pollutantType).toBe("CO2");
      expect(factor?.accountingScope).toMatch(/^operational_/);
    });
  });

  it("verifies active mobility contains explicit non-zero lifecycle disclaimer", () => {
    const activeFactor = getEmissionFactor("TRANSPORT_ACTIVE");
    expect(activeFactor?.value).toBe(0.0);
    expect(
      activeFactor?.assumptions.some((a) =>
        a.includes("NOT zero lifecycle emissions")
      )
    ).toBe(true);
  });

  it("verifies EPA WARM v15 packaging factor conversions and qualitative break-even explanations", () => {
    const bottleFactor = getEmissionFactor("WASTE_PET_BOTTLE_AVOIDED");
    expect(bottleFactor?.value).toBe(0.044);
    expect(bottleFactor?.unit).toBe("kg CO2e/item");
    expect(bottleFactor?.pollutantType).toBe("CO2e");
    expect(bottleFactor?.accountingScope).toBe("avoided_raw_material_and_manufacturing");
    expect(bottleFactor?.assumptions.some((a) => a.includes("WARM Version 15"))).toBe(true);
    expect(bottleFactor?.assumptions.some((a) => a.includes("avoided raw-material acquisition and manufacturing"))).toBe(true);
    expect(bottleFactor?.assumptions.some((a) => a.includes("NOT include avoided landfill or combustion"))).toBe(true);
    expect(bottleFactor?.assumptions.some((a) => a.includes("routine, persistent daily reuse"))).toBe(true);

    const bagFactor = getEmissionFactor("WASTE_PLASTIC_BAG_AVOIDED");
    expect(bagFactor?.value).toBe(0.009); // -1.42 MTCO2E/ton current mix HDPE
    expect(bagFactor?.unit).toBe("kg CO2e/item");
    expect(bagFactor?.pollutantType).toBe("CO2e");
    expect(bagFactor?.accountingScope).toBe("avoided_raw_material_and_manufacturing");
    expect(bagFactor?.assumptions.some((a) => a.includes("WARM Version 15"))).toBe(true);
    expect(bagFactor?.assumptions.some((a) => a.includes("avoided raw-material acquisition and manufacturing"))).toBe(true);
    expect(bagFactor?.assumptions.some((a) => a.includes("NOT include avoided landfill or combustion"))).toBe(true);
    expect(bagFactor?.assumptions.some((a) => a.includes("consistently across their lifespan"))).toBe(true);
    expect(bagFactor?.assumptions.some((a) => a.includes("India-specific factor"))).toBe(true);
  });

  it("verifies PET bottle item-mass provenance, illustrative assumption label, and finished-product conversion limitation", () => {
    const bottle = getEmissionFactor("WASTE_PET_BOTTLE_AVOIDED");
    expect(bottle).not.toBeNull();
    expect(bottle?.isIllustrative).toBe(true);
    expect(bottle?.finishedProductConversionExcluded).toBe(true);
    expect(bottle?.itemMassGrams).toBe(18.5);
    expect(bottle?.itemMassProvenance).toBeDefined();
    expect(bottle?.itemMassProvenance?.isIllustrativeAssumption).toBe(true);
    expect(bottle?.itemMassProvenance?.isDirectlyReportedInSource).toBe(false);
    expect(bottle?.itemMassProvenance?.sourceTitle).toBeDefined();
    expect(bottle?.itemMassProvenance?.publisher).toContain("BreatheWiseAI Project Assumption");
    expect(bottle?.itemMassProvenance?.url).toMatch(/^https?:\/\//);
    expect(bottle?.itemMassProvenance?.variationNotes).toContain("18.5g is an internal illustrative project assumption");
    expect(bottle?.itemMassProvenance?.variationNotes).toContain("NOT established or certified by US EPA WARM or Beverage Marketing Corporation");
    expect(bottle?.assumptions.some((a) => a.includes("Product Conversion Limitation"))).toBe(true);
    expect(bottle?.assumptions.some((a) => a.includes("product-specific container conversion emissions"))).toBe(true);
    expect(bottle?.assumptions.some((a) => a.includes("illustrative project assumption, NOT a certified industry average"))).toBe(true);
    expect(bottle?.assumptions.some((a) => a.includes("NOT established by US EPA WARM or Beverage Marketing Corporation"))).toBe(true);
  });

  it("verifies HDPE bag item-mass provenance, illustrative assumption label, and film extrusion limitation", () => {
    const bag = getEmissionFactor("WASTE_PLASTIC_BAG_AVOIDED");
    expect(bag).not.toBeNull();
    expect(bag?.isIllustrative).toBe(true);
    expect(bag?.finishedProductConversionExcluded).toBe(true);
    expect(bag?.itemMassGrams).toBe(5.5);
    expect(bag?.itemMassProvenance).toBeDefined();
    expect(bag?.itemMassProvenance?.isIllustrativeAssumption).toBe(true);
    expect(bag?.itemMassProvenance?.isDirectlyReportedInSource).toBe(false);
    expect(bag?.itemMassProvenance?.publisher).toContain("BreatheWiseAI Project Assumption");
    expect(bag?.itemMassProvenance?.variationNotes).toContain("5.5g is an internal illustrative project assumption");
    expect(bag?.itemMassProvenance?.variationNotes).toContain("NOT reported by the 2018 Danish EPA study");
    expect(bag?.assumptions.some((a) => a.includes("Product Conversion Limitation"))).toBe(true);
    expect(bag?.assumptions.some((a) => a.includes("product-specific container conversion emissions"))).toBe(true);
    expect(bag?.assumptions.some((a) => a.includes("illustrative project assumption without claiming external verification"))).toBe(true);
    expect(bag?.assumptions.some((a) => a.includes("Danish EPA study (2018) reports LDPE carrier bags (17.9g to 29g) and does NOT establish a 5.5g HDPE bag"))).toBe(true);
    expect(bag?.assumptions.some((a) => a.includes("LDPE measurements are not relabeled as HDPE"))).toBe(true);
  });

  it("verifies factor-to-material mapping (HDPE factor applied strictly to HDPE, PET to PET)", () => {
    const bottle = getEmissionFactor("WASTE_PET_BOTTLE_AVOIDED");
    expect(bottle?.assumptions.some((a) => a.includes("applied specifically to PET resin"))).toBe(true);

    const bag = getEmissionFactor("WASTE_PLASTIC_BAG_AVOIDED");
    expect(bag?.assumptions.some((a) => a.includes("applied strictly when the assumed material is verified as HDPE"))).toBe(true);
  });

  it("getFactorsByCategory filters entries accurately", () => {
    const transportFactors = getFactorsByCategory("transportation");
    expect(transportFactors.length).toBeGreaterThan(0);
    transportFactors.forEach((f) => expect(f.category).toBe("transportation"));

    const energyFactors = getFactorsByCategory("household_energy");
    expect(energyFactors.length).toBeGreaterThan(0);
    energyFactors.forEach((f) => expect(f.category).toBe("household_energy"));
  });

  it("returns null for non-existent factor keys", () => {
    expect(getEmissionFactor("INVALID_KEY_123")).toBeNull();
  });
});
