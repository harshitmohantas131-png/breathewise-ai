import {
  RoomProtectionPlan,
  AirPurifierEducation,
  ScientificAttribution,
} from "@/types/indoor-air";

/**
 * Authoritative scientific sources and citations with verified official links.
 */
export const SCIENTIFIC_ATTRIBUTIONS: ScientificAttribution[] = [
  {
    sourceName: "Household Air Pollution and Health Guidelines",
    organization: "World Health Organization (WHO)",
    url: "https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health",
    scope:
      "Global evidence on particulate risks from unvented combustion, biomass/kerosene heating, and cooking aerosols in residential environments.",
  },
  {
    sourceName: "Indoor Air Quality in Homes Guide",
    organization: "United States Environmental Protection Agency (US EPA)",
    url: "https://www.epa.gov/indoor-air-quality-iaq",
    scope:
      "Core principles of source control, local mechanical exhaust ventilation, moisture management, and residential air exchange.",
  },
  {
    sourceName: "Air Cleaners and Air Filters in the Home",
    organization: "United States Environmental Protection Agency (US EPA)",
    url: "https://www.epa.gov/indoor-air-quality-iaq/air-cleaners-and-air-filters-home",
    scope:
      "Standards on True HEPA filtration, CADR testing (AHAM AC-1), ACH sizing, activated carbon limits, and explicit health warnings against residential ozone generators.",
  },
  {
    sourceName: "Carbon Monoxide's Impact on Indoor Air Quality",
    organization: "United States Environmental Protection Agency (US EPA)",
    url: "https://www.epa.gov/indoor-air-quality-iaq/carbon-monoxides-impact-indoor-air-quality",
    scope:
      "Combustion appliance venting requirements, health effects of odorless carbon monoxide, and certified CO alarm (UL 2034 / EN 50291) installation protocols.",
  },
  {
    sourceName: "National Clean Air Programme & Urban Exposure Guidance",
    organization: "Central Pollution Control Board (CPCB), India",
    url: "https://cpcb.nic.in",
    scope:
      "Indian meteorological smog dynamics, surface temperature inversions, diurnal pollution patterns, and national ambient air quality criteria.",
  },
];

/**
 * Air Purifier & Filtration Educational Knowledge Base.
 */
export const AIR_PURIFIER_EDUCATION: AirPurifierEducation = {
  hepaExplanation:
    "True HEPA (High-Efficiency Particulate Air) filters are certified mechanical particulate filters designed to capture at least 99.97% of airborne particles as small as 0.3 microns—including PM2.5, PM10, combustion soot, pet dander, and pollen. CRITICAL SCIENTIFIC DISTINCTION: Standard True HEPA is strictly a physical particle filter; it does NOT remove chemical gases, volatile organic compounds (VOCs), or carbon monoxide. Furthermore, operating an air purifier reduces airborne particulate concentrations but does not make indoor air completely safe or guarantee total protection.",

  cadrAndAchGuide:
    "Clean Air Delivery Rate (CADR) measures the volume of filtered air delivered per minute (typically in CFM, cubic feet per minute; 1 CFM ≈ 1.699 m³/h). Air Changes per Hour (ACH) quantifies how many times the total room air volume is processed every 60 minutes: in Imperial units, ACH = (CADR [CFM] × 60) / Room Volume [cu ft]; in Metric units, ACH = CADR [m³/h] / Room Volume [m³]. For residential sizing during winter smog seasons, targeting 4 to 5 ACH is a practical engineering sizing guideline often used to maintain effective particle clearance, NOT a universal safety threshold. REAL-WORLD PERFORMANCE FACTORS: Rated CADR is tested at maximum/turbo fan speed; operating on low or sleep mode typically reduces clean air output by 50% to 80%. Actual effectiveness also depends on filter loading, purifier placement, room layout, internal airflow obstructions, and building air leakage.",

  filterMaintenanceAndReplacement:
    "Vacuum or wash the mesh pre-filter every 2 to 4 weeks to capture coarse dust and prevent premature loading of the primary filter. Replace True HEPA filters every 6 to 12 months depending on local smog severity and cumulative runtime. Never wash or submerge a standard paper/fiberglass HEPA filter in water, as moisture permanently ruins the microscopic fiber matrix. Always replace filters in an outdoor or well-ventilated area while wearing a well-fitted mask to avoid inhaling dislodged particulates.",

  activatedCarbonCapabilitiesAndLimits:
    "Activated carbon filters utilize porous charcoal granules to adsorb certain gaseous pollutants, volatile organic compounds (VOCs), odors, and nitrogen dioxide (NO2) through physical adsorption. However, activated carbon has strict physical limitations: it CANNOT remove carbon monoxide (CO) or airborne particulates. Moreover, carbon beds saturate over time; once fully saturated, they cease capturing gases and can begin desorbing (re-releasing) trapped odors back into the room if not replaced according to manufacturer guidelines.",

  ozoneGeneratorWarning:
    "CRITICAL HEALTH WARNING: Never purchase or operate ozone-generating air cleaners, ionizers that produce ozone as a byproduct, or 'activated oxygen' machines in occupied spaces. Ozone is a toxic pulmonary irritant that chemically attacks lung tissues, inflames airways, and exacerbates asthma and respiratory distress—even at low concentrations. The US EPA, WHO, and medical authorities strictly advise against ozone generators in residential settings. Certified residential purifiers must produce zero or negligible ozone (UL 867 / UL 2998 standard).",
};

