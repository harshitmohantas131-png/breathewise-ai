/**
 * BreatheWiseAI — Deterministic Sustainable Impact Calculation Engine
 *
 * Implements rigorous, transparent mathematical models for greenhouse gas emission
 * avoidance across transportation, household electricity, waste reduction, and daily lifestyle.
 *
 * CORE SCIENTIFIC & ARCHITECTURAL PRINCIPLES:
 * 1. Sourced Factors: All numerical factors are drawn from verified institutional registries (CEA, ARAI, BEE, US EPA).
 * 2. Non-Negative & Finite: Rejects NaN, Infinity, negative distances, negative kWh, and invalid frequencies.
 * 3. No Fabricated Carbon: Where reliable factors are unavailable (e.g. general composting), calculations are marked qualitative-only.
 * 4. Distinct Gas Types: Clearly distinguishes direct CO2 from life-cycle CO2 equivalent (CO2e).
 * 5. Transparent Steps: Every estimate exposes its formula, inputs, factors, and institutional source.
 * 6. Honest Disclaimers: Theoretical carbon savings are not presented as independently measured atmospheric outcomes.
 */

import {
  EMISSION_FACTOR_REGISTRY,
  FACTOR_SOURCES,
} from "@/lib/impact/factor-registry";
import {
  ActionCategory,
  CalculationStep,
  DeterministicCalculationResult,
  ElectricityCalculationInput,
  EmissionFactorEntry,
  EmissionFactorSource,
  TotalImpactCalculationResult,
  TrackedActionRecord,
  TransportationCalculationInput,
  WasteCalculationInput,
} from "@/types/sustainable-impact";

// ============================================================================
// Scientific Precision & Formatting Utilities
// ============================================================================

export const METHODOLOGY_DISCLAIMER =
  "Estimated avoided emissions are calculated using published institutional emission factors (CEA India, ARAI, BEE, US EPA) and represent theoretical direct operational emissions (CO2) or material source reduction (CO2e). Electricity calculations apply CEA generation-weighted-average factors based on net generation into the grid that are not adjusted for transmission and distribution (T&D) losses. Packaging calculations apply US EPA WARM resin source-reduction factors representing avoided raw-material acquisition and manufacturing emissions with illustrative product mass assumptions (product-specific container conversion emissions are not separately quantified). They do not constitute certified regulatory carbon credits or independently measured real-time atmospheric outcomes, and do not directly reduce ambient PM2.5 AQI.";

export const BOUNDARY_SEPARATION_DISCLAIMER =
  "Boundary Separation Notice: Category subtotals operate under distinct greenhouse gas accounting boundaries and must not be aggregated into an unverified harmonized footprint. Operational transportation and grid electricity represent direct/indirect operational CO2 emissions (Scope 1/2), whereas packaging waste represents illustrative avoided raw-material acquisition and manufacturing CO2e (Scope 3 upstream, not complete cradle-to-grave lifecycle savings). The mixed-boundary sum is provided strictly as an indicative educational reference.";

export function isSafeNonNegativeNumber(val: unknown): val is number {
  return (
    typeof val === "number" &&
    Number.isFinite(val) &&
    !Number.isNaN(val) &&
    val >= 0
  );
}

