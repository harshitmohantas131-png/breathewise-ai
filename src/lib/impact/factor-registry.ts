/**
 * BreatheWiseAI — Emission Factor Registry & Provenance (Level 5.1 Harmonized Audit)
 *
 * Sourced, verified emission factors with transparent institutional provenance.
 * Priority given to official Indian government agencies (CEA, ARAI, BEE, TERI)
 * and internationally validated life-cycle assessment models (US EPA WARM, UNEP).
 *
 * CRITICAL SCIENTIFIC INTEGRITY & ACCOUNTING RULES:
 * 1. Gas Basis Rigor: Distinguish CO2 from CO2e. Never label a CO2-only factor as CO2e.
 * 2. Functional Unit Consistency: Clearly identify vehicle-km (v-km) vs. passenger-km (p-km).
 * 3. Scope Separation: Distinguish operational tailpipe (Scope 1), operational grid (Scope 2),
 *    and full cradle-to-grave lifecycle (LCA) boundaries. Never subtract incompatible scopes.
 * 4. Authentic CEA Classification: Correctly label CEA factors as Weighted Average Grid Emission
 *    Factor including RES (suitable for location-based Scope 2 socket accounting), distinct from
 *    Simple Operating Margin (OM).
 * 5. Documented Conversions: Document all mass conversions (EPA WARM short-ton to kg per item).
 * 6. Zero Fabricated Numbers: Where credible factors are unavailable, mark qualitative-only.
 */

import {
  EmissionFactorEntry,
  EmissionFactorSource,
} from "@/types/sustainable-impact";

// ============================================================================
// Institutional Source Registry
// ============================================================================