/**
 * Practical, culturally grounded room-by-room protection plans for urban households.
 */
export const ROOM_PROTECTION_GUIDES: RoomProtectionPlan[] = [
  {
    room: "living_room",
    roomName: "Living Room & Entryway",
    commonPollutionSources: [
      "Infiltration of outdoor PM2.5 through balcony doors, exterior windows, and structural leakage",
      "Street dust and settled soot tracked in on footwear and exterior clothing",
      "Burning incense (agarbatti), dhoop, scented candles, or mosquito coils indoors",
      "Dry broom sweeping and aggressive feather dusting that resuspends settled floor particulates into the breathing zone",
    ],
    recommendedActions: [
      "Establish a 'shoes-off' policy at the main entrance with dual doormats (external scraper mat and interior microfiber mat).",
      "Keep balcony doors and exterior windows firmly latched during peak smog hours (especially morning and late evening).",
      "Clean hard flooring using damp microfiber mopping rather than dry broom sweeping to bind fine particulates.",
      "Position an air purifier in a central living location with at least 1–2 feet of unobstructed perimeter airflow away from walls and heavy drapes.",
    ],
    actionsToAvoid: [
      "Avoid burning incense sticks (agarbatti), dhoop cones, or decorative candles in enclosed living spaces.",
      "Avoid dry feather dusting or vigorous broom sweeping that aerosolizes fine settled particulate matter.",
      "Avoid smoking tobacco indoors under any circumstances.",
      "Do not seal the room completely without providing means for air exchange; watch for indoor stuffiness.",
    ],
    ventilationConsiderations: [
      "If outdoor AQI is verified to be clean/satisfactory and temperature permits, use brief cross-ventilation during early afternoon (12:00–16:00 IST) when solar warming breaks shallow thermal inversions.",
      "Avoid opening balcony doors facing busy traffic corridors during morning rush hours.",
      "Do not assume a fixed opening duration is universally safe; adjust based on outdoor conditions and comfort.",
    ],
    filtrationSuggestions: [
      "Operate a central HEPA purifier sized for the living room volume, recognizing that lower fan speeds yield lower effective CADR.",
      "Inspect and vacuum the exterior mesh pre-filter monthly during winter smog season.",
    ],
    maintenanceChecklist: [
      "Wash entryway mats weekly.",
      "Wipe window seals and balcony sills with a damp microfiber cloth to remove infiltrated soot.",
      "Check door bottom gaps and install simple draft excluders or door sweep strips if drafts are felt.",
    ],
  },
  {
    room: "bedroom",
    roomName: "Bedrooms (Rest & Recovery)",
    commonPollutionSources: [
      "Outdoor nocturnal smog infiltration trapped by low overnight boundary layers",
      "Textile dust, fabric lint, and bedding debris resuspended by movement",
      "Overnight carbon dioxide (CO2) accumulation in tightly sealed unventilated rooms with multiple occupants",
      "Unvented room heaters, kerosene stoves, or burning mosquito coils",
    ],
    recommendedActions: [
      "Create a clean air sleeping sanctuary: keep bedroom exterior windows closed during peak nocturnal smog hours.",
      "Run a quiet True HEPA air purifier continuously throughout sleep, positioned 3–5 feet away from the head of the bed with unobstructed airflow.",
      "Wash bed linen, pillowcases, and duvet covers weekly in warm water to reduce lint and dust accumulation.",
      "Maintain a small crack in the bedroom interior door if two or more people share a closed room to prevent excessive CO2 buildup.",
    ],
    actionsToAvoid: [
      "Avoid burning mosquito repellent coils indoors; opt for electrical liquid vaporizers or sealed window mesh nets.",
      "NEVER operate unvented combustion room heaters (kerosene or gas stoves) inside closed bedrooms.",
      "Avoid shaking rugs, duvets, or heavy quilts indoors.",
      "Do not seal the bedroom hermetically; passive interior air volume buffering is necessary for respiration.",
    ],
    ventilationConsiderations: [
      "Keep exterior windows tightly shut from 20:00 to 09:00 IST when winter nocturnal inversions concentrate ground-level smog.",
      "Aerate the room briefly during early afternoon if outdoor air quality is verified to be cleaner.",
    ],
    filtrationSuggestions: [
      "Target an air purifier CADR delivering approximately 4 to 5 air changes per hour (ACH) based on bedroom volume for elevated smog periods.",
      "Turn off uncertified ionizer functions to prevent unintentional ozone production.",
    ],
    maintenanceChecklist: [
      "Vacuum mattress and soft headboards with a HEPA-sealed vacuum or damp-wipe surfaces.",
      "Inspect window perimeter caulking and rubber beading.",
    ],
  },
  {
    room: "kitchen",
    roomName: "Kitchen (Cooking & Combustion Zone)",
    commonPollutionSources: [
      "High-heat oil frying, tadka (tempering spices), sautéing, and deep frying producing substantial short-term particulate spikes (episodic peak PM2.5 concentrations in cooking aerosol studies can reach several hundred µg/m³ near the pan, though these are localized episodic events, not baseline levels)",
      "Combustion gases (nitrogen dioxide, carbon monoxide) from LPG or natural gas stovetops",
      "Charring or burning food and overheating cooking oils beyond their smoke points",
      "Moisture and grease aerosol accumulation promoting grime and mold",
    ],
    recommendedActions: [
      "Always switch on the kitchen exhaust chimney or exhaust fan BEFORE igniting the gas burner, and let it run for 5–10 minutes after cooking ends.",
      "Ensure the kitchen exhaust chimney vents directly to the exterior of the building rather than recirculating fumes back into the kitchen.",
      "Use tight-fitting lids on pots and pans while boiling, simmering, or steaming to trap moisture and cooking aerosols.",
      "Close the interior door between the kitchen and adjacent living/bedroom areas while cooking to isolate cooking fumes.",
      "Install a certified carbon monoxide (CO) alarm (UL 2034 or EN 50291 standard) with electrochemical sensors in the hallway adjacent to the kitchen.",
    ],
    actionsToAvoid: [
      "Never cook at high temperatures without operating an exterior exhaust fan or chimney.",
      "Avoid overheating cooking oils past their smoke point, which rapidly pyrolyzes fats into acrolein and ultrafine particulates.",
      "Never leave open gas burners burning without pots/pans or use stovetops as room space heaters.",
      "Never rely on a living room HEPA purifier inside the kitchen: oil grease droplets will immediately coat and ruin HEPA fibers.",
      "Never rely on smell to detect carbon monoxide: CO is completely odorless, colorless, and tasteless. Fuel odorants detect gas leaks, NOT carbon monoxide.",
    ],
    ventilationConsiderations: [
      "Local exterior exhaust ventilation is mandatory regardless of outdoor air quality: acute cooking emissions pose an immediate toxic hazard if trapped.",
      "If opening kitchen windows for makeup air, ensure windows face an internal courtyard rather than heavy exterior street smog when possible.",
    ],
    filtrationSuggestions: [
      "Do NOT place a portable HEPA air purifier directly in the cooking zone: airborne grease and moisture permanently clog HEPA media.",
      "Keep kitchen exhaust metal baffle/mesh filters thoroughly degreased every 2–4 weeks to maintain rated exhaust airflow.",
    ],
    maintenanceChecklist: [
      "Degrease kitchen chimney baffle filters in hot water with detergent biweekly.",
      "Inspect LPG cylinder regulator, rubber hoses, and connections for gas leaks regularly.",
      "Test certified carbon monoxide alarms monthly using their test buttons.",
    ],
  },
  {
    room: "bathroom",
    roomName: "Bathroom & Utility Area",
    commonPollutionSources: [
      "Excessive humidity and steam promoting fungal mold and mildew growth on tile grout, walls, and ceilings",
      "Combustion emissions and lethal carbon monoxide from unvented or improperly installed gas water heaters (geysers)",
      "Aerosolized chlorine, volatile cleaning solvents, and synthetic chemical air freshener sprays",
      "Stagnant floor drains releasing sewer gases and odors",
    ],
    recommendedActions: [
      "Ensure all fuel-burning water heaters (gas geysers) are installed by certified technicians with a dedicated, exterior-venting flue pipe, or preferably mounted in an open utility balcony outside the bathroom.",
      "Install a certified carbon monoxide (CO) alarm compliant with UL 2034 or EN 50291 standards near combustion appliance locations.",
      "Run the bathroom exhaust fan during showers and for 15–20 minutes afterward to exhaust excess moisture directly to the exterior.",
      "Squeegee wet shower walls and floors after bathing to expedite drying and starve mold spores of moisture.",
      "Use mild, unscented cleaning solutions (such as baking soda and vinegar) rather than strong bleach or harsh solvent sprays.",
    ],
    actionsToAvoid: [
      "CRITICAL LIFE-SAFETY WARNING: NEVER install or operate an unvented gas geyser inside a closed bathroom. An ordinary bathroom exhaust fan DOES NOT compensate for an unvented combustion appliance; combustion rapidly depletes oxygen and generates fatal carbon monoxide levels.",
      "NEVER rely on smell to detect carbon monoxide: CO is completely odorless, colorless, and tasteless. Fuel odorants do NOT detect carbon monoxide.",
      "Avoid synthetic chemical aerosol sprays or plug-in air fresheners that release terpene VOCs into humid air.",
      "Avoid allowing wet towels and bath mats to sit crumpled and damp on the floor.",
    ],
    ventilationConsiderations: [
      "Operate bathroom mechanical exhaust fans frequently to generate negative pressure, drawing damp air out of the home to the exterior.",
      "Keep bathroom doors closed while showering and drying to prevent moisture from elevating humidity throughout the living quarters.",
    ],
    filtrationSuggestions: [
      "Standard portable air purifiers are not suitable for damp, steamy bathrooms due to condensation and electrical risks.",
      "Focus on mechanical moisture exhaust to the building exterior.",
    ],
    maintenanceChecklist: [
      "Inspect ceilings and corners for black mold spots; treat promptly with diluted hydrogen peroxide or vinegar.",
      "Service gas geysers annually by certified professionals to guarantee complete, clean fuel combustion and clear flue pathways.",
      "Test carbon monoxide alarms regularly and replace batteries annually.",
      "Ensure bathroom drain traps maintain water seals to block sewer gas backflow.",
    ],
  },
  {
    room: "study_kids_room",
    roomName: "Study & Children's Room",
    commonPollutionSources: [
      "Infiltration of fine street particulate matter through exterior windows",
      "Chemical off-gassing from new furniture, synthetic carpets, foam mattresses, adhesives, and paints (formaldehyde and VOCs)",
      "Printer toner dust and electronic component heating emissions",
      "Dust mite allergens in soft toys, curtains, and floor carpets",
    ],
    recommendedActions: [
      "Prioritize clean air delivery: children breathe more air per kilogram of body weight than adults, making them especially vulnerable to particulate pollution.",
      "Operate a certified True HEPA air purifier during study and sleep hours with child-lock controls enabled.",
      "Replace heavy fabric floor carpeting with smooth, easily mopped flooring (hardwood, tiles, or washable low-pile mats).",
      "Damp-wipe desks, bookshelves, and electronic surfaces weekly with a microfiber cloth.",
    ],
    actionsToAvoid: [
      "Avoid burning mosquito repellent coils, vaporizers, or incense near study desks or cribs.",
      "Avoid introducing newly painted or heavily off-gassing pressed-wood furniture into closed children's bedrooms without a pre-airing period.",
      "Avoid operating laser printers directly beside a study desk in an unventilated room.",
      "Never use ionizers or purifiers that generate ozone as a byproduct.",
    ],
    ventilationConsiderations: [
      "Keep windows securely closed during high-pollution alert days.",
      "Aerate the room during clean outdoor weather windows (typically early afternoon in non-smog seasons).",
      "Ensure passive air exchange through a cracked interior door when purifiers are running in closed rooms to avoid CO2 accumulation.",
    ],
    filtrationSuggestions: [
      "Size the air purifier for approximately 4 to 5 ACH based on room volume, noting that quiet sleep/low fan speeds deliver reduced CADR.",
      "Ensure the purifier emits zero ozone and is certified under UL 867 / UL 2998 standards.",
    ],
    maintenanceChecklist: [
      "Wash children's soft toys and study curtains regularly in warm water.",
      "Wipe study window ledges and desk surfaces with damp microfiber cloths.",
      "Inspect purifier pre-filters every two to four weeks.",
    ],
  },
];
