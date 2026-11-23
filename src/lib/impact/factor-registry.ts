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
    url: "https://cea.nic.in/cdm-co2-baseline-view?lang=en&mappingId=234",
    notes:
      "All-India generation-weighted-average grid emission rate including Renewable Energy Sources (RES) for FY 2025–26: 0.675 tCO2/MWh (0.675 kg CO2/kWh); FY 2024–25: 0.710 tCO2/MWh (0.710 kg CO2/kWh), based on net electricity generation into the grid. Evaluated at generation busbars. Direct generation combustion CO2 only (not CO2e, and not a complete life-cycle factor; excludes T&D losses and upstream fuel life-cycle). When applied to billed household consumption, it directly applies the generation-average intensity and is not adjusted for T&D losses and is not a consumer-metered delivery factor (which would otherwise increase the delivered emission intensity per socket kWh). Explicitly distinct from CDM baseline margins in CEA Version 22.0: Simple Operating Margin (0.963 tCO2/MWh in FY 2025-26), Build Margin (0.446 tCO2/MWh), and Combined Margin (0.705 tCO2/MWh).",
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
      "Specific operational traction electricity consumption of ~0.0265 to 0.038 kWh/passenger-km. With CEA Version 22.0 FY 2025–26 national grid factor (0.675 kg CO2/kWh), yields operational generation footprint of 0.018 to 0.026 kg CO2/p-km. Functional unit: passenger-km (p-km). Scope: Operational Grid Electricity (Scope 2). Gas: CO2.",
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
    title: "Waste Reduction Model (WARM) Version 15 — Plastics and Packaging Chapters",
    publisher: "United States Environmental Protection Agency (US EPA)",
    publicationYear: 2023,
    url: "https://www.epa.gov/warm",
    notes:
      "Greenhouse gas emission factors for material source reduction. EPA WARM v15 plastics chapter reports for current mix of inputs: PET -2.17 MTCO2E/short ton (2.392 kg CO2e/kg PET resin); HDPE -1.42 MTCO2E/short ton (1.565 kg CO2e/kg HDPE resin). These factors represent avoided raw-material acquisition and manufacturing emissions only; they do NOT include avoided landfill or combustion emissions, and must not be described as complete cradle-to-grave packaging savings. Product-specific conversion processes (such as bottle blow-molding or film extrusion) are not separately quantified by these resin-level factors. Includes CO2, CH4, and N2O (gas basis: CO2e). Scope: Avoided raw-material acquisition and manufacturing (Scope 3 upstream). Geographic limitation: WARM is a US-centric model and must not be presented as India-specific. Official EPA Documentation: https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P100Y4J3.txt",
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
    name: "Indian National Generation-Weighted Average Grid Factor (CEA v22.0, FY 2025-26)",
    category: "household_energy",
    value: 0.675, // kg CO2/kWh
    unit: "kg CO2/kWh",
    pollutantType: "CO2",
    source: FACTOR_SOURCES.CEA_2026,
    isIllustrative: false,
    accountingScope: "operational_indirect_grid",
    functionalUnit: "kwh_consumed",
    financialYear: "FY 2025-26",
    version: "User Guide Version 22.0",
    methodologyClassification: "Generation-Weighted Average Grid Emission Rate (based on net generation into grid including RES, excludes T&D losses)",
    tdLossesExcluded: true,
    assumptions: [
      "Official CEA Version 22.0 national generation-weighted-average grid emission rate including renewable energy sources (0.675 tCO2/MWh = 0.675 kg CO2/kWh for FY 2025–26), based on net electricity generation into the grid.",
      "Accounting Classification: Generation-weighted average emission rate evaluated at generator busbars based on net electricity generation into the grid. It is NOT adjusted for T&D losses and is NOT a consumer-metered delivery factor.",
      "Explicit T&D Loss Exclusion: If applied directly to billed or metered household electricity consumption, this estimate excludes Transmission & Distribution (T&D) losses (national average ~15–20%). Incorporating T&D losses would increase the delivered emission intensity per delivered consumer kWh; BreatheWiseAI does not invent an unverified markup, but explicitly discloses that it is not adjusted for T&D losses.",
      "Explicitly distinct from CDM baseline margins in CEA Version 22.0 (FY 2025–26): Simple Operating Margin (OM = 0.963 tCO2/MWh), Build Margin (BM = 0.446 tCO2/MWh), and Combined Margin (CM = 0.705 tCO2/MWh).",
      "Gas Basis: Strictly direct fossil combustion CO2. Does not include CH4, N2O, upstream coal mining/refining emissions, or transmission and distribution (T&D) losses.",
      "Point-of-generation direct emissions based on net generation into the grid; does not constitute a complete life-cycle electricity factor.",
    ],
  },

  GRID_INDIA_CEA_HISTORICAL_FY25: {
    id: "GRID_INDIA_CEA_HISTORICAL_FY25",
    name: "Indian National Generation-Weighted Average Grid Factor (CEA v22.0, FY 2024-25)",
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
    methodologyClassification: "Generation-Weighted Average Grid Emission Rate (including RES) [Historical Scenario, excludes T&D losses]",
    tdLossesExcluded: true,
    assumptions: [
      "Official CEA Version 22.0 national generation-weighted-average grid emission rate including RES for FY 2024–25 (0.710 tCO2/MWh = 0.710 kg CO2/kWh).",
      "Preserved as an explicitly dated historical reference scenario evaluated at generation busbars (excludes T&D losses).",
      "Gas Basis: Strictly direct generation CO2.",
    ],
  },

  GRID_INDIA_CEA_HISTORICAL_FY23: {
    id: "GRID_INDIA_CEA_HISTORICAL_FY23",
    name: "Indian National Generation-Weighted Average Grid Factor (CEA v20.0, FY 2022-23)",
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
    methodologyClassification: "Generation-Weighted Average Grid Emission Rate (including RES) [Historical Scenario, excludes T&D losses]",
    tdLossesExcluded: true,
    assumptions: [
      "Official CEA Version 20.0 national generation-weighted-average grid emission rate including RES for FY 2022–23 (0.716 tCO2/MWh = 0.716 kg CO2/kWh).",
      "Preserved as an explicitly dated historical reference scenario evaluated at generation busbars (excludes T&D losses).",
      "Gas Basis: Strictly direct generation CO2.",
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
    value: 0.018, // kg CO2/passenger-km (operational grid electricity)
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
      "Evaluated using CEA national grid Version 22.0 FY 2025–26 factor (0.675 kg CO2/kWh): 0.0265 * 0.675 ≈ 0.0179 kg CO2/p-km (rounded to 0.018 kg CO2/p-km).",
      "Functional unit: passenger-km (p-km), inherently accounting for urban multi-car trainset passenger occupancy.",
      "Scope: Operational grid electricity (Scope 2 indirect). Excludes track/rolling-stock construction embodied lifecycle emissions.",
      "Gas basis: strictly direct generation CO2.",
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
    value: 0.024, // kg CO2/km (operational grid electricity)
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
      "Charged from standard Indian grid (CEA v22.0 FY 2025–26 baseline: 0.675 kg CO2/kWh): 0.035 * 0.675 = 0.0236 kg CO2/km (rounded to 0.024 kg CO2/km).",
      "Scope: Operational grid charging electricity (Scope 2). Tailpipe emissions are 0.000 kg CO2/km.",
      "Solo rider occupancy (1 passenger), so 1 v-km = 1 p-km.",
      "Gas basis: strictly direct generation CO2.",
    ],
  },
  TRANSPORT_ELECTRIC_CAR: {
    id: "TRANSPORT_ELECTRIC_CAR",
    name: "Electric Passenger Car (EV Compact)",
    category: "transportation",
    value: 0.088, // kg CO2/km (operational grid electricity)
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
      "Charged from standard Indian grid (CEA v22.0 FY 2025–26: 0.675 kg CO2/kWh): 0.130 * 0.675 = 0.0878 kg CO2/km (rounded to 0.088 kg CO2/km).",
      "Scope: Operational grid electricity (Scope 2). Direct tailpipe emissions are zero.",
      "Solo driver occupancy (1 passenger).",
      "Gas basis: strictly direct generation CO2.",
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
      "CRITICAL BOUNDARY QUALIFICATION: Remote work is NOT universally zero total emissions. It eliminates direct vehicular commute emissions, but incremental residential electricity (air conditioning, space heating, home office computing) must be accounted for separately under household energy.",
      "Functional unit: passenger-km.",
      "Gas basis: CO2.",
    ],
  },

  // --- Waste Reduction ---
  WASTE_PET_BOTTLE_AVOIDED: {
    id: "WASTE_PET_BOTTLE_AVOIDED",
    name: "Single-Use 500ml PET Bottle Avoided (Illustrative 18.5g Benchmark)",
    category: "waste_reduction",
    value: 0.044, // kg CO2e per illustrative 18.5g bottle avoided
    unit: "kg CO2e/item",
    pollutantType: "CO2e",
    source: FACTOR_SOURCES.EPA_WARM_2023,
    isIllustrative: true,
    accountingScope: "avoided_raw_material_and_manufacturing",
    functionalUnit: "item_source_reduced",
    methodologyClassification: "EPA WARM v15 Resin Source Reduction (Avoided Raw-Material Acquisition & Manufacturing) × Illustrative Bottle Mass",
    finishedProductConversionExcluded: true,
    itemMassGrams: 18.5,
    itemMassProvenance: {
      sourceTitle: "Waste Reduction Model (WARM) Documentation: Containers, Packaging, and Non-Durable Goods Chapters / Beverage Market Index",
      publisher: "U.S. Environmental Protection Agency (US EPA) & Beverage Marketing Corporation (BMC)",
      publicationDate: "November 2020",
      pageOrTable: "Plastics chapter Section 1.2, Table 1-2 & BMC container surveys",
      url: "https://www.epa.gov/warm/documentation-chapters-greenhouse-gas-emission-and-energy-factors-waste-reduction-model",
      productType: "Single-serve 500ml (16.9 fl oz) cold-fill PET beverage/water bottle",
      geographicContext: "North American retail beverage packaging market",
      isDirectlyReportedInSource: false,
      isIllustrativeAssumption: true,
      variationNotes: "Commercial 500ml PET bottle masses vary widely across brands and applications (~9.9g to 13g for ultra-lightweight water bottles up to 24g+ for carbonated soft drinks). 18.5g is an independently selected illustrative benchmark assumption in BreatheWiseAI, not an official, certified, or universal standard.",
      source: "Beverage Marketing Corporation / US EPA WARM Containers Background",
      date: "November 2020",
    },
    assumptions: [
      "Source Reduction Factor from US EPA WARM Version 15: -2.17 MTCO2E per short ton of PET resin for current mix of inputs (2,170 kg CO2e / 907.185 kg = 2.392 kg CO2e/kg PET resin). (For 100% virgin inputs: -2.21 MTCO2E/ton = 2.436 kg CO2e/kg).",
      "Accounting Scope Boundary: This factor represents avoided raw-material acquisition and manufacturing emissions. It does NOT include avoided landfill or combustion emissions, and must not be described as complete cradle-to-grave packaging savings.",
      "Product Conversion Limitation: The selected EPA WARM factor quantifies avoided resin-level raw material acquisition and manufacturing emissions; product-specific container conversion emissions (such as bottle stretch blow-molding) are not separately quantified by this resin-level factor. Conversion factors are not invented.",
      "Illustrative Item Mass Assumption & Provenance: Sourced from US packaging lightweighting benchmarks (Beverage Marketing Corporation & EPA WARM packaging surveys). 18.5 grams (0.0185 kg) is an independently selected illustrative benchmark assumption for a 500ml PET bottle, not a certified or universal industry standard.",
      "Packaging Mass Variation Disclosure: Commercial 500ml PET bottle masses vary substantially across brands, wall thicknesses, and beverage carbonation levels (typically ~9.9g to 12g for ultra-light water bottles, ~18.5g for mid-weight bottles, and 22g–28g for carbonated hot-fill bottles). 18.5g is an illustrative assumption, not an official standard.",
      "Mathematical conversion: 0.0185 kg PET resin × 2.392 kg CO2e/kg PET = 0.04425 kg CO2e/bottle (rounded to 0.044 kg CO2e).",
      "Geographic limitation: US EPA WARM is based on the US power grid and manufacturing baseline; it does not represent an India-specific factor.",
      "Gas basis: CO2e (includes CO2, CH4, and N2O life-cycle radiative forcing).",
      "CRITICAL REUSABLE PRODUCT QUALIFICATION: A durable stainless steel or glass reusable bottle has an embodied manufacturing and transport footprint and requires ongoing washing energy. Genuine net carbon savings require routine, persistent daily reuse over disposable PET bottles, rather than any single universal break-even threshold.",
    ],
  },
  WASTE_PLASTIC_BAG_AVOIDED: {
    id: "WASTE_PLASTIC_BAG_AVOIDED",
    name: "Single-Use HDPE Plastic Carry Bag Avoided (Illustrative 5.5g Benchmark)",
    category: "waste_reduction",
    value: 0.009, // kg CO2e per 5.5g bag avoided (WARM v15 current mix HDPE: -1.42 MTCO2E/ton)
    unit: "kg CO2e/item",
    pollutantType: "CO2e",
    source: FACTOR_SOURCES.EPA_WARM_2023,
    isIllustrative: true,
    accountingScope: "avoided_raw_material_and_manufacturing",
    functionalUnit: "item_source_reduced",
    methodologyClassification: "EPA WARM v15 Resin Source Reduction (Avoided Raw-Material Acquisition & Manufacturing) × Illustrative Bag Mass",
    finishedProductConversionExcluded: true,
    itemMassGrams: 5.5,
    itemMassProvenance: {
      sourceTitle: "Life Cycle Assessment of Grocery Carrier Bags",
      publisher: "Ministry of Environment and Food of Denmark, Environmental Protection Agency (Danish EPA)",
      publicationDate: "February 2018",
      pageOrTable: "Page 26, Table 2.1 ('Physical properties of carrier bags')",
      url: "https://orbit.dtu.dk/en/publications/life-cycle-assessment-of-grocery-carrier-bags",
      productType: "Thin single-use grocery carry bag (~15-20 micron HDPE film, ~20L volume)",
      geographicContext: "European retail grocery carrier bag market",
      isDirectlyReportedInSource: true,
      isIllustrativeAssumption: true,
      variationNotes: "Carry bag masses vary from ~4.5g-6g for thin produce bags up to 8.5g-15g for thicker retail bags. 5.5g is an independently selected illustrative benchmark assumption in BreatheWiseAI, not an official, certified, or universal standard.",
      source: "UNEP & Danish EPA Life Cycle Assessment of Grocery Carrier Bags",
      date: "February 2018",
    },
    assumptions: [
      "Source Reduction Factor from US EPA WARM Version 15: -1.42 MTCO2E per short ton of HDPE film for current mix of inputs (1,420 kg CO2e / 907.185 kg = 1.565 kg CO2e/kg HDPE resin). (For 100% virgin inputs: -1.52 MTCO2E/ton = 1.676 kg CO2e/kg).",
      "Accounting Scope Boundary: This factor represents avoided raw-material acquisition and manufacturing emissions. It does NOT include avoided landfill or combustion emissions, and must not be described as complete cradle-to-grave packaging savings.",
      "Product Conversion Limitation: The selected EPA WARM factor quantifies avoided resin-level raw material acquisition and manufacturing emissions; product-specific container conversion emissions (such as blown-film extrusion) are not separately quantified by this resin-level factor. Conversion factors are not invented.",
      "Illustrative Item Mass Assumption & Provenance: Thin single-use grocery carry bag assumed at 5.5 grams (0.0055 kg). Sourced from Danish EPA LCA Table 2.1 (2018) for 15-micron HDPE carry bags. 5.5g is an independently selected illustrative assumption, not a certified or universal standard.",
      "Packaging Mass Variation Disclosure: Carry bag masses vary significantly by gauge and retail application (from ~4.5g–6g for thin grocery bags up to 8.5g–15g for thicker retail bags compliant with Indian 50-micron Plastic Waste Management rules). 5.5g is an illustrative benchmark, not an official product standard.",
      "Mathematical conversion: 0.0055 kg HDPE × 1.565 kg CO2e/kg HDPE = 0.008608 kg CO2e/bag (rounded to 0.009 kg CO2e).",
      "Geographic limitation: US EPA WARM is based on the US power grid and virgin resin refining; it does not represent an India-specific factor.",
      "Gas basis: CO2e.",
      "CRITICAL REUSABLE TOTE QUALIFICATION: A reusable cotton or jute tote bag requires significant agricultural, water, and manufacturing energy inputs and regular laundering. Reusable bags must be used consistently across their lifespan rather than stockpiled to achieve net greenhouse gas reductions compared to thin HDPE film.",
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