export const FACTOR_SOURCES: Record<string, EmissionFactorSource> = {
  CEA_2024: {
    id: "CEA_2024",
    title: "CO2 Baseline Database for the Indian Power Sector, User Guide Version 20.0",
    publisher: "Clean Energy and Energy Transition Division, Central Electricity Authority (CEA), Ministry of Power, Government of India",
    publicationYear: 2024,
    url: "https://cea.nic.in/cdm-co2-baseline-view/",
    notes:
      "All-India weighted-average grid emission rate including Renewable Energy Sources (RES) for FY 2022–23: 0.716 tCO2/MWh (0.716 kg CO2/kWh). Excludes T&D losses. Reports direct combustion CO2 (not CO2e). Suitable for location-based Scope 2 consumer electricity accounting.",
  },
  CEA_2026: {
    id: "CEA_2026",
    title: "CO2 Baseline Database for the Indian Power Sector, User Guide Version 22.0",
    publisher: "Clean Energy and Energy Transition Division, Central Electricity Authority (CEA), Ministry of Power, Government of India",
    publicationYear: 2026,
    url: "https://cea.nic.in/cdm-co2-baseline-view/",
    notes:
      "All-India weighted-average grid emission rate including RES for FY 2024–25 (0.710 tCO2/MWh) and FY 2025–26 (0.675 tCO2/MWh). Simple Operating Margin (OM) for FY 2024–25 is 0.912 tCO2/MWh.",
  },
  ARAI_TERI_2022: {
    id: "ARAI_TERI_2022",
    title: "Emission Factor Development for Indian Vehicles — Modified Indian Driving Cycle (MIDC)",
    publisher: "Automotive Research Association of India (ARAI) & The Energy and Resources Institute (TERI)",
    publicationYear: 2022,
    url: "https://www.araiindia.com",
    notes:
      "Direct tailpipe operational CO2 emission factors for BS-VI compliant passenger vehicles under standard Indian Driving Cycles (MIDC). Functional unit: vehicle-km (v-km). Scope: Direct Operational (Tank-to-Wheel Scope 1). Gas: CO2.",
  },
  DMRC_TERI_2023: {
    id: "DMRC_TERI_2023",
    title: "CarbonLite Metro Travel — Life Cycle Energy and Traction Carbon Intensity of Delhi Metro",
    publisher: "Delhi Metro Rail Corporation (DMRC) & TERI",
    publicationYear: 2023,
    url: "https://www.delhimetrorail.com",
    notes:
      "Specific operational traction electricity consumption of ~0.0265 to 0.038 kWh/passenger-km. With CEA national grid factor (0.716 kg CO2/kWh), yields operational generation footprint of 0.019 to 0.027 kg CO2/p-km. Functional unit: passenger-km (p-km). Scope: Operational Grid Electricity (Scope 2). Gas: CO2.",
  },
  DTC_TERI_2022: {
    id: "DTC_TERI_2022",
    title: "Greenhouse Gas Emission Factors for Urban Public Transport in Indian Cities",
    publisher: "The Energy and Resources Institute (TERI) & Delhi Transport Corporation (DTC)",
    publicationYear: 2022,
    url: "https://www.teriin.org",
    notes:
      "Direct tailpipe emissions of municipal transit buses (fleet average of CNG and electric transit buses). CNG bus tailpipe operational emissions: ~1.58 kg CO2/v-km. At average urban passenger load of 35 passengers per bus: 0.0451 kg CO2/passenger-km. Functional unit: passenger-km (p-km). Scope: Direct Operational (Scope 1). Gas: CO2.",
  },
  BEE_2023: {
    id: "BEE_2023",
    title: "Standards & Labeling Programme — Room Air Conditioners and Appliances",
    publisher: "Bureau of Energy Efficiency (BEE), Ministry of Power, Government of India",
    publicationYear: 2023,
    url: "https://beeindia.gov.in",
    notes:
      "Engineering estimate and practical guideline: ~6% compressor electricity savings per 1°C increase between 20°C and 26°C. Actual savings vary by ambient temperature, room volume, building envelope insulation, and inverter modulation.",
  },
  UJALA_BEE_2023: {
    id: "UJALA_BEE_2023",
    title: "UJALA (Unnat Jyoti by Affordable LEDs for All) National Energy Savings Assessment",
    publisher: "Energy Efficiency Services Limited (EESL) & Bureau of Energy Efficiency (BEE)",
    publicationYear: 2023,
    url: "https://ujala.gov.in",
    notes:
      "Transparent engineering power reduction: replacing a 60W incandescent lamp with a 9W BEE 5-star LED saves 51W (0.051 kWh) per operating hour.",
  },
  EPA_WARM_2023: {
    id: "EPA_WARM_2023",
    title: "Waste Reduction Model (WARM) Version 15 — Life Cycle Packaging and Material Factors",
    publisher: "United States Environmental Protection Agency (US EPA)",
    publicationYear: 2023,
    url: "https://www.epa.gov/warm",
    notes:
      "Cradle-to-grave life-cycle greenhouse gas emission factors for material source reduction. PET factor: -2.17 MTCO2E/short ton (2.392 kg CO2e/kg PET). HDPE factor: -1.68 MTCO2E/short ton (1.852 kg CO2e/kg HDPE). Includes CO2, CH4, and N2O (gas basis: CO2e). Scope: Lifecycle LCA.",
  },
  UNEP_LCA_2022: {
    id: "UNEP_LCA_2022",
    title: "Single-Use Plastic Bags and Alternatives: Recommendations from Life Cycle Assessments",
    publisher: "United Nations Environment Programme (UNEP) & Life Cycle Initiative",
    publicationYear: 2022,
    url: "https://www.unep.org",
    notes:
      "Comparative meta-analysis of life-cycle greenhouse gas emissions of thin single-use plastic carrier bags versus durable reusable cotton/jute alternatives. Highlights break-even reuse thresholds (>50 to 100 uses).",
  },
};

// ============================================================================
// Standardized Emission Factors Registry
// ============================================================================

