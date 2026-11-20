import {
  RoomProtectionPlan,
  AirPurifierEducation,
  ScientificAttribution,
} from "@/types/indoor-air";

/**
 * Authoritative scientific sources and citations with active references.
 */
export const SCIENTIFIC_ATTRIBUTIONS: ScientificAttribution[] = [
  {
    sourceName: "Household Air Pollution and Health Guidelines",
    organization: "World Health Organization (WHO)",
    url: "https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health",
    scope:
      "Global recommendations on clean cooking fuels, unvented combustion risks, and household particulate exposure.",
  },
  {
    sourceName: "Indoor Air Quality in Homes Guide",
    organization: "United States Environmental Protection Agency (US EPA)",
    url: "https://www.epa.gov/indoor-air-quality-iaq",
    scope:
      "Guidelines on source control, local exhaust ventilation, moisture/mold control, and air exchange.",
  },
  {
    sourceName: "Air Cleaners and Air Filters in the Home",
    organization: "United States Environmental Protection Agency (US EPA)",
    url: "https://www.epa.gov/indoor-air-quality-iaq/air-cleaners-and-air-filters-home",
    scope:
      "HEPA standards, CADR, ACH requirements, activated carbon limits, and explicit warnings against ozone generators.",
  },
  {
    sourceName: "National Clean Air Programme & Urban Exposure Guidance",
    organization: "Central Pollution Control Board (CPCB), India",
    url: "https://cpcb.nic.in",
    scope:
      "Indian meteorological smog patterns, thermal inversions, and local residential exposure mitigation protocols.",
  },
];

/**
 * Air Purifier & Filtration Educational Knowledge Base.
 */
export const AIR_PURIFIER_EDUCATION: AirPurifierEducation = {
  hepaExplanation:
    "True HEPA (High-Efficiency Particulate Air) filters are certified mechanical filters designed to capture at least 99.97% of airborne particles as small as 0.3 microns, including PM2.5, PM10, fine soot, pet dander, and pollen. Important: A standard HEPA filter is a physical particle filter; it does NOT remove chemical gases, volatile organic compounds (VOCs), or carbon monoxide.",

  cadrAndAchGuide:
    "CADR (Clean Air Delivery Rate) measures the cubic feet of clean air delivered per minute (smoke, pollen, dust). For effective protection, choose an air purifier with a CADR rated for at least two-thirds of your room's floor area. Air Changes per Hour (ACH) measures how many times the entire room volume is filtered every 60 minutes; for high-smog periods and vulnerable family members, 4 to 5 ACH is recommended.",

  filterMaintenanceAndReplacement:
    "Vacuum or wash washable mesh pre-filters every 2 to 4 weeks to prevent coarse dust from prematurely clogging the main filter. Replace true HEPA filters every 6 to 12 months depending on ambient winter smog severity and operating hours. Never wash or wet a standard paper-based HEPA filter, as moisture destroys its microscopic fiber matrix.",

  activatedCarbonCapabilitiesAndLimits:
    "Activated carbon filters use porous charcoal granules to adsorb certain chemical odors, nitrogen dioxide (NO2), and volatile organic compounds (VOCs) that pass through mechanical HEPA fibers. However, carbon beds saturate over time and can release trapped gases if not replaced periodically. Carbon filters cannot remove carbon monoxide or particulate matter.",

  ozoneGeneratorWarning:
    "CRITICAL HEALTH WARNING: Never purchase or operate ozone-generating air cleaners, ionizers that produce ozone as a byproduct, or 'activated oxygen' machines in occupied spaces. Ozone is a potent pulmonary irritant that chemically attacks lung tissues, inflames airways, and exacerbates asthma and respiratory distress—even at low concentrations. The US EPA and medical authorities strictly advise against ozone generators in residential settings.",
};

/**
 * Practical, culturally grounded room-by-room protection plans for Indian households.
 */