export function roundPrecision(val: number, decimals: number = 2): number {
  if (!Number.isFinite(val) || Number.isNaN(val)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

export function formatEmissionsDisplay(
  kg: number,
  pollutantType: "CO2" | "CO2e" = "CO2e"
): string {
  if (!Number.isFinite(kg) || kg <= 0) {
    return `0.00 kg ${pollutantType}`;
  }
  if (kg < 0.001) {
    return `< 1 g ${pollutantType}`;
  }
  if (kg < 1) {
    const g = Math.round(kg * 1000);
    return `${g} g ${pollutantType}`;
  }
  return `${roundPrecision(kg, 2).toFixed(2)} kg ${pollutantType}`;
}

// ============================================================================
// 1. Transportation Calculation Engine
// ============================================================================

const TRANSPORT_BASELINE_FACTOR_MAP: Record<string, string> = {
  petrol_car: "TRANSPORT_PETROL_CAR_SOLO",
  diesel_car: "TRANSPORT_DIESEL_CAR_SOLO",
  cab_solo: "TRANSPORT_CAB_SOLO",
};

const TRANSPORT_ALTERNATIVE_FACTOR_MAP: Record<string, string> = {
  metro_transit: "TRANSPORT_METRO",
  city_bus: "TRANSPORT_CITY_BUS",
  electric_2w: "TRANSPORT_ELECTRIC_2W",
  active_mobility: "TRANSPORT_ACTIVE",
  carpool_2p: "TRANSPORT_CARPOOL_2P",
  remote_work: "TRANSPORT_REMOTE_WORK",
};

export function calculateTransportationImpact(
  input: TransportationCalculationInput
): DeterministicCalculationResult {
  // 1. Numerical validation
  if (!isSafeNonNegativeNumber(input.distanceKm)) {
    throw new Error(
      "Invalid distance: must be a non-negative finite number in kilometers."
    );
  }
  if (!isSafeNonNegativeNumber(input.tripsPerWeek)) {
    throw new Error(
      "Invalid trips: must be a non-negative finite number of trips per week."
    );
  }
  const weeks = input.weeks !== undefined ? input.weeks : 1;
  if (!isSafeNonNegativeNumber(weeks)) {
    throw new Error("Invalid weeks: must be a non-negative finite number.");
  }

  // 2. Resolve baseline and alternative emission factor entries
  const baselineKey = TRANSPORT_BASELINE_FACTOR_MAP[input.baselineMode];
  const alternativeKey =
    TRANSPORT_ALTERNATIVE_FACTOR_MAP[input.alternativeMode];

  const baselineFactor = baselineKey
    ? EMISSION_FACTOR_REGISTRY[baselineKey]
    : null;
  const alternativeFactor = alternativeKey
    ? EMISSION_FACTOR_REGISTRY[alternativeKey]
    : null;

  if (!baselineFactor || !alternativeFactor) {
    throw new Error(
      `Unsupported transit mode selection: baseline '${input.baselineMode}' or alternative '${input.alternativeMode}' is not registered.`
    );
  }

  // 3. Boundary & Accounting Scope Validation:
  // Reject comparing direct operational factors against full life-cycle LCA without boundary harmonization
  const isBaselineOperational =
    !baselineFactor.accountingScope ||
    baselineFactor.accountingScope.startsWith("operational");
  const isAlternativeOperational =
    !alternativeFactor.accountingScope ||
    alternativeFactor.accountingScope.startsWith("operational");

  if (!isBaselineOperational || !isAlternativeOperational) {
    throw new Error(
      "Boundary mismatch: cannot compare operational transit emissions with life-cycle emissions without boundary harmonization."
    );
  }

  // 4. Functional Unit Normalization: Convert factors to per passenger-km (p-km)
  // Vehicle-km factors are normalized by passenger occupancy (defaulting to 1 for solo passenger)
  const baselineOccupancy =
    input.occupancy || baselineFactor.occupancyDefault || 1;
  const baselineFactorPerPkm =
    baselineFactor.functionalUnit === "passenger_km"
      ? baselineFactor.value
      : baselineFactor.value / baselineOccupancy;

  const altOccupancy = alternativeFactor.occupancyDefault || 1;
  const alternativeFactorPerPkm =
    alternativeFactor.functionalUnit === "passenger_km"
      ? alternativeFactor.value
      : alternativeFactor.value / altOccupancy;

  // 5. Perform deterministic calculation
  const totalDistanceKm = input.distanceKm * input.tripsPerWeek * weeks;
  const baselineEmissionsKg = totalDistanceKm * baselineFactorPerPkm;
  const alternativeEmissionsKg = totalDistanceKm * alternativeFactorPerPkm;
  const avoidedEmissionsKg = Math.max(
    0,
    baselineEmissionsKg - alternativeEmissionsKg
  );

  // Both operational factors use CO2 in Level 5.1
  const pollutantType =
    alternativeFactor.pollutantType === "CO2e" ||
    baselineFactor.pollutantType === "CO2e"
      ? "CO2e"
      : "CO2";

  const steps: CalculationStep[] = [
    {
      description: "Total commuter travel evaluated",
      formula: "Distance (km) × Trips per week × Weeks",
      inputValues: {
        distanceKm: input.distanceKm,
        tripsPerWeek: input.tripsPerWeek,
        weeks,
      },
      resultValue: roundPrecision(totalDistanceKm, 2),
      resultUnit: "passenger-km",
    },
    {
      description: `Baseline operational emissions from ${baselineFactor.name}`,
      formula:
        baselineFactor.functionalUnit === "passenger_km"
          ? "Total distance (km) × Baseline emission factor (kg CO2/p-km)"
          : `Total distance (km) × [Vehicle factor (${baselineFactor.value} kg CO2/v-km) ÷ Occupancy (${baselineOccupancy})]`,
      inputValues: {
        totalDistanceKm: roundPrecision(totalDistanceKm, 2),
        factorPerPkm: roundPrecision(baselineFactorPerPkm, 4),
        occupancy: baselineOccupancy,
      },
      resultValue: roundPrecision(baselineEmissionsKg, 3),
      resultUnit: `kg ${baselineFactor.pollutantType}`,
    },
    {
      description: `Alternative operational emissions from ${alternativeFactor.name}`,
      formula:
        input.alternativeMode === "remote_work"
          ? "Avoided commuter vehicular travel emissions only (excludes additional home office electricity or heating/cooling)"
          : alternativeFactor.functionalUnit === "passenger_km"
          ? "Total distance (km) × Alternative emission factor (kg CO2/p-km)"
          : `Total distance (km) × [Vehicle factor (${alternativeFactor.value} kg CO2/v-km) ÷ Occupancy (${altOccupancy})]`,
      inputValues: {
        totalDistanceKm: roundPrecision(totalDistanceKm, 2),
        factorPerPkm: roundPrecision(alternativeFactorPerPkm, 4),
        occupancy: altOccupancy,
      },
      resultValue: roundPrecision(alternativeEmissionsKg, 3),
      resultUnit: `kg ${alternativeFactor.pollutantType}`,
    },
    {
      description: "Avoided direct operational emissions",
      formula: "Baseline emissions (kg) - Alternative emissions (kg)",
      inputValues: {
        baselineKg: roundPrecision(baselineEmissionsKg, 3),
        alternativeKg: roundPrecision(alternativeEmissionsKg, 3),
      },
      resultValue: roundPrecision(avoidedEmissionsKg, 3),
      resultUnit: `kg ${pollutantType}`,
    },
  ];

  return {
    category: "transportation",
    baselineEmissionsKg: roundPrecision(baselineEmissionsKg, 3),
    alternativeEmissionsKg: roundPrecision(alternativeEmissionsKg, 3),
    avoidedEmissionsKg: roundPrecision(avoidedEmissionsKg, 3),
    displayAvoided: formatEmissionsDisplay(avoidedEmissionsKg, pollutantType),
    pollutantType,
    isQualitativeOnly: false,
    steps,
    factorsUsed: [baselineFactor, alternativeFactor],
    assumptions: [
      ...baselineFactor.assumptions,
      ...alternativeFactor.assumptions,
    ],
    limitationsDisclaimer: METHODOLOGY_DISCLAIMER,
  };
}

// ============================================================================
// 2. Household Electricity Calculation Engine
// ============================================================================

export function calculateElectricityImpact(
  input: ElectricityCalculationInput
): DeterministicCalculationResult {
  // 1. Numerical validation
  if (!isSafeNonNegativeNumber(input.electricitySavedKwh)) {
    throw new Error(
      "Invalid electricity: must be a non-negative finite number in kilowatt-hours (kWh)."
    );
  }
  const periodDays = input.periodDays !== undefined ? input.periodDays : 30;
  if (!isSafeNonNegativeNumber(periodDays)) {
    throw new Error("Invalid period days: must be a non-negative finite number.");
  }

  // 2. Resolve grid factor (defaults to official Indian CEA baseline)
  const factorKey = input.gridFactorId || "GRID_INDIA_CEA";
  const gridFactor = EMISSION_FACTOR_REGISTRY[factorKey];

  if (!gridFactor) {
    throw new Error(
      `Grid emission factor '${factorKey}' is not recognized in the registry.`
    );
  }

  // 3. Compute avoided emissions
  const avoidedEmissionsKg = input.electricitySavedKwh * gridFactor.value;

  const steps: CalculationStep[] = [
    {
      description: "Household electricity saved",
      formula: "Reported energy reduction (kWh)",
      inputValues: {
        electricitySavedKwh: input.electricitySavedKwh,
        periodDays,
      },
      resultValue: roundPrecision(input.electricitySavedKwh, 2),
      resultUnit: "kWh",
    },
    {
      description: `Avoided grid generation emissions using ${gridFactor.name} (based on net generation into grid; not adjusted for T&D losses; excludes T&D losses)`,
      formula: `Electricity saved (kWh) × Generation-weighted grid factor (${gridFactor.unit}) [based on net generation; excludes T&D losses]`,
      inputValues: {
        electricitySavedKwh: input.electricitySavedKwh,
        gridFactor: gridFactor.value,
        gridFactorUnit: gridFactor.unit,
      },
      resultValue: roundPrecision(avoidedEmissionsKg, 3),
      resultUnit: `kg ${gridFactor.pollutantType || "CO2"}`,
    },
  ];

  const pollutantType = (gridFactor.pollutantType as "CO2" | "CO2e") || "CO2";

  return {
    category: "household_energy",
    baselineEmissionsKg: roundPrecision(avoidedEmissionsKg, 3),
    alternativeEmissionsKg: 0,
    avoidedEmissionsKg: roundPrecision(avoidedEmissionsKg, 3),
    displayAvoided: formatEmissionsDisplay(avoidedEmissionsKg, pollutantType),
    pollutantType,
    isQualitativeOnly: false,
    steps,
    factorsUsed: [gridFactor],
    assumptions: [...gridFactor.assumptions],
    limitationsDisclaimer: METHODOLOGY_DISCLAIMER,
  };
}

// ============================================================================
// 3. Waste Reduction Calculation Engine
// ============================================================================

export function calculateWasteImpact(
  input: WasteCalculationInput
): DeterministicCalculationResult {
  // 1. Numerical validation
  if (!isSafeNonNegativeNumber(input.countAvoided)) {
    throw new Error(
      "Invalid count: must be a non-negative finite integer of items avoided."
    );
  }
  if (
    input.customItemMassGrams !== undefined &&
    (!isSafeNonNegativeNumber(input.customItemMassGrams) ||
      input.customItemMassGrams <= 0 ||
      input.customItemMassGrams > 1000)
  ) {
    throw new Error(
      "Invalid customItemMassGrams item mass: must be a positive finite number in grams (max 1000g)."
    );
  }

  // Material-factor combination validation: reject mismatched material combinations
  if (input.assumedMaterial !== undefined) {
    if (input.itemType === "reusable_water_bottle" && input.assumedMaterial !== "PET") {
      throw new Error(
        `Invalid material-factor combination: itemType 'reusable_water_bottle' requires material 'PET' (received '${input.assumedMaterial}'). Mismatched material combinations are not permitted.`
      );
    }
    if (input.itemType === "reusable_shopping_bag" && input.assumedMaterial !== "HDPE") {
      throw new Error(
        `Invalid material-factor combination: itemType 'reusable_shopping_bag' requires material 'HDPE' (received '${input.assumedMaterial}'). Mismatched material combinations are not permitted.`
      );
    }
    if (
      (input.itemType === "composting_organic" || input.itemType === "general_waste_reduction") &&
      input.assumedMaterial
    ) {
      throw new Error(
        `Invalid material-factor combination: qualitative itemType '${input.itemType}' does not accept plastic resin material '${input.assumedMaterial}'.`
      );
    }
  }

  // 2. Handle items with verified LCA factors
  if (input.itemType === "reusable_water_bottle") {
    const factor = EMISSION_FACTOR_REGISTRY.WASTE_PET_BOTTLE_AVOIDED;
    const isCustomMass = input.customItemMassGrams !== undefined;
    const assumedMassGrams = input.customItemMassGrams ?? factor.itemMassGrams ?? 18.5;
    const assumedMassKg = assumedMassGrams / 1000;
    const resinFactorPerKg = 2.392; // EPA WARM v15 PET current mix
    const factorPerItem = isCustomMass
      ? roundPrecision(assumedMassKg * resinFactorPerKg, 3)
      : factor.value;
    const avoidedKg = isCustomMass
      ? roundPrecision(input.countAvoided * assumedMassKg * resinFactorPerKg, 3)
      : roundPrecision(input.countAvoided * factor.value, 3);

    const descLabel = isCustomMass
      ? `configured mass of ${assumedMassGrams}g PET`
      : "illustrative 18.5g bottle benchmark";

    return {
      category: "waste_reduction",
      baselineEmissionsKg: roundPrecision(avoidedKg, 3),
      alternativeEmissionsKg: 0,
      avoidedEmissionsKg: roundPrecision(avoidedKg, 3),
      displayAvoided: formatEmissionsDisplay(avoidedKg, "CO2e"),
      pollutantType: "CO2e",
      isQualitativeOnly: false,
      steps: [
        {
          description: `Avoided single-use 500ml PET beverage containers (${descLabel}; avoided raw-material acquisition and manufacturing emissions; conversion emissions not separately quantified; excludes blow-molding)`,
          formula: isCustomMass
            ? `Items avoided × configured ${assumedMassGrams}g mass (${assumedMassKg} kg) × EPA WARM v15 resin source reduction factor (${resinFactorPerKg} kg CO2e/kg PET avoided raw-material & manufacturing) = ${factorPerItem} kg CO2e/bottle`
            : `Items avoided × Illustrative mass (${assumedMassKg} kg) × EPA WARM v15 resin source reduction factor (${resinFactorPerKg} kg CO2e/kg PET avoided raw-material & manufacturing) = ${factorPerItem} kg CO2e/bottle`,
          inputValues: {
            countAvoided: input.countAvoided,
            assumedMassGrams,
            factorPerItem,
            resinFactorPerKg,
          },
          resultValue: roundPrecision(avoidedKg, 3),
          resultUnit: "kg CO2e",
        },
      ],
      factorsUsed: [factor],
      assumptions: [
        ...factor.assumptions,
        `Configured Item Mass: ${assumedMassGrams}g (${isCustomMass ? "User configured" : "Illustrative project benchmark assumption, not established by US EPA or BMC"}).`,
        "Material: PET (Polyethylene Terephthalate).",
      ],
      limitationsDisclaimer: METHODOLOGY_DISCLAIMER,
    };
  }

  if (input.itemType === "reusable_shopping_bag") {
    const assumedMaterial = input.assumedMaterial ?? "HDPE";
    const factor = EMISSION_FACTOR_REGISTRY.WASTE_PLASTIC_BAG_AVOIDED;
    const isCustomMass = input.customItemMassGrams !== undefined;
    const assumedMassGrams = input.customItemMassGrams ?? factor.itemMassGrams ?? 5.5;
    const assumedMassKg = assumedMassGrams / 1000;
    const resinFactorPerKg = 1.565; // EPA WARM v15 HDPE current mix
    const factorPerItem = isCustomMass
      ? roundPrecision(assumedMassKg * resinFactorPerKg, 3)
      : factor.value;
    const avoidedKg = isCustomMass
      ? roundPrecision(input.countAvoided * assumedMassKg * resinFactorPerKg, 3)
      : roundPrecision(input.countAvoided * factor.value, 3);

    const descLabel = isCustomMass
      ? `configured mass of ${assumedMassGrams}g ${assumedMaterial}`
      : "illustrative 5.5g bag benchmark";

    return {
      category: "waste_reduction",
      baselineEmissionsKg: roundPrecision(avoidedKg, 3),
      alternativeEmissionsKg: 0,
      avoidedEmissionsKg: roundPrecision(avoidedKg, 3),
      displayAvoided: formatEmissionsDisplay(avoidedKg, "CO2e"),
      pollutantType: "CO2e",
      isQualitativeOnly: false,
      steps: [
        {
          description: `Avoided single-use HDPE plastic carry bags (${descLabel}; avoided raw-material acquisition and manufacturing emissions; conversion emissions not separately quantified; excludes film extrusion)`,
          formula: isCustomMass
            ? `Bags avoided × configured ${assumedMassGrams}g mass (${assumedMassKg} kg) × EPA WARM v15 resin source reduction factor (${resinFactorPerKg} kg CO2e/kg HDPE avoided raw-material & manufacturing) = ${factorPerItem} kg CO2e/bag`
            : `Bags avoided × Illustrative mass (${assumedMassKg} kg) × EPA WARM v15 resin source reduction factor (${resinFactorPerKg} kg CO2e/kg HDPE avoided raw-material & manufacturing) = ${factorPerItem} kg CO2e/bag`,
          inputValues: {
            countAvoided: input.countAvoided,
            assumedMassGrams,
            assumedMaterial,
            factorPerItem,
            resinFactorPerKg,
          },
          resultValue: roundPrecision(avoidedKg, 3),
          resultUnit: "kg CO2e",
        },
      ],
      factorsUsed: [factor],
      assumptions: [
        ...factor.assumptions,
        `Configured Item Mass: ${assumedMassGrams}g (${isCustomMass ? "User configured" : "Illustrative project benchmark assumption without external verification; Danish EPA evaluates LDPE, not HDPE"}).`,
        `Assumed Product Material: ${assumedMaterial} (High-Density Polyethylene; WARM factor preserved strictly for HDPE).`,
      ],
      limitationsDisclaimer: METHODOLOGY_DISCLAIMER,
    };
  }

  // 3. Qualitative-only waste actions (composting, mixed recycling)
  return {
    category: "waste_reduction",
    baselineEmissionsKg: 0,
    alternativeEmissionsKg: 0,
    avoidedEmissionsKg: 0,
    displayAvoided: "Qualitative Benefit",
    pollutantType: "CO2e",
    isQualitativeOnly: true,
    steps: [
      {
        description: "Qualitative waste reduction action (no fabricated factor)",
        formula: "Material diversion without unverified methane factor assignment",
        inputValues: { itemType: input.itemType, count: input.countAvoided },
        resultValue: 0,
        resultUnit: "qualitative",
      },
    ],
    factorsUsed: [],
    assumptions: [
      "No universal residential methane capture factor is applicable to decentralized urban composting without physical biogas monitoring.",
      "Waste diversion prevents landfill burden and open dumping without making unsupported numerical claims.",
    ],
    limitationsDisclaimer:
      "Where robust, peer-reviewed life-cycle emission factors are unavailable, BreatheWiseAI presents qualitative ecological recommendations rather than fabricating numerical carbon savings.",
  };
}

// ============================================================================
// 4. Total Aggregate Action Impact Engine
// ============================================================================

export function calculateTotalActionImpact(params: {
  selectedActionIds: string[];
  customTransportation?: TransportationCalculationInput;
  customElectricity?: ElectricityCalculationInput;
  customWaste?: WasteCalculationInput;
  trackedActions?: TrackedActionRecord[];
}): TotalImpactCalculationResult {
  const individualResults: DeterministicCalculationResult[] = [];
  const sourcesMap = new Map<string, EmissionFactorSource>();

  let transportKg = 0;
  let electricityKg = 0;
  let wasteKg = 0;
  let calculatedCount = 0;
  let qualitativeCount = 0;

  // A. Process custom transportation input if provided
  if (params.customTransportation) {
    try {
      const transRes = calculateTransportationImpact(params.customTransportation);
      individualResults.push(transRes);
      transportKg += transRes.avoidedEmissionsKg;
      calculatedCount++;
      transRes.factorsUsed.forEach((f) => sourcesMap.set(f.source.id, f.source));
    } catch {
      // Input was invalid or unconfigured, skip silently
    }
  }

  // B. Process custom electricity input if provided
  if (params.customElectricity) {
    try {
      const elecRes = calculateElectricityImpact(params.customElectricity);
      individualResults.push(elecRes);
      electricityKg += elecRes.avoidedEmissionsKg;
      calculatedCount++;
      elecRes.factorsUsed.forEach((f) => sourcesMap.set(f.source.id, f.source));
    } catch {
      // Input was invalid or unconfigured, skip silently
    }
  }

  // C. Process custom waste input if provided
  if (params.customWaste) {
    try {
      const wasteRes = calculateWasteImpact(params.customWaste);
      individualResults.push(wasteRes);
      if (wasteRes.isQualitativeOnly) {
        qualitativeCount++;
      } else {
        wasteKg += wasteRes.avoidedEmissionsKg;
        calculatedCount++;
        wasteRes.factorsUsed.forEach((f) => sourcesMap.set(f.source.id, f.source));
      }
    } catch {
      // Input was invalid or unconfigured, skip silently
    }
  }

  // D. Process tracked actions from user ledger
  if (params.trackedActions && Array.isArray(params.trackedActions)) {
    for (const action of params.trackedActions) {
      if (!action.completed) continue;

      if (action.actionId.includes("metro") || action.actionId.includes("transit")) {
        const dist = isSafeNonNegativeNumber(action.customDistanceKm)
          ? action.customDistanceKm
          : 15; // default 15km one-way commute
        const res = calculateTransportationImpact({
          distanceKm: dist,
          tripsPerWeek: 1,
          weeks: 1,
          baselineMode: "petrol_car",
          alternativeMode: "metro_transit",
        });
        transportKg += res.avoidedEmissionsKg;
        calculatedCount++;
        res.factorsUsed.forEach((f) => sourcesMap.set(f.source.id, f.source));
      } else if (action.actionId.includes("led") || action.actionId.includes("ac_")) {
        const kwh = isSafeNonNegativeNumber(action.customKwhSaved)
          ? action.customKwhSaved
          : 1.5; // ~1.5 kWh saved
        const res = calculateElectricityImpact({
          electricitySavedKwh: kwh,
          periodDays: 1,
        });
        electricityKg += res.avoidedEmissionsKg;
        calculatedCount++;
        res.factorsUsed.forEach((f) => sourcesMap.set(f.source.id, f.source));
      } else if (action.actionId.includes("bottle")) {
        const res = calculateWasteImpact({
          itemType: "reusable_water_bottle",
          countAvoided: 1,
        });
        wasteKg += res.avoidedEmissionsKg;
        calculatedCount++;
        res.factorsUsed.forEach((f) => sourcesMap.set(f.source.id, f.source));
      } else {
        qualitativeCount++;
      }
    }
  }

  const totalAvoidedKg = transportKg + electricityKg + wasteKg;

  const operationalTransportationKgCO2 = roundPrecision(transportKg, 2);
  const operationalElectricityKgCO2 = roundPrecision(electricityKg, 2);
  const lifecycleWasteKgCO2e = roundPrecision(wasteKg, 2);
  const indicativeMixedBoundaryAggregateKg = roundPrecision(totalAvoidedKg, 2);
  const boundarySeparationNotice = BOUNDARY_SEPARATION_DISCLAIMER;

  // Ensure default CEA grid and ARAI sources are always documented in provenance trail
  if (!sourcesMap.has("CEA_2026")) sourcesMap.set("CEA_2026", FACTOR_SOURCES.CEA_2026);
  if (!sourcesMap.has("CEA_2024")) sourcesMap.set("CEA_2024", FACTOR_SOURCES.CEA_2024);
  if (!sourcesMap.has("ARAI_TERI_2022"))
    sourcesMap.set("ARAI_TERI_2022", FACTOR_SOURCES.ARAI_TERI_2022);

  return {
    operationalTransportationKgCO2,
    operationalElectricityKgCO2,
    lifecycleWasteKgCO2e,
    indicativeMixedBoundaryAggregateKg,
    boundarySeparationNotice,
    totalAvoidedKgCO2e: indicativeMixedBoundaryAggregateKg,
    transportationKgCO2e: operationalTransportationKgCO2,
    electricityKgCO2e: operationalElectricityKgCO2,
    wasteKgCO2e: lifecycleWasteKgCO2e,
    actionsCalculatedCount: calculatedCount,
    qualitativeActionsCount: qualitativeCount,
    individualResults,
    provenanceTrail: Array.from(sourcesMap.values()),
    methodologyNotes: [
      "Calculations adhere to CEA baseline database User Guide Version 22.0 (FY 2025–26) and ARAI BS-VI vehicle emission baselines.",
      "Electricity reductions are evaluated using the official CEA national Generation-Weighted Average Grid Emission Rate including RES (0.675 tCO2/MWh = 0.675 kg CO2/kWh for FY 2025–26) based on net generation into the grid. Evaluated at generation busbars and is not adjusted for transmission and distribution (T&D) losses (which would otherwise increase the delivered emission intensity per delivered consumer socket kWh). Distinct from CDM baseline margins in CEA v22.0: Simple Operating Margin 0.963 tCO2/MWh, Build Margin 0.446 tCO2/MWh, and Combined Margin 0.705 tCO2/MWh.",
      "Transportation comparisons evaluate direct operational emissions (Scope 1 tailpipe or Scope 2 traction electricity) in kg CO2 per passenger-km.",
      "Remote work calculations evaluate avoided vehicular commuter travel emissions only (not universally zero emissions; excludes incremental residential electricity/heating/cooling).",
      "Packaging waste reduction evaluates material source reduction in kg CO2e based on US EPA WARM v15 plastics chapter factors (PET: -2.17 MTCO2E/ton; HDPE: -1.42 MTCO2E/ton current mix). These factors represent avoided raw-material acquisition and manufacturing emissions only; they do NOT include avoided landfill or combustion emissions, and must not be described as complete cradle-to-grave packaging savings. Product-specific conversion processes (such as bottle stretch blow-molding or film extrusion) are not separately quantified by these resin factors. Furthermore, WARM is a US-centric model and must not be presented as India-specific.",
      "Item mass figures (18.5g per 500ml PET bottle, 5.5g per HDPE carry bag) are illustrative project assumptions rather than certified industry averages or externally verified measurements. The calculation engine supports independently configurable item masses and materials.",
      "Reusable product break-even claims are qualitative: durable reusable containers and bags carry embodied manufacturing footprints and recurring washing demands requiring persistent long-term use rather than fixed numerical thresholds.",
      "MANDATORY ACCOUNTING BOUNDARY SEPARATION: Direct operational CO2 emissions (transportation, electricity) and life-cycle CO2e emissions (waste) are computed under different accounting boundaries and displayed separately. Indicative mixed-boundary aggregates are for educational context only.",
      "Theoretical greenhouse gas emissions avoided are distinct from real-time local particulate pollution (PM2.5/PM10).",
    ],
  };
}

// ============================================================================
// Backwards Compatibility Functions (Preserved from Level 0)
// ============================================================================

export const EMISSION_FACTORS_G_PER_KM = {
  gasoline_car: 192,
  metro_transit: 28,
  bus_transit: 68,
  bicycle_walk: 0,
} as const;

/**
 * Calculates avoided CO2 emissions in grams when opting for sustainable transit alternatives over a solo car trip.
 * (Preserved for compatibility with Level 0-4 tests and components).
 */
export function calculateAvoidedEmissions(
  distanceKm: number,
  mode: "metro" | "bus" | "active"
): number {
  if (distanceKm <= 0 || !Number.isFinite(distanceKm)) return 0;

  const baselineCarEmissions =
    distanceKm * EMISSION_FACTORS_G_PER_KM.gasoline_car;
  let alternativeEmissions = 0;

  switch (mode) {
    case "metro":
      alternativeEmissions =
        distanceKm * EMISSION_FACTORS_G_PER_KM.metro_transit;
      break;
    case "bus":
      alternativeEmissions = distanceKm * EMISSION_FACTORS_G_PER_KM.bus_transit;
      break;
    case "active":
      alternativeEmissions = 0;
      break;
  }

  const saved = Math.max(0, baselineCarEmissions - alternativeEmissions);
  return Math.round(saved);
}

/**
 * Calculates estimated daily score (0-100) based on outdoor exposure mitigation and low-emission choices.
 * (Preserved for compatibility with Level 0-4 tests and components).
 */
export function calculateRoutineScore(params: {
  outdoorExposureHours: number;
  currentAQI: number;
  sustainableCommute: boolean;
  indoorPurifierUsed: boolean;
}): number {
  let score = 100;

  if (params.currentAQI > 200) {
    score -= Math.min(50, params.outdoorExposureHours * 15);
  } else if (params.currentAQI > 100) {
    score -= Math.min(30, params.outdoorExposureHours * 8);
  }

  if (params.sustainableCommute) {
    score = Math.min(100, score + 15);
  }
  if (params.indoorPurifierUsed && params.currentAQI > 100) {
    score = Math.min(100, score + 10);
  }

  return Math.max(10, Math.min(100, Math.round(score)));
}
