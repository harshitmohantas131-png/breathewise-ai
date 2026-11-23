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
    expect(FACTOR_SOURCES.CEA_2024.url).toBe("https://cea.nic.in/cdm-co2-baseline-database/");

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
    expect(gridFactor?.unit).toBe("kg CO2e/kWh");
    expect(gridFactor?.pollutantType).toBe("CO2e");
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