export const ROOM_PROTECTION_GUIDES: RoomProtectionPlan[] = [
  {
    room: "living_room",
    roomName: "Living Room & Entryway",
    commonPollutionSources: [
      "Infiltration of outdoor PM2.5 through balcony doors and windows",
      "Street dust tracked in on footwear and exterior clothing",
      "Burning incense (agarbatti), dhoop, scented candles, or mosquito coils",
      "Dry dusting and aggressive dry broom sweeping that resuspends settled dust",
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
    ],
    ventilationConsiderations: [
      "If outdoor AQI is moderate/satisfactory and temperature permits, use brief cross-ventilation during early afternoon (12:00–16:00) when solar warming breaks shallow thermal inversions.",
      "Avoid opening balcony doors facing busy traffic corridors during morning rush hours.",
    ],
    filtrationSuggestions: [
      "Operate a central HEPA purifier on medium/high speed during family gatherings and evening hours.",
      "Inspect and clean the exterior pre-filter screen monthly during winter smog season.",
    ],
    maintenanceChecklist: [
      "Wash entryway mats weekly.",
      "Wipe window seals with a damp microfiber cloth to remove infiltrated soot.",
      "Check door bottom gaps and install simple draft excluders/door sweep strips if drafty.",
    ],
  },
  {
    room: "bedroom",
    roomName: "Bedrooms (Rest & Recovery)",
    commonPollutionSources: [
      "Outdoor nocturnal smog infiltration trapped by low overnight boundary layers",
      "Textile dust, fabric lint, and bedding debris",
      "Overnight carbon dioxide (CO2) accumulation in tightly sealed unventilated rooms",
      "Unvented room heaters, kerosene coils, or mosquito repellents",
    ],
    recommendedActions: [
      "Create a clean air sleeping sanctuary: keep bedroom doors and windows closed during the night.",
      "Run a quiet HEPA air purifier continuously throughout sleep on low or sleep mode (positioned 3–5 feet away from the bed).",
      "Wash bed linen, pillowcases, and duvet covers weekly in warm water to reduce lint and particulate accumulation.",
      "Maintain a small crack in the bedroom interior door if two or more people share a sealed room to prevent excessive CO2 buildup.",
    ],
    actionsToAvoid: [
      "Avoid burning mosquito repellent coils indoors; opt for electrical liquid vaporizers or sealed window mesh nets.",
      "Avoid unvented combustion room heaters (kerosene or gas stoves) inside closed bedrooms.",
      "Avoid shaking rugs, duvets, or heavy quilts indoors.",
    ],
    ventilationConsiderations: [
      "Keep exterior windows tightly shut from 20:00 to 09:00 IST when winter nocturnal inversions concentrate ground-level smog.",
      "Aerate the room briefly during early afternoon if outdoor air quality is cleaner.",
    ],
    filtrationSuggestions: [
      "Ensure bedroom air purifier CADR delivers at least 4 air changes per hour (ACH) based on bedroom volume.",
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
      "High-heat oil frying, tadka, sautéing, and deep frying generating ultra-fine particulate spikes (PM2.5 up to 500+ µg/m³ locally)",
      "Combustion gases (NO2, CO) from LPG or natural gas stovetops",
      "Charring or burning food and overheating cooking oils beyond their smoke points",
      "Mold and moisture accumulation around sink and water storage areas",
    ],
    recommendedActions: [
      "Always switch on the kitchen exhaust chimney or exhaust fan BEFORE igniting the gas burner, and let it run for 5–10 minutes after cooking ends.",
      "Use tight-fitting lids on pots and pans while boiling, simmering, or steaming to trap moisture and cooking aerosols.",
      "Close the interior door between the kitchen and adjacent living/bedroom areas while cooking to prevent kitchen smog from permeating the entire house.",
      "Ensure exhaust fan or chimney vents directly to the exterior of the building rather than recirculating within the kitchen.",
    ],
    actionsToAvoid: [
      "Never cook at high temperatures with unvented kitchens without opening an exterior exhaust.",
      "Avoid overheating edible oils past their smoke point, which rapidly pyrolyzes fats into acrolein and ultrafine particulates.",
      "Avoid leaving open gas burners burning without pots/pans or using stovetops as room space heaters.",
    ],
    ventilationConsiderations: [
      "Local exhaust ventilation is mandatory regardless of outdoor air quality: acute cooking emissions pose an immediate toxic hazard if trapped.",
      "If opening kitchen windows for makeup air, ensure windows face an internal courtyard rather than heavy exterior street smog when possible.",
    ],
    filtrationSuggestions: [
      "Do NOT place a living-room HEPA air purifier directly inside the kitchen: oil grease droplets will immediately coat and ruin expensive HEPA microfibers.",
      "Keep kitchen exhaust metal baffle/mesh filters thoroughly degreased every 2–4 weeks.",
    ],
    maintenanceChecklist: [
      "Degrease kitchen chimney baffle filters in hot water with detergent biweekly.",
      "Ensure LPG cylinder regulator and rubber hoses have zero gas leakage.",
      "Install a certified carbon monoxide (CO) detector near the kitchen or central hallway.",
    ],
  },
  {
    room: "bathroom",
    roomName: "Bathroom & Utility Area",
    commonPollutionSources: [
      "Excessive humidity and steam promoting fungal mold and mildew growth on tile grout and ceilings",
      "Aerosolized chlorine, volatile cleaning solvents, and synthetic air freshener sprays",
      "Combustion emissions from instantaneous gas geysers installed inside unvented bathrooms",
      "Stagnant drains releasing sewer gases and odors",
    ],
    recommendedActions: [
      "Run the bathroom exhaust fan during showers and for 15–20 minutes afterward to exhaust excess moisture to the exterior.",
      "Squeegee wet shower walls and floors after bathing to expedite drying and starve mold spores of moisture.",
      "Use mild, unscented cleaning solutions (such as baking soda and vinegar) rather than strong bleach or harsh solvent sprays.",
      "Ensure gas water heaters (geysers) have an exterior flue pipe that safely vents carbon monoxide and combustion gases outside.",
    ],
    actionsToAvoid: [
      "NEVER operate an unvented gas geyser inside a closed bathroom: this is a leading cause of fatal carbon monoxide poisoning in urban residences.",
      "Avoid synthetic chemical aerosol sprays or plug-in air fresheners that release terpene VOCs into humid air.",
      "Avoid allowing wet towels and bath mats to sit crumpled and damp on the floor.",
    ],
    ventilationConsiderations: [
      "Operate bathroom mechanical exhaust fans frequently to generate negative pressure, drawing damp air out of the home.",
      "Keep bathroom doors closed while showering and drying to prevent moisture from elevating humidity throughout the home.",
    ],
    filtrationSuggestions: [
      "Standard air purifiers are not suitable for damp, steamy bathrooms due to condensation risks.",
      "Focus on mechanical exhaust ventilation and moisture extraction.",
    ],
    maintenanceChecklist: [
      "Inspect ceilings and corners for black mold spots; treat promptly with diluted hydrogen peroxide or vinegar.",
      "Service gas geyser burners annually to guarantee complete, clean fuel combustion.",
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
      "Excessive dust mites in soft toys, curtains, and floor carpets",
    ],
    recommendedActions: [
      "Prioritize clean air delivery: children breathe more air per kilogram of body weight than adults, making them especially vulnerable to PM2.5.",
      "Operate a true HEPA air purifier during study and playtime with child-lock controls enabled.",
      "Replace heavy fabric floor carpeting with smooth, easily mopped flooring (hardwood, tiles, or washable low-pile mats).",
      "Damp-wipe desks, bookshelves, and electronic surfaces weekly with a microfiber cloth.",
    ],
    actionsToAvoid: [
      "Avoid burning mosquito repellent coils, vaporizers, or incense near study desks or cribs.",
      "Avoid introducing newly painted or heavily off-gassing pressed-wood furniture into closed children's bedrooms without a pre-airing period.",
      "Avoid operating laser printers directly beside a study desk in an unventilated room.",
    ],
    ventilationConsiderations: [
      "Keep windows securely closed during high-pollution alert days.",
      "Aerate room during clean outdoor weather windows (typically early afternoon in non-smog seasons).",
    ],
    filtrationSuggestions: [
      "Use a true HEPA purifier sized for at least 5 ACH (Air Changes per Hour).",
      "Ensure the purifier emits zero ozone and does not utilize uncertified electrostatic precipitation.",
    ],
    maintenanceChecklist: [
      "Wash children's soft toys and study curtains regularly in warm water.",
      "Wipe study window ledges and desk surfaces with damp microfiber cloths.",
      "Inspect purifier pre-filters every two weeks.",
    ],
  },
];

