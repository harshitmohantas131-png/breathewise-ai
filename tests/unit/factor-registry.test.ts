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
    expect(FACTOR_SOURCES.CEA_2026.url).toBe("https://cea.nic.in/cdm-co2-baseline-view/");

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

  it("verifies Indian national grid emission factor matches CEA baseline v20.0 (0.716 kg CO2/kWh)", () => {
    const gridFactor = getEmissionFactor("GRID_INDIA_CEA");
    expect(gridFactor).not.toBeNull();
    expect(gridFactor?.value).toBe(0.716);
    expect(gridFactor?.unit).toBe("kg CO2/kWh");
    expect(gridFactor?.pollutantType).toBe("CO2");
    expect(gridFactor?.accountingScope).toBe("operational_indirect_grid");
    expect(gridFactor?.financialYear).toBe("FY 2022-23");
    expect(gridFactor?.methodologyClassification).toContain("Weighted Average");
  });

  it("verifies CEA baseline v22.0 national grid emission factor for FY 2024-25 (0.710 kg CO2/kWh)", () => {
    const gridFactor = getEmissionFactor("GRID_INDIA_CEA_V22_FY25");
    expect(gridFactor).not.toBeNull();
    expect(gridFactor?.value).toBe(0.710);
    expect(gridFactor?.unit).toBe("kg CO2/kWh");
    expect(gridFactor?.pollutantType).toBe("CO2");
    expect(gridFactor?.financialYear).toBe("FY 2024-25");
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

  it("verifies EPA WARM v15 packaging factor conversions and break-even qualifications", () => {
    const bottleFactor = getEmissionFactor("WASTE_PET_BOTTLE_AVOIDED");
    expect(bottleFactor?.value).toBe(0.044);
    expect(bottleFactor?.unit).toBe("kg CO2e/item");
    expect(bottleFactor?.pollutantType).toBe("CO2e");
    expect(bottleFactor?.accountingScope).toBe("lifecycle_cradle_to_grave");
    expect(bottleFactor?.assumptions.some((a) => a.includes("WARM Version 15"))).toBe(true);
    expect(bottleFactor?.assumptions.some((a) => a.includes(">50 times"))).toBe(true);

    const bagFactor = getEmissionFactor("WASTE_PLASTIC_BAG_AVOIDED");
    expect(bagFactor?.value).toBe(0.010);
    expect(bagFactor?.unit).toBe("kg CO2e/item");
    expect(bagFactor?.pollutantType).toBe("CO2e");
    expect(bagFactor?.accountingScope).toBe("lifecycle_cradle_to_grave");
    expect(bagFactor?.assumptions.some((a) => a.includes("WARM Version 15"))).toBe(true);
    expect(bagFactor?.assumptions.some((a) => a.includes(">100 reuses"))).toBe(true);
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