export const EMISSION_FACTOR_REGISTRY: Record<string, EmissionFactorEntry> = {
  // --- Grid Electricity ---
  GRID_INDIA_CEA: {
    id: "GRID_INDIA_CEA",
    name: "Indian National Grid Weighted Average Factor (CEA v20.0, FY 2022-23)",
    category: "household_energy",
    value: 0.716, // kg CO2/kWh
    unit: "kg CO2/kWh",
    pollutantType: "CO2",
    source: FACTOR_SOURCES.CEA_2024,
    isIllustrative: false,
    accountingScope: "operational_indirect_grid",
    functionalUnit: "kwh_consumed",
    financialYear: "FY 2022-23",
    version: "User Guide Version 20.0",
    methodologyClassification: "Weighted Average Grid Emission Rate (including RES)",
    assumptions: [
      "Official CEA Version 20.0 national weighted-average grid emission factor including renewable energy sources (0.716 tCO2/MWh = 0.716 kg CO2/kWh).",
      "Accounting Classification: Weighted Average Factor including RES for FY 2022–23 (this is NOT the Operating Margin, which excludes low-cost must-run resources).",
      "Gas Basis: Strictly CO2 from power station fuel combustion. Does not include CH4, N2O, or upstream coal mining/refining emissions.",
      "Scope 2 Applicability: Standard location-based average emission factor suitable for consumer household electricity conservation accounting.",
      "Point-of-use consumption; does not compound transmission and distribution (T&D) losses.",
    ],
  },

  GRID_INDIA_CEA_V22_FY25: {
    id: "GRID_INDIA_CEA_V22_FY25",
    name: "Indian National Grid Weighted Average Factor (CEA v22.0, FY 2024-25)",
    category: "household_energy",
    value: 0.710, // kg CO2/kWh
    unit: "kg CO2/kWh",
    pollutantType: "CO2",
    source: FACTOR_SOURCES.CEA_2026,
    isIllustrative: false,
    accountingScope: "operational_indirect_grid",
    functionalUnit: "kwh_consumed",
    financialYear: "FY 2024-25",
    version: "User Guide Version 22.0",
    methodologyClassification: "Weighted Average Grid Emission Rate (including RES)",
    assumptions: [
      "Official CEA Version 22.0 national weighted-average grid emission factor including RES for FY 2024–25 (0.710 tCO2/MWh = 0.710 kg CO2/kWh).",
      "For comparison, the CEA Simple Operating Margin (OM) for FY 2024–25 is 0.912 tCO2/MWh.",
      "Gas Basis: Strictly CO2 from generation combustion.",
    ],
  },

  // --- Passenger Transportation (Baselines) ---
  TRANSPORT_PETROL_CAR_SOLO: {
    id: "TRANSPORT_PETROL_CAR_SOLO",
    name: "Private Petrol Car (Solo Occupant, BS-VI Compact)",
    category: "transportation",
    value: 0.142, // kg CO2/v-km (equals 0.142 kg CO2/p-km at occupancy=1)
    unit: "kg CO2/km",
    pollutantType: "CO2",
    source: FACTOR_SOURCES.ARAI_TERI_2022,
    isIllustrative: false,
    accountingScope: "operational_direct",
    functionalUnit: "vehicle_km",
    occupancyDefault: 1,
    methodologyClassification: "ARAI Modified Indian Driving Cycle (MIDC) Tailpipe",
    assumptions: [
      "Compact BS-VI petrol car (1.2L engine, Indian Driving Cycle).",
      "Average fuel economy: ~16.2 km/L with standard petrol carbon density (2.31 kg CO2/L).",
      "Scope: Direct operational tailpipe emissions (Tank-to-Wheel Scope 1). Upstream fuel refining (Well-to-Tank) excluded.",
      "Solo driver occupancy (1 passenger), so 1 vehicle-km = 1 passenger-km.",
      "Gas basis: strictly CO2.",
    ],
  },
  TRANSPORT_DIESEL_CAR_SOLO: {
    id: "TRANSPORT_DIESEL_CAR_SOLO",
    name: "Private Diesel Car (Solo Occupant, BS-VI Compact)",
    category: "transportation",
    value: 0.138, // kg CO2/v-km
    unit: "kg CO2/km",
    pollutantType: "CO2",
    source: FACTOR_SOURCES.ARAI_TERI_2022,
    isIllustrative: false,
    accountingScope: "operational_direct",
    functionalUnit: "vehicle_km",
    occupancyDefault: 1,
    methodologyClassification: "ARAI Modified Indian Driving Cycle (MIDC) Tailpipe",
    assumptions: [
      "Compact BS-VI diesel car (1.5L engine).",
      "Average fuel economy: ~19.4 km/L with diesel carbon density (2.68 kg CO2/L).",
      "Scope: Direct operational tailpipe emissions (Scope 1).",
      "Solo driver occupancy (1 passenger), so 1 vehicle-km = 1 passenger-km.",
      "Gas basis: strictly CO2.",
    ],
  },
  TRANSPORT_CAB_SOLO: {
    id: "TRANSPORT_CAB_SOLO",
    name: "Ride-Hail / Taxi (Solo Passenger)",
    category: "transportation",
    value: 0.155, // kg CO2/v-km
    unit: "kg CO2/km",
    pollutantType: "CO2",
    source: FACTOR_SOURCES.ARAI_TERI_2022,
    isIllustrative: false,
    accountingScope: "operational_direct",
    functionalUnit: "vehicle_km",
    occupancyDefault: 1,
    methodologyClassification: "ARAI MIDC Tailpipe with Urban Deadheading Factor",
    assumptions: [
      "Urban petrol/CNG sedan cab.",
      "Includes ~10% empty deadhead cruising mileage between passenger rides (0.141 * 1.10 = 0.155 kg CO2/v-km).",
      "Scope: Direct operational tailpipe emissions (Scope 1).",
      "Solo passenger occupancy (1 passenger).",
      "Gas basis: strictly CO2.",
    ],
  },

  // --- Passenger Transportation (Alternatives) ---
  TRANSPORT_METRO: {
    id: "TRANSPORT_METRO",
    name: "Electric Metro Rail (DMRC)",
    category: "transportation",
    value: 0.019, // kg CO2/passenger-km (operational grid electricity)
    unit: "kg CO2/km",
    pollutantType: "CO2",
    source: FACTOR_SOURCES.DMRC_TERI_2023,
    isIllustrative: false,
    accountingScope: "operational_indirect_grid",
    functionalUnit: "passenger_km",
    methodologyClassification: "Traction Electricity × CEA National Grid Factor",
    assumptions: [
      "Electrified rapid transit with regenerative braking (DMRC CarbonLite initiative).",
      "Specific net traction electricity consumption of ~0.0265 kWh/passenger-km.",
      "Evaluated using CEA national grid average factor (0.716 kg CO2/kWh): 0.0265 * 0.716 ≈ 0.019 kg CO2/p-km.",
      "Functional unit: passenger-km (p-km), inherently accounting for urban multi-car trainset passenger occupancy.",
      "Scope: Operational grid electricity (Scope 2 indirect). Excludes track/rolling-stock construction embodied lifecycle emissions.",
      "Gas basis: strictly CO2 (matching CEA electricity factor basis).",
    ],
  },
  TRANSPORT_CITY_BUS: {
    id: "TRANSPORT_CITY_BUS",
    name: "City Transit Bus (CNG Fleet Average)",
    category: "transportation",
    value: 0.045, // kg CO2/passenger-km
    unit: "kg CO2/km",
    pollutantType: "CO2",
    source: FACTOR_SOURCES.DTC_TERI_2022,
    isIllustrative: false,
    accountingScope: "operational_direct",
    functionalUnit: "passenger_km",
    methodologyClassification: "TERI Municipal Fleet MIDC per Passenger-Km",
    assumptions: [
      "Municipal CNG transit bus (DTC fleet baseline).",
      "Vehicle tailpipe operational emissions: ~1.58 kg CO2/v-km.",
      "Allocated per passenger-km based on an average urban occupancy of 35 passengers per bus: 1.58 / 35 ≈ 0.0451 kg CO2/p-km.",
      "Scope: Direct operational tailpipe emissions (Scope 1).",
      "Functional unit: passenger-km (p-km).",
      "Gas basis: strictly CO2.",
    ],
  },
  TRANSPORT_ELECTRIC_2W: {
    id: "TRANSPORT_ELECTRIC_2W",
    name: "Electric Two-Wheeler (EV Scooter)",
    category: "transportation",
    value: 0.025, // kg CO2/km (operational grid electricity)
    unit: "kg CO2/km",
    pollutantType: "CO2",
    source: FACTOR_SOURCES.ARAI_TERI_2022,
    isIllustrative: false,
    accountingScope: "operational_indirect_grid",
    functionalUnit: "vehicle_km",
    occupancyDefault: 1,
    methodologyClassification: "ARAI EV Drive Cycle Electricity × CEA Grid Factor",
    assumptions: [
      "Average traction efficiency: ~0.035 kWh/v-km electricity consumption under urban drive cycles.",
      "Charged from standard Indian grid (CEA baseline: 0.716 kg CO2/kWh): 0.035 * 0.716 = 0.02506 kg CO2/km.",
      "Scope: Operational grid charging electricity (Scope 2). Tailpipe emissions are 0.000 kg CO2/km.",
      "Solo rider occupancy (1 passenger), so 1 v-km = 1 p-km.",
      "Gas basis: strictly CO2 (derived from CEA grid factor).",
    ],
  },
  TRANSPORT_ELECTRIC_CAR: {
    id: "TRANSPORT_ELECTRIC_CAR",
    name: "Electric Passenger Car (EV Compact)",
    category: "transportation",
    value: 0.093, // kg CO2/km (operational grid electricity)
    unit: "kg CO2/km",
    pollutantType: "CO2",
    source: FACTOR_SOURCES.ARAI_TERI_2022,
    isIllustrative: false,
    accountingScope: "operational_indirect_grid",
    functionalUnit: "vehicle_km",
    occupancyDefault: 1,
    methodologyClassification: "Urban EV Traction Electricity × CEA Grid Factor",
    assumptions: [
      "Compact electric passenger car (e.g. Tata Tiago/Nexon EV urban cycle).",
      "Average consumption: ~0.130 kWh/v-km.",
      "Charged from standard Indian grid (0.716 kg CO2/kWh): 0.130 * 0.716 = 0.09308 kg CO2/km.",
      "Scope: Operational grid electricity (Scope 2). Direct tailpipe emissions are zero.",
      "Solo driver occupancy (1 passenger).",
      "Gas basis: strictly CO2.",
    ],
  },
  TRANSPORT_CARPOOL_2P: {
    id: "TRANSPORT_CARPOOL_2P",
    name: "Carpool (2 Passenger Shared Ride)",
    category: "transportation",
    value: 0.071, // kg CO2/passenger-km
    unit: "kg CO2/km",
    pollutantType: "CO2",
    source: FACTOR_SOURCES.ARAI_TERI_2022,
    isIllustrative: false,
    accountingScope: "operational_direct",
    functionalUnit: "passenger_km",
    occupancyDefault: 2,
    methodologyClassification: "Vehicle Operational Baseline Divided by Occupancy",
    assumptions: [
      "Standard petrol car trip shared between 2 commuters.",
      "Per-commuter emission is 50% of the baseline vehicle emission: 0.142 kg CO2/v-km / 2 passengers = 0.071 kg CO2/p-km.",
      "Scope: Direct operational tailpipe emissions (Scope 1).",
      "Functional unit: passenger-km (p-km).",
      "Gas basis: strictly CO2.",
    ],
  },
  TRANSPORT_ACTIVE: {
    id: "TRANSPORT_ACTIVE",
    name: "Active Mobility (Walking / Bicycling)",
    category: "transportation",
    value: 0.0,
    unit: "kg CO2/km",
    pollutantType: "CO2",
    source: FACTOR_SOURCES.ARAI_TERI_2022,
    isIllustrative: false,
    accountingScope: "operational_direct",
    functionalUnit: "passenger_km",
    occupancyDefault: 1,
    methodologyClassification: "Direct Operational Zero Combustion",
    assumptions: [
      "Zero direct tailpipe and combustion emissions (Scope 1 operational = 0.000 kg CO2/km).",
      "CRITICAL SCIENTIFIC QUALIFICATION: Active mobility is NOT zero lifecycle emissions. Bicycles embody manufacturing materials (steel, aluminum, rubber), maintenance, and dietary caloric replenishment (~5–15 g CO2e/km). Only direct operational emissions are zero.",
      "Recommended during low-to-moderate pollution windows only to avoid elevated particulate inhalation.",
      "Functional unit: passenger-km.",
      "Gas basis: CO2.",
    ],
  },
  TRANSPORT_REMOTE_WORK: {
    id: "TRANSPORT_REMOTE_WORK",
    name: "Remote Work / Telecommuting (Zero Commute)",
    category: "transportation",
    value: 0.0,
    unit: "kg CO2/km",
    pollutantType: "CO2",
    source: FACTOR_SOURCES.ARAI_TERI_2022,
    isIllustrative: false,
    accountingScope: "operational_direct",
    functionalUnit: "passenger_km",
    occupancyDefault: 1,
    methodologyClassification: "Complete Commute Travel Avoidance",
    assumptions: [
      "100% elimination of daily commute vehicular travel (direct operational emissions avoided).",
      "Marginal residential home electricity increases are calculated separately under household energy.",
      "Functional unit: passenger-km.",
      "Gas basis: CO2.",
    ],
  },

  // --- Waste Reduction ---
  WASTE_PET_BOTTLE_AVOIDED: {
    id: "WASTE_PET_BOTTLE_AVOIDED",
    name: "Single-Use 500ml PET Bottle Avoided (Standard 18.5g)",
    category: "waste_reduction",
    value: 0.044, // kg CO2e per standard 18.5g bottle avoided
    unit: "kg CO2e/item",
    pollutantType: "CO2e",
    source: FACTOR_SOURCES.EPA_WARM_2023,
    isIllustrative: false,
    accountingScope: "lifecycle_cradle_to_grave",
    functionalUnit: "item_source_reduced",
    methodologyClassification: "EPA WARM v15 Source Reduction Factor × Bottle Mass",
    assumptions: [
      "Source Reduction Factor from US EPA WARM Version 15: -2.17 MTCO2E per short ton of PET (2,170 kg CO2e / 907.185 kg = 2.392 kg CO2e/kg PET).",
      "Documented item mass: standard single-use 500ml PET beverage bottle weighs 18.5 grams (0.0185 kg). (Ultra-lightweight water bottles weigh ~9.9g yielding ~0.024 kg CO2e).",
      "Mathematical conversion: 0.0185 kg PET * 2.392 kg CO2e/kg PET = 0.04425 kg CO2e/bottle (rounded to 0.044 kg CO2e).",
      "Scope: Full cradle-to-grave lifecycle (raw material extraction, polymer synthesis, preform injection, blow molding, transport, and landfilling/combustion avoidance).",
      "Gas basis: CO2e (includes CO2, CH4, and N2O life-cycle radiative forcing).",
      "CRITICAL REUSABLE PRODUCT QUALIFICATION: A durable stainless steel or reusable bottle has its own embodied manufacturing footprint (~1.5–3.0 kg CO2e). Genuine net carbon savings accrue only after the reusable bottle has been used >50 times.",
    ],
  },
  WASTE_PLASTIC_BAG_AVOIDED: {
    id: "WASTE_PLASTIC_BAG_AVOIDED",
    name: "Single-Use HDPE Plastic Carry Bag Avoided (Standard 5.5g)",
    category: "waste_reduction",
    value: 0.010, // kg CO2e per 5.5g bag avoided
    unit: "kg CO2e/item",
    pollutantType: "CO2e",
    source: FACTOR_SOURCES.EPA_WARM_2023,
    isIllustrative: false,
    accountingScope: "lifecycle_cradle_to_grave",
    functionalUnit: "item_source_reduced",
    methodologyClassification: "EPA WARM v15 Source Reduction Factor × Bag Mass",
    assumptions: [
      "Source Reduction Factor from US EPA WARM Version 15: -1.68 MTCO2E per short ton of HDPE film (1,680 kg CO2e / 907.185 kg = 1.852 kg CO2e/kg HDPE).",
      "Documented item mass: standard single-use 15-micron grocery carry bag weighs 5.5 grams (0.0055 kg). (Thick retail bags weigh ~8.5g yielding ~0.0158 kg CO2e).",
      "Mathematical conversion: 0.0055 kg HDPE * 1.852 kg CO2e/kg HDPE = 0.01018 kg CO2e/bag (rounded to 0.010 kg CO2e).",
      "Scope: Cradle-to-grave lifecycle (resin refining, film blowing, logistics, and disposal avoidance).",
      "Gas basis: CO2e.",
      "CRITICAL REUSABLE TOTE QUALIFICATION: A reusable cotton/jute tote bag requires significant agricultural and manufacturing energy (>100 reuses required to break even vs thin HDPE film).",
    ],
  },
};

/**
 * Retrieves an emission factor entry by ID with defensive validation.
 */
export function getEmissionFactor(factorId: string): EmissionFactorEntry | null {
  return EMISSION_FACTOR_REGISTRY[factorId] || null;
}

/**
 * Returns all active factors for a specific category.
 */
export function getFactorsByCategory(category: string): EmissionFactorEntry[] {
  return Object.values(EMISSION_FACTOR_REGISTRY).filter(
    (f) => f.category === category
  );
}
