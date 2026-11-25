import {
  ActionCategory,
  CommunityAction,
  IntendedParticipantGroup,
  PollutionTier,
} from "@/types/community-action";

/**
 * Curated, science-grounded Community Action Library.
 *
 * SCOPE & METHODOLOGY:
 * 1. Transportation: Tailpipe operational CO2 (ARAI/TERI 2022) and particulate emissions.
 * 2. Household & Energy: Grid Scope 2 electricity CO2 (CEA Version 22.0 generation-weighted 0.675 kg CO2/kWh direct CO2).
 * 3. Waste Management: Life-cycle avoided methane/particulate from eliminating open dumping and unvented biomass combustion.
 * 4. Indoor Air Quality: CADR dilution, HEPA particulate capture, and combustion appliance flue life safety.
 *
 * INTEGRITY GUARDRAILS:
 * - No fabricated emission reductions.
 * - No claims that individual/community actions alter citywide ambient AQI.
 * - Transparent boundaries between operational and life-cycle savings.
 */
export const COMMUNITY_ACTIONS: CommunityAction[] = [
  // ==========================================================================
  // 1. TRANSPORTATION
  // ==========================================================================
  {
    id: "comm_transit_metro_campaign",
    category: "transportation",
    title: "Public Transit & Metro Feeder Shuttle Campaign",
    description:
      "Coordinate organized community feeder e-rickshaws, shared shuttles, and metro passes for daily peak-hour commuting from residential clusters to mass transit hubs.",
    intendedParticipants: ["rwa", "office_workplace", "local_community"],
    implementationDifficulty: "moderate",
    estimatedDuration: "2-4 weeks setup; ongoing seasonal",
    expectedEnvironmentalBenefit:
      "Reduces single-occupant passenger car trips. Shifting a 15 km daily commute from private petrol car (~0.142 kg CO2/v-km) to Delhi Metro (~0.018 kg CO2/p-km) avoids ~1.86 kg operational tailpipe CO2 per commuter-day.",
    exposureReductionRelevance:
      "Lowers commuter exposure to roadway micro-environment exhaust plumes and reduces localized neighborhood congestion idling.",
    supportingEvidence:
      "DMRC & TERI CarbonLite Metro Travel Study (2023) and ARAI-TERI MIDC driving cycle emission factors (BS-VI petrol car: 0.142 kg CO2/km; metro: 0.018 kg CO2/p-km). Sources: https://www.delhimetrorail.com/carbonlite-metro-travel ; https://cea.nic.in/cdm-co2-baseline-view?lang=en&mappingId=234",
    importantLimitations: [
      "Requires geographic proximity to metro corridors or scheduled feeder connectivity.",
      "Does not alter background regional industrial or transboundary agricultural emissions.",
    ],
    applicablePollutionTiers: ["all", "moderate", "high", "severe"],
    potentialAvoidedKgCO2ePerUnit: 1.86,
    accountingBoundary: "Scope 1/2 Operational Tailpipe & Traction Electricity CO2",
    calculationAssumptions: [
      "15 km round-trip commute.",
      "Baseline: BS-VI petrol car at 0.142 kg CO2/v-km.",
      "Target: Delhi Metro electric traction at 0.018 kg CO2/p-km (CEA v22 grid factor).",
    ],
  },
  {
    id: "comm_carpool_network",
    category: "transportation",
    title: "Community Carpooling & Shared Ride Coordination",
    description:
      "Establish a vetted neighborhood or workplace carpooling registry for shared morning and evening commutes along common arterial routes.",
    intendedParticipants: ["rwa", "office_workplace", "local_community"],
    implementationDifficulty: "easy",
    estimatedDuration: "1-2 weeks to organize",
    expectedEnvironmentalBenefit:
      "Doubling vehicle occupancy from 1 to 2 passengers halves per-passenger tailpipe emissions, avoiding approximately 1.06 kg CO2 per 15 km trip per participant.",
    exposureReductionRelevance:
      "Reduces vehicle volume on congested neighborhood gates and arterial roads during winter stagnation peaks.",
    supportingEvidence:
      "ARAI & TERI Indian Driving Cycle (MIDC) fleet benchmarks for passenger vehicles.",
    importantLimitations: [
      "Requires schedule synchronization among commuters.",
      "Private vehicle emissions persist for the shared vehicle.",
    ],
    applicablePollutionTiers: ["all", "moderate", "high", "severe"],
    potentialAvoidedKgCO2ePerUnit: 1.06,
    accountingBoundary: "Scope 1 Direct Operational Tailpipe CO2",
    calculationAssumptions: [
      "15 km commute shared between 2 commuters who previously drove separately.",
      "Petrol passenger car at 0.142 kg CO2/km.",
    ],
  },
  {
    id: "comm_active_micro_mobility",
    category: "transportation",
    title: "Walking & Cycling for Short Neighborhood Trips (<2 km)",
    description:
      "Promote pedestrian and bicycle errands for grocery, school, and local market trips under 2 km during afternoon low-pollution hours.",
    intendedParticipants: ["individual", "rwa", "educational_institution"],
    implementationDifficulty: "easy",
    estimatedDuration: "Immediate individual adoption",
    expectedEnvironmentalBenefit:
      "Replaces cold-start short internal combustion engine trips, which emit disproportionately higher unburnt hydrocarbons and CO per kilometer.",
    exposureReductionRelevance:
      "Beneficial when timed during afternoon dispersion windows (12:00–15:00 IST); avoid during nocturnal inversion and morning traffic peaks.",
    supportingEvidence:
      "CPCB Diurnal Inversion Dynamics Guidelines & MoHFW Air Pollution Exposure Advisories.",
    importantLimitations: [
      "Unsuitable for high-exertion outdoor travel during Severe/Emergency AQI episodes.",
      "Requires safe pedestrian and cycling infrastructure.",
    ],
    applicablePollutionTiers: ["low", "moderate"],
    potentialAvoidedKgCO2ePerUnit: 0.28,
    accountingBoundary: "Scope 1 Direct Operational Tailpipe CO2",
    calculationAssumptions: [
      "Replaces 2 km round-trip petrol car errand (0.142 kg CO2/km).",
    ],
  },
  {
    id: "comm_idle_reduction",
    category: "transportation",
    title: "Zero-Idling Zones at School Gates & Community Barriers",
    description:
      "Implement strict 'Turn Key Off' protocols for waiting school buses, parent pick-up vehicles, and delivery vans at security gates.",
    intendedParticipants: ["educational_institution", "rwa", "local_community"],
    implementationDifficulty: "easy",
    estimatedDuration: "Immediate signage and volunteer awareness",
    expectedEnvironmentalBenefit:
      "Eliminates zero-speed fuel consumption. A typical idling petrol car consumes 0.6–1.0 liter of fuel per hour, producing ~1.4–2.3 kg CO2/hr without useful transport work.",
    exposureReductionRelevance:
      "Drastically cuts ground-level PM2.5, benzene, and NO2 concentration hot-spots in sensitive children pick-up zones.",
    supportingEvidence:
      "US EPA Clean School Bus Program Idling Guidance (EPA-420-F-22-001; https://www.epa.gov/cleanschoolbus) & ARAI passenger car fuel consumption benchmarks (0.6–1.0 L/hr idling; 2.31 kg CO2/L petrol).",
    importantLimitations: [
      "Requires voluntary compliance and active security enforcement.",
      "Does not eliminate vehicle transit emissions.",
    ],
    applicablePollutionTiers: ["all", "moderate", "high", "severe"],
    potentialAvoidedKgCO2ePerUnit: 0.38,
    accountingBoundary: "Scope 1 Direct Operational Tailpipe CO2",
    calculationAssumptions: [
      "10 minutes of avoided vehicle idling per vehicle at 0.8 L/hr petrol consumption.",
    ],
  },
  {
    id: "comm_remote_work_smog",
    category: "transportation",
    title: "Smog-Peak Remote Work & Staggered Office Hours",
    description:
      "Advocate for institutional work-from-home days or staggered office hours during CPCB Very Poor and Severe pollution episodes.",
    intendedParticipants: ["office_workplace", "rwa"],
    implementationDifficulty: "moderate",
    estimatedDuration: "Seasonal HR policy adoption",
    expectedEnvironmentalBenefit:
      "Eliminates commuter transit demand during critical winter stagnation episodes, reducing fleet peak emissions.",
    exposureReductionRelevance:
      "Reduces commuter exposure during the morning surface cooling inversion (07:00–10:00 IST) when particulate matter concentrates at breathing height.",
    supportingEvidence:
      "Commission for Air Quality Management in NCR and Adjoining Areas (CAQM), Graded Response Action Plan (GRAP) Stage III/IV Orders (2023–2024); ARAI 2022 passenger vehicle factor (0.142 kg CO2/km). Commute boundary only; residential electricity shifts excluded.",
    importantLimitations: [
      "Applicable primarily to service and knowledge sectors; unviable for manufacturing and field operations.",
      "Shifts heating/cooling electricity to residential sockets.",
    ],
    applicablePollutionTiers: ["high", "severe"],
    potentialAvoidedKgCO2ePerUnit: 2.84,
    accountingBoundary: "Scope 1/2 Avoided Commute Emissions",
    calculationAssumptions: [
      "20 km round-trip commute avoided per remote work day.",
    ],
  },

  // ==========================================================================
  // 2. HOUSEHOLD & ENERGY
  // ==========================================================================
  {
    id: "comm_energy_conservation",
    category: "household_energy",
    title: "Community Energy Conservation & Peak Shifting Campaign",
    description:
      "Promote neighborhood-wide energy saving, turning off decorative architectural lighting, and shifting heavy appliance loads away from evening peak grid hours.",
    intendedParticipants: ["rwa", "individual", "local_community"],
    implementationDifficulty: "easy",
    estimatedDuration: "1-2 weeks awareness drive",
    expectedEnvironmentalBenefit:
      "Curbs marginal thermal power generation. At CEA Version 22.0 grid emission factor (0.675 kg CO2/kWh direct CO2), saving 3 kWh/day per household avoids ~2.03 kg CO2/day.",
    exposureReductionRelevance:
      "Reduces regional fossil fuel power generation dispatch and local electrical transformer thermal strain.",
    supportingEvidence:
      "Central Electricity Authority (CEA) CO2 Baseline Database for the Indian Power Sector, User Guide Version 22.0 (November 2024), Table 1 (FY 2025–26 Weighted Average 0.675 tCO2/MWh net generation at busbars, excluding T&D losses). Source: https://cea.nic.in/cdm-co2-baseline-view?lang=en&mappingId=234 ; BEE DSM Guidelines.",
    importantLimitations: [
      "Generation-weighted factor excludes T&D delivery losses.",
      "Does not directly clear ambient particulate matter over the neighborhood.",
    ],
    applicablePollutionTiers: ["all", "moderate", "high", "severe"],
    potentialAvoidedKgCO2ePerUnit: 2.03,
    accountingBoundary: "Scope 2 Operational Grid Electricity Direct CO2",
    calculationAssumptions: [
      "3 kWh/day electricity savings at 0.675 kg CO2/kWh (CEA v22.0).",
    ],
  },
  {
    id: "comm_efficient_appliance",
    category: "household_energy",
    title: "BEE 5-Star Appliance & BLDC Motor Awareness Drive",
    description:
      "Organize RWA collective purchasing or awareness for BEE 5-star inverter air conditioners, heat pumps, and energy-efficient BLDC ceiling fans.",
    intendedParticipants: ["rwa", "individual"],
    implementationDifficulty: "moderate",
    estimatedDuration: "1 month campaign; multi-year appliance lifecycle",
    expectedEnvironmentalBenefit:
      "Replacing conventional 75W ceiling fans with 28W BLDC motors saves ~47W per unit. Over 12 hours of daily operation, this saves ~0.56 kWh/day (~0.38 kg CO2/day per fan).",
    exposureReductionRelevance:
      "Lowers household utility burden and reduces upstream thermal generation load.",
    supportingEvidence:
      "Bureau of Energy Efficiency (BEE), Ministry of Power, Standards & Labeling Programme for Ceiling Fans (5-star BLDC 28W vs conventional 75W baseline; Schedule 8); CEA Version 22.0 grid factor (0.675 kg CO2/kWh).",
    importantLimitations: [
      "Requires capital expenditure for appliance replacement.",
      "Embodied manufacturing emissions must be amortized over product lifetime.",
    ],
    applicablePollutionTiers: ["all"],
    potentialAvoidedKgCO2ePerUnit: 0.38,
    accountingBoundary: "Scope 2 Operational Grid Electricity Direct CO2",
    calculationAssumptions: [
      "47W power reduction * 12 hours = 0.564 kWh * 0.675 kg CO2/kWh.",
    ],
  },
  {
    id: "comm_electricity_monitoring",
    category: "household_energy",
    title: "Household Electricity Consumption Awareness & AC Setpoint",
    description:
      "Educate residents on setting room air conditioners to 24°C–26°C with ceiling fan circulation rather than 18°C–20°C in cooling season, and optimizing heating setpoints in winter.",
    intendedParticipants: ["individual", "rwa"],
    implementationDifficulty: "easy",
    estimatedDuration: "Immediate behavioral adjustment",
    expectedEnvironmentalBenefit:
      "Each 1°C increase in AC setpoint saves ~6% compressor electricity. A 4°C shift (20°C to 24°C) saves ~1.5 kWh/night (~1.01 kg CO2/night at 0.675 kg CO2/kWh).",
    exposureReductionRelevance:
      "Optimizes indoor thermal comfort while curtailing peak neighborhood grid draw.",
    supportingEvidence:
      "Bureau of Energy Efficiency (BEE), Ministry of Power, Thermal Comfort & Air Conditioner Energy Conservation Guidelines (24°C default standard, ~6% electricity reduction per 1°C increase); CEA Version 22.0 grid factor.",
    importantLimitations: [
      "Actual savings depend on room volume, building envelope insulation, and inverter compressor modulation.",
    ],
    applicablePollutionTiers: ["all"],
    potentialAvoidedKgCO2ePerUnit: 1.01,
    accountingBoundary: "Scope 2 Operational Grid Electricity Direct CO2",
    calculationAssumptions: [
      "1.5 kWh saved per night * 0.675 kg CO2/kWh.",
    ],
  },
  {
    id: "comm_responsible_generator",
    category: "household_energy",
    title: "Responsible Diesel Generator (DG Set) Management & Curtailment",
    description:
      "Ensure building standby diesel generator sets adhere to statutory emission retrofits (RECD), prohibit non-emergency testing during smog alerts, and switch to grid backup where feasible.",
    intendedParticipants: ["rwa", "office_workplace"],
    implementationDifficulty: "advanced",
    estimatedDuration: "2-4 weeks maintenance audit",
    expectedEnvironmentalBenefit:
      "Uncontrolled diesel generator sets emit heavy black carbon, ultrafine particulates, and NOx at ground level directly adjacent to residential balconies.",
    exposureReductionRelevance:
      "Directly eliminates acute ground-level toxic exhaust plumes during calm winter stagnation when dispersion is poorest.",
    supportingEvidence:
      "Commission for Air Quality Management (CAQM) Direction Nos. 71–76 (NCR DG Set emission retrofits with RECD and dual-fuel conversion); CPCB Gen-Set Standards (Environment Protection Act 1986). Qualitative life-safety metric.",
    importantLimitations: [
      "Requires building electrical infrastructure compliance and cooperative RWA management.",
      "Cannot compromise essential life-safety emergency power (lifts, firefighting, emergency lights).",
    ],
    applicablePollutionTiers: ["moderate", "high", "severe"],
    potentialAvoidedKgCO2ePerUnit: null,
    accountingBoundary: "Local Ground-Level Toxic Exhaust & Scope 1 Diesel CO2",
    calculationAssumptions: [
      "Qualitative life-safety and particulate exposure prevention; specific fuel savings vary by generator kVA rating.",
    ],
  },

  // ==========================================================================
  // 3. WASTE MANAGEMENT
  // ==========================================================================
  {
    id: "comm_waste_segregation",
    category: "waste_management",
    title: "Community Source-Level Waste Segregation Drive",
    description:
      "Standardize color-coded wet, dry, and sanitary waste segregation at the doorstep across apartments and institutional campuses.",
    intendedParticipants: ["rwa", "educational_institution", "local_community"],
    implementationDifficulty: "moderate",
    estimatedDuration: "2-3 weeks community orientation",
    expectedEnvironmentalBenefit:
      "Segregated dry recyclables divert plastics and paper from municipal landfills. Diverting 1 kg of PET plastic avoids ~2.38 kg CO2e in virgin resin lifecycle emissions.",
    exposureReductionRelevance:
      "Diverting mixed waste prevents landfill accumulation, spontaneous landfill fires, and toxic open burning.",
    supportingEvidence:
      "US EPA Waste Reduction Model (WARM) Version 15 (2020), Plastics (PET) Source Reduction Factor: -2.38 MTCO2E/ton (-2.38 kg CO2e/kg virgin resin avoided; US geographic boundary; container blow-molding conversion excluded; https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P100Y4J3.txt); MoEFCC Solid Waste Management Rules 2016.",
    importantLimitations: [
      "Requires dependable municipal secondary collection and processing infrastructure.",
      "Relies on continuous resident compliance.",
    ],
    applicablePollutionTiers: ["all"],
    potentialAvoidedKgCO2ePerUnit: 2.38,
    accountingBoundary: "Scope 3 Cradle-to-Grave Life-Cycle LCA CO2e",
    calculationAssumptions: [
      "1 kg diverted PET container material based on EPA WARM v15 packaging factors.",
    ],
  },
  {
    id: "comm_community_composting",
    category: "waste_management",
    title: "Decentralized Wet Waste Composting & Leaf Pit Management",
    description:
      "Convert park fallen leaves and household kitchen wet waste into aerobic compost pits rather than dumping or accumulating dry combustible biomass.",
    intendedParticipants: ["rwa", "local_community", "educational_institution"],
    implementationDifficulty: "moderate",
    estimatedDuration: "2-4 weeks pit setup; 45-day compost cycle",
    expectedEnvironmentalBenefit:
      "Aerobic composting prevents anaerobic landfill decomposition which produces methane (CH4, GWP ~28 over 100 years) and eliminates combustible leaf litter.",
    exposureReductionRelevance:
      "Eliminates accumulation of dry autumn/winter fallen leaves, removing the primary catalyst for illicit open sweeping burning.",
    supportingEvidence:
      "Ministry of Environment, Forest and Climate Change (MoEFCC), Solid Waste Management Rules 2016 (Schedule II: Standards for Composting); CPCB Guidelines on Environmental Sound Management of Municipal Solid Waste. Quantitative carbon savings omitted (qualitative stewardship only).",
    importantLimitations: [
      "Requires dedicated outdoor space, proper aeration, and moisture management to prevent odor.",
      "Cannot compost non-organic or diseased garden material.",
      "Numerical greenhouse gas reductions vary widely by local pile moisture and temperature and are not fabricated.",
    ],
    applicablePollutionTiers: ["all", "moderate", "high"],
    potentialAvoidedKgCO2ePerUnit: null,
    accountingBoundary: "Qualitative Organic Waste Management & Fire Prevention",
    calculationAssumptions: [
      "Qualitative environmental benefit: Aerobic leaf pit composting eliminates combustible dry biomass piles that otherwise trigger open waste burning, and avoids anaerobic landfill methane. Numerical carbon avoidance is not fabricated.",
    ],
  },
  {
    id: "comm_anti_open_burning",
    category: "waste_management",
    title: "Vigilance & Prevention of Open Waste and Leaf Burning",
    description:
      "Deploy RWA community vigilance teams, distribute warm jackets/heaters to night security guards to prevent waste warming fires, and establish zero-tolerance reporting for trash fires.",
    intendedParticipants: ["rwa", "local_community", "educational_institution"],
    implementationDifficulty: "easy",
    estimatedDuration: "Immediate seasonal vigilance",
    expectedEnvironmentalBenefit:
      "Open uncontrolled burning of municipal waste emits up to 40 times more particulate matter and dioxins per unit mass than controlled combustion.",
    exposureReductionRelevance:
      "Directly halts localized toxic ground-level smoke plumes that seep into adjacent ground-floor and low-rise apartments during calm winter nights.",
    supportingEvidence:
      "National Green Tribunal (NGT) Principal Bench Directives in O.A. No. 21/2014 (Vardhaman Kaushik vs. Union of India); CPCB Air Quality Management Division Guidelines on Open Biomass Burning. Qualitative toxic PM2.5 elimination.",
    importantLimitations: [
      "Requires active surveillance and providing safe alternative space heating to night security staff.",
      "Citizen reporting relies on municipal quick-response teams.",
    ],
    applicablePollutionTiers: ["all", "moderate", "high", "severe"],
    potentialAvoidedKgCO2ePerUnit: null,
    accountingBoundary: "Ground-Level Toxic PM2.5, CO, and Polycyclic Aromatic Hydrocarbons (PAH)",
    calculationAssumptions: [
      "Qualitative high-impact toxic exposure elimination; exact emissions depend on unmeasured pile composition.",
    ],
  },
  {
    id: "comm_responsible_disposal",
    category: "waste_management",
    title: "Hazardous & E-Waste Neighborhood Collection Drives",
    description:
      "Set up designated quarterly collection bins for discarded consumer electronics, lithium batteries, and aerosol cans with authorized recyclers.",
    intendedParticipants: ["rwa", "educational_institution", "local_community"],
    implementationDifficulty: "moderate",
    estimatedDuration: "Quarterly weekend drive",
    expectedEnvironmentalBenefit:
      "Recovers valuable rare metals and prevents toxic heavy metals (lead, cadmium, mercury) from contaminating water tables and informal scrap burning furnaces.",
    exposureReductionRelevance:
      "Prevents backyard acid-leaching and incineration of circuit boards in informal urban clusters.",
    supportingEvidence:
      "Ministry of Environment, Forest and Climate Change (MoEFCC), E-Waste (Management) Rules 2022; CPCB Guidelines for Environmentally Sound Management of E-Waste. Qualitative heavy metal prevention.",
    importantLimitations: [
      "Requires partnership with State Pollution Control Board authorized dismantlers/recyclers.",
    ],
    applicablePollutionTiers: ["all"],
    potentialAvoidedKgCO2ePerUnit: null,
    accountingBoundary: "Heavy Metal Toxicity & Hazardous Secondary Pollution Prevention",
    calculationAssumptions: [
      "Qualitative circular economy and toxic prevention metric.",
    ],
  },

  // ==========================================================================
  // 4. INDOOR AIR QUALITY & COMBUSTION SAFETY
  // ==========================================================================
  {
    id: "comm_indoor_ventilation",
    category: "indoor_air",
    title: "Community Indoor Ventilation & Window Timing Awareness",
    description:
      "Educate residents on timing natural air exchange strictly during peak solar dispersion windows (12:00–15:00 IST) while keeping building envelopes sealed during nocturnal inversions.",
    intendedParticipants: ["individual", "rwa", "educational_institution"],
    implementationDifficulty: "easy",
    estimatedDuration: "Immediate behavioral adoption",
    expectedEnvironmentalBenefit:
      "Prevents severe outdoor particulate accumulation indoors while flushing accumulated indoor carbon dioxide, moisture, and cooking VOCs.",
    exposureReductionRelevance:
      "Maintains indoor CO2 < 1000 ppm without allowing severe outdoor particulate ingress (PM2.5 > 250 µg/m³) during morning smog peaks.",
    supportingEvidence:
      "ASHRAE Standard 62.1-2022 (Ventilation for Acceptable Indoor Air Quality); CPCB Diurnal Planetary Boundary Layer height studies in Delhi-NCR. Qualitative indoor dilution metric.",
    importantLimitations: [
      "Must be suspended when outdoor AQI remains Severe throughout midday.",
      "Requires careful balance between thermal comfort and air exchange.",
    ],
    applicablePollutionTiers: ["all", "moderate", "high"],
    potentialAvoidedKgCO2ePerUnit: null,
    accountingBoundary: "Indoor Exposure Mitigation & Dilution Physics",
    calculationAssumptions: [
      "Non-carbon life-safety and cognitive health metric.",
    ],
  },
  {
    id: "comm_cooking_smoke",
    category: "indoor_air",
    title: "Kitchen Ventilation & Externally Vented Exhaust Hood Education",
    description:
      "Advise households on operating externally vented range hoods or kitchen exhaust fans during cooking, isolating kitchen doors from living areas, and using high-smoke-point oils.",
    intendedParticipants: ["individual", "rwa"],
    implementationDifficulty: "easy",
    estimatedDuration: "Immediate habit adoption",
    expectedEnvironmentalBenefit:
      "Prevents indoor particulate spikes. High-heat oil frying without active extraction routinely generates localized PM2.5 exceeding 500 µg/m³ inside residential living quarters.",
    exposureReductionRelevance:
      "Protects homemakers and children from acute respiratory exposure to carcinogenic acrolein, polycyclic aromatic hydrocarbons, and fine particulates.",
    supportingEvidence:
      "World Health Organization (WHO) Guidelines for Indoor Air Quality: Household Fuel Combustion (2014); CPCB Indoor Air Quality Review. Qualitative particulate exposure reduction.",
    importantLimitations: [
      "Ordinary kitchen exhaust fans remove smoke but do not provide water-heater-style flue venting.",
      "Must distinguish kitchen exhaust ventilation from dedicated gas water-heater flue pipes.",
    ],
    applicablePollutionTiers: ["all"],
    potentialAvoidedKgCO2ePerUnit: null,
    accountingBoundary: "Indoor Micro-environment Particulate Exposure Reduction",
    calculationAssumptions: [
      "Indoor respiratory protection metric.",
    ],
  },
  {
    id: "comm_air_filtration",
    category: "indoor_air",
    title: "True-HEPA Filtration & Community Clean-Air Safe Havens",
    description:
      "Educate residents on True-HEPA filter CADR ratings, filter replacement maintenance, and creating a designated HEPA-filtered clean-air room in community clubhouses or schools.",
    intendedParticipants: ["rwa", "educational_institution", "individual"],
    implementationDifficulty: "moderate",
    estimatedDuration: "1-2 weeks room setup and maintenance audit",
    expectedEnvironmentalBenefit:
      "True-HEPA filtration captures >= 99.97% of fine airborne particulates (0.3 µm) via impaction, interception, and diffusion, without generating harmful secondary ozone.",
    exposureReductionRelevance:
      "Provides vulnerable seniors, asthmatic children, and pregnant women an accessible indoor environment with PM2.5 maintained below 25 µg/m³ during severe outdoor smog episodes.",
    supportingEvidence:
      "ANSI/AHAM AC-1-2020 (Method for Measuring Performance of Portable Household Electric Room Air Cleaners); US EPA Residential Air Cleaners Guide (EPA 402-F-09-002). Qualitative particulate filtration physics (ACH >= 4.8 to 5.0).",
    importantLimitations: [
      "Air purifiers clean recirculated indoor air only; they do not generate oxygen or remove carbon dioxide.",
      "Requires continuous electrical supply and periodic filter replacements.",
    ],
    applicablePollutionTiers: ["all", "moderate", "high", "severe"],
    potentialAvoidedKgCO2ePerUnit: null,
    accountingBoundary: "Indoor Health & Particulate Filtration Physics",
    calculationAssumptions: [
      "Room CADR sized to achieve >= 4.8 to 5.0 Air Changes per Hour (ACH).",
    ],
  },
  {
    id: "comm_safe_combustion",
    category: "indoor_air",
    title: "Combustion Appliance Safety & Carbon Monoxide Warning Protocol",
    description:
      "Disseminate life-safety guidelines on gas appliance venting: ensure gas geysers have professional outdoor flues, never operate unvented fuel heaters in enclosed rooms, and install certified CO alarms.",
    intendedParticipants: ["individual", "rwa"],
    implementationDifficulty: "easy",
    estimatedDuration: "Immediate life-safety awareness campaign",
    expectedEnvironmentalBenefit:
      "Ensures complete fuel combustion and safe outdoor venting of deadly carbon monoxide and combustion moisture.",
    exposureReductionRelevance:
      "Prevents fatal carbon monoxide poisoning. CO is odorless, colorless, and undetectable by fuel gas odorants. Certified CO alarms are essential life-safety equipment.",
    supportingEvidence:
      "Bureau of Indian Standards (BIS) IS 15111:2002; NFPA 54 National Fuel Gas Code; US Consumer Product Safety Commission (CPSC) Carbon Monoxide Safety Guidelines. Qualitative acute life-safety risk elimination.",
    importantLimitations: [
      "Gas stoves require kitchen ventilation/range hoods, but do not require water-heater flues.",
      "Exhaust fans do not make unvented combustion heaters safe in sealed rooms.",
      "If a CO alarm sounds, immediately evacuate to fresh outdoor air and call emergency services.",
    ],
    applicablePollutionTiers: ["all", "moderate", "high", "severe"],
    potentialAvoidedKgCO2ePerUnit: null,
    accountingBoundary: "Indoor Life Safety & Carbon Monoxide Acute Risk Elimination",
    calculationAssumptions: [
      "Life-safety compliance and zero-fatal-poisoning metric.",
    ],
  },
];

/**
 * Retrieves all curated community actions.
 */
export function getAllCommunityActions(): CommunityAction[] {
  return [...COMMUNITY_ACTIONS];
}

/**
 * Retrieves a single community action by its stable identifier.
 */
export function getCommunityActionById(id: string): CommunityAction | null {
  return COMMUNITY_ACTIONS.find((a) => a.id === id) || null;
}

/**
 * Filters actions by category.
 */
export function getActionsByCategory(category: ActionCategory): CommunityAction[] {
  return COMMUNITY_ACTIONS.filter((a) => a.category === category);
}

/**
 * Filters actions by intended participant group.
 */
export function getActionsByParticipantGroup(
  group: IntendedParticipantGroup
): CommunityAction[] {
  return COMMUNITY_ACTIONS.filter((a) => a.intendedParticipants.includes(group));
}
