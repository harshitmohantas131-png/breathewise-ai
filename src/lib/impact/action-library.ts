/**
 * BreatheWiseAI — Sustainable Action Library
 *
 * A catalog of practical, accessible eco-actions across Transportation,
 * Household Energy, Waste Reduction, and Daily Lifestyle.
 *
 * SCIENTIFIC INTEGRITY & DESIGN PRINCIPLES:
 * 1. Practical steps with clear effort badges (low, medium, high).
 * 2. Grounded in peer-reviewed and Indian institutional research (BEE, CEA, ARAI, TERI, US EPA).
 * 3. Distinguishes quantitative calculable impacts from qualitative environmental practices.
 * 4. Transparent assumptions and citations for every recommendation.
 */

import { FACTOR_SOURCES } from "@/lib/impact/factor-registry";
import { ActionCategory, SustainableAction } from "@/types/sustainable-impact";

export const SUSTAINABLE_ACTION_LIBRARY: SustainableAction[] = [
  // ==========================================================================
  // Transportation Actions
  // ==========================================================================
  {
    id: "transit_metro_commute",
    category: "transportation",
    title: "Switch Daily Commute to Electric Metro Rail",
    description:
      "Opt for electrified rapid transit over single-occupancy petrol car commutes to slash personal carbon intensity and reduce urban traffic gridlock.",
    practicalSteps: [
      "Check the nearest metro station and feeder bus/e-rickshaw connectivity.",
      "Use contactless smart cards or mobile ticketing to bypass queues.",
      "Adopt a hybrid commute: take the metro on 2 to 3 weekdays to start.",
    ],
    environmentalRationale:
      "Electric metro rail emits ~18 g CO2 per passenger-km compared to ~142 g CO2 per passenger-km for solo petrol cars, saving >87% of commute operational emissions per kilometer.",
    effortLevel: "medium",
    assumptions: [
      "Average daily one-way commute of 15 km.",
      "Electrified rolling stock drawing traction power evaluated at CEA Version 22.0 national grid weighted average factor (0.675 kg CO2/kWh for FY 2025–26).",
      "Functional unit: passenger-km (p-km).",
      "Gas basis: CO2.",
    ],
    hasCalculableImpact: true,
    calculationType: "transportation",
    defaultParams: {
      baselineMode: "petrol_car",
      alternativeMode: "metro_transit",
      defaultDistanceKm: 15,
    },
    sourceReferences: [
      FACTOR_SOURCES.DMRC_TERI_2023,
      FACTOR_SOURCES.ARAI_TERI_2022,
      FACTOR_SOURCES.CEA_2026,
    ],
  },
  {
    id: "transit_active_mobility",
    category: "transportation",
    title: "Walk or Bicycle for Short Local Trips (< 3 km)",
    description:
      "Replace short combustion-vehicle trips to grocery stores, markets, and neighborhood centers with active pedestrian or bicycle mobility.",
    practicalSteps: [
      "Keep a bicycle serviced with functional reflectors and a secure lock.",
      "Select residential side-streets or segregated footpaths away from major arterial traffic.",
      "Check BreatheWise live AQI: walk or cycle only when outdoor air quality is within moderate levels.",
    ],
    environmentalRationale:
      "Short trips under 3 km suffer from 'cold engine starts' where catalytic converters run sub-optimally, producing disproportionately high particulate and CO2 emissions.",
    effortLevel: "low",
    assumptions: [
      "Trip distance between 1 and 3 km.",
      "Direct operational tailpipe emissions for walking and cycling are 0 g CO2/km.",
      "CRITICAL SCIENTIFIC QUALIFICATION: Active mobility has zero direct operational tailpipe emissions, but does not have zero lifecycle emissions (bicycle manufacturing, maintenance, and dietary caloric replenishment produce lifecycle greenhouse gases).",
    ],
    hasCalculableImpact: true,
    calculationType: "transportation",
    defaultParams: {
      baselineMode: "petrol_car",
      alternativeMode: "active_mobility",
      defaultDistanceKm: 2.5,
    },
    sourceReferences: [FACTOR_SOURCES.ARAI_TERI_2022],
  },
  {
    id: "transit_carpool_rideshare",
    category: "transportation",
    title: "Carpool or Share Office Rides with Colleagues",
    description:
      "Consolidate daily office commutes by sharing rides with coworkers or neighbors travelling along the same highway or arterial corridor.",
    practicalSteps: [
      "Coordinate with colleagues living along your daily commute route.",
      "Set up a shared weekly driving schedule or contribute to fuel costs.",
      "Utilize office carpool groups or verified corporate transit channels.",
    ],
    environmentalRationale:
      "Doubling vehicle occupancy from 1 to 2 commuters cuts per-capita vehicular emissions by 50% from 142 g CO2/km to 71 g CO2/p-km for every shared kilometer.",
    effortLevel: "medium",
    assumptions: [
      "Average passenger vehicle occupancy increases from 1 to 2 persons.",
      "Petrol compact car baseline (142 g CO2/km).",
      "Functional unit: passenger-km (p-km).",
      "Gas basis: CO2.",
    ],
    hasCalculableImpact: true,
    calculationType: "transportation",
    defaultParams: {
      baselineMode: "petrol_car",
      alternativeMode: "carpool_2p",
      defaultDistanceKm: 18,
    },
    sourceReferences: [FACTOR_SOURCES.ARAI_TERI_2022],
  },
  {
    id: "transit_anti_idling",
    category: "transportation",
    title: "Cut Engine Idling at Traffic Signals & Crossings",
    description:
      "Turn off internal combustion engines at railway crossings, red lights lasting over 20 seconds, and when waiting for passengers.",
    practicalSteps: [
      "Switch off ignition when traffic signals display a countdown timer exceeding 20 seconds.",
      "Avoid idling with the engine running in parking lots or residential driveways.",
      "Keep vehicle starting systems and battery maintained for smooth restarts.",
    ],
    environmentalRationale:
      "Idling engines consume fuel at zero kilometers per hour, generating concentrated ground-level toxic exhaust, VOCs, and carbon emissions in breathing zones.",
    effortLevel: "low",
    assumptions: [
      "Idling an idling passenger car consumes ~0.6–0.8 liters of fuel per hour.",
    ],
    hasCalculableImpact: false,
    calculationType: "qualitative",
    sourceReferences: [FACTOR_SOURCES.ARAI_TERI_2022],
  },
  {
    id: "transit_remote_work",
    category: "transportation",
    title: "Telecommute or Work Remotely (1–2 Days/Week)",
    description:
      "Eliminate physical commute journeys by working from home where organizational policy permits.",
    practicalSteps: [
      "Coordinate remote work schedule with your team and manager.",
      "Consolidate deep-focus tasks on remote workdays.",
      "Avoid unnecessary vehicular errand trips during work hours.",
    ],
    environmentalRationale:
      "Avoids 100% of physical vehicular commute tailpipe emissions for the round-trip distance.",
    effortLevel: "low",
    assumptions: [
      "Avoided commuter vehicular travel emissions only (not universally zero emissions; excludes incremental residential home energy or heating/cooling unless separately accounted for).",
      "Functional unit: passenger-km (p-km).",
      "Gas basis: CO2.",
    ],
    hasCalculableImpact: true,
    calculationType: "transportation",
    defaultParams: {
      baselineMode: "petrol_car",
      alternativeMode: "remote_work",
      defaultDistanceKm: 15,
    },
    sourceReferences: [FACTOR_SOURCES.ARAI_TERI_2022],
  },

  // ==========================================================================
  // Household Energy Actions
  // ==========================================================================
  {
    id: "energy_ac_temperature_setpoint",
    category: "household_energy",
    title: "Set Room AC Thermostat to 24°C or Higher",
    description:
      "Adjust air conditioner temperature from standard 20°C/21°C to the BEE-recommended 24°C–26°C comfort zone, combined with ceiling fan circulation.",
    practicalSteps: [
      "Program your AC thermostat default to 24°C.",
      "Run a ceiling fan at low-to-medium speed to enhance convective cooling.",
      "Clean air conditioner filters fortnightly to maintain optimum airflow.",
    ],
    environmentalRationale:
      "Bureau of Energy Efficiency (BEE) data indicates each 1°C increase in AC setpoint saves an estimated ~6% compressor electricity as an engineering guideline. Actual savings depend on outdoor weather, room volume, building envelope insulation, and inverter modulation.",
    effortLevel: "low",
    assumptions: [
      "1.5-ton 3-star split AC operating 8 hours per day in summer.",
      "Electricity reduction of ~1.2 to 2.4 kWh per day (confirmed monthly savings vary by room insulation and ambient conditions).",
      "Indian grid factor: 0.675 kg CO2/kWh (CEA Version 22.0 Generation-Weighted Average Grid Emission Rate including RES, FY 2025–26; excludes T&D losses).",
    ],
    hasCalculableImpact: true,
    calculationType: "electricity",
    defaultParams: {
      defaultKwhSaved: 45, // ~1.5 kWh/day over 30 days
    },
    sourceReferences: [FACTOR_SOURCES.BEE_2023, FACTOR_SOURCES.CEA_2026],
  },
  {
    id: "energy_led_retrofit",
    category: "household_energy",
    title: "Retrofit Lighting with BEE 5-Star LEDs",
    description:
      "Replace legacy incandescent or compact fluorescent lamps (CFLs) with high-efficiency 9W BEE 5-star certified LED lamps.",
    practicalSteps: [
      "Audit high-usage living room, kitchen, and exterior fixtures.",
      "Replace 60W/100W incandescent or 28W CFL bulbs with 9W/12W warm LEDs.",
      "Choose BEE-star labeled fixtures with power factor > 0.9.",
    ],
    environmentalRationale:
      "A 9W LED provides equivalent luminous flux to a 60W incandescent lamp, delivering a transparent 51W power reduction (85% reduction) per operating fixture.",
    effortLevel: "low",
    assumptions: [
      "Transparent engineering formula: (60W - 9W) * hours/day * days/month * lamps / 1000 W/kW.",
      "5 lamps operated 5 hours per day saves ~0.255 kWh/day (~38 kWh/month; ~20 kWh/month for 3 fixtures).",
      "Indian grid factor: 0.675 kg CO2/kWh (CEA Version 22.0 Generation-Weighted Average Grid Emission Rate including RES, FY 2025–26; excludes T&D losses).",
    ],
    hasCalculableImpact: true,
    calculationType: "electricity",
    defaultParams: {
      defaultKwhSaved: 20, // ~20 kWh monthly
    },
    sourceReferences: [FACTOR_SOURCES.UJALA_BEE_2023, FACTOR_SOURCES.CEA_2026],
  },
  {
    id: "energy_standby_power_cut",
    category: "household_energy",
    title: "Eliminate Phantom & Standby Power Loads",
    description:
      "Unplug or switch off power strips for entertainment centers, microwave displays, game consoles, and phone chargers when not in active use.",
    practicalSteps: [
      "Connect entertainment consoles and TV boxes to a master switched power strip.",
      "Turn off the power strip when retiring at night or leaving for work.",
      "Unplug phone, laptop, and tool chargers once batteries reach 100%.",
    ],
    environmentalRationale:
      "Standby power accounts for 5% to 10% of residential electricity consumption in urban homes without delivering active utility.",
    effortLevel: "low",
    assumptions: [
      "Average household phantom load of 15W to 30W continuous.",
      "Saves ~0.3–0.5 kWh per day.",
    ],
    hasCalculableImpact: true,
    calculationType: "electricity",
    defaultParams: {
      defaultKwhSaved: 12, // ~12 kWh monthly
    },
    sourceReferences: [FACTOR_SOURCES.CEA_2026, FACTOR_SOURCES.BEE_2023],
  },
  {
    id: "energy_appliance_efficiency",
    category: "household_energy",
    title: "Prioritize BEE 5-Star Appliances for Next Upgrade",
    description:
      "Ensure major household replacements (refrigerators, washing machines, fans, water heaters) carry the highest Bureau of Energy Efficiency star rating.",
    practicalSteps: [
      "Consult the official BEE India mobile app or label registry before purchase.",
      "Look for brushless DC (BLDC) motor technology in ceiling fans.",
      "Select inverter-compressor models for refrigerators and heat-pump geysers.",
    ],
    environmentalRationale:
      "A 5-star refrigerator consumes up to 40% less annual electricity than a 1-star model of identical volume.",
    effortLevel: "high",
    assumptions: [
      "Long-term appliance replacement cycle.",
      "Saves between 150 and 300 kWh annually.",
    ],
    hasCalculableImpact: false,
    calculationType: "qualitative",
    sourceReferences: [FACTOR_SOURCES.BEE_2023],
  },

  // ==========================================================================
  // Waste Reduction Actions
  // ==========================================================================
  {
    id: "waste_reusable_water_bottle",
    category: "waste_reduction",
    title: "Carry a Durable Reusable Stainless Steel Water Bottle",
    description:
      "Carry a reusable bottle on daily commutes and workouts to eliminate single-use disposable PET bottled water purchases.",
    practicalSteps: [
      "Keep a clean stainless steel or BPA-free bottle in your daily backpack.",
      "Refill at verified RO water points at offices, metro stations, and gyms.",
      "Clean thoroughly with warm soapy water and a bottle brush daily.",
    ],
    environmentalRationale:
      "An illustrative 18.5g 500ml single-use PET bottle represents ~0.044 kg CO2e in avoided raw-material acquisition and manufacturing emissions based on US EPA WARM v15 (-2.17 MTCO2E/ton = 2.392 kg CO2e/kg PET resin). This metric evaluates avoided plastic resin production (does not add avoided landfill or combustion credits); product-specific container conversion emissions (such as bottle stretch blow-molding) are not separately quantified.",
    effortLevel: "low",
    assumptions: [
      "Avoids ~20 single-use bottles per month for an active urban commuter.",
      "Based on US EPA WARM v15 packaging source reduction factor for PET resin (avoided raw-material acquisition and manufacturing emissions: 0.0185 kg * 2.392 kg CO2e/kg = 0.044 kg CO2e/bottle; does not include avoided landfill or combustion credits).",
      "Illustrative item mass assumption: 18.5g is an independently selected illustrative project benchmark for a single-serve 500ml PET bottle (not established or certified by US EPA or Beverage Marketing Corporation; commercial bottle weights vary widely from 9g to 24g+).",
      "Product conversion limitation: the selected EPA WARM factor quantifies avoided resin raw material acquisition and manufacturing emissions; product-specific container conversion emissions (such as bottle stretch blow-molding) are not separately quantified.",
      "CRITICAL REUSABLE PRODUCT QUALIFICATION: A durable reusable bottle (stainless steel or glass) carries an embodied manufacturing footprint and ongoing washing demands. Genuine net greenhouse gas reductions require routine, persistent daily reuse over disposable PET bottles rather than any single universal break-even threshold.",
      "Geographic limitation: US EPA WARM is a US-centric model and does not represent an India-specific factor.",
    ],
    hasCalculableImpact: true,
    calculationType: "waste",
    defaultParams: {
      defaultItemsSaved: 20,
    },
    sourceReferences: [FACTOR_SOURCES.EPA_WARM_2023],
  },
  {
    id: "waste_reusable_shopping_bag",
    category: "waste_reduction",
    title: "Bring Reusable Cotton/Jute Tote Bags for Shopping",
    description:
      "Keep durable foldable bags in your vehicle or backpack to refuse single-use plastic carry bags at grocery stores, pharmacies, and vendors.",
    practicalSteps: [
      "Stash 2-3 compact foldable cloth bags in your commuter bag and two in your glovebox.",
      "Politely decline plastic carry bags before the cashier rings items.",
      "Wash fabric bags periodically for hygienic produce carrying.",
    ],
    environmentalRationale:
      "Single-use 15-micron HDPE carry bags choke urban storm drains, persist in waterways, and represent ~0.009 kg CO2e each in avoided raw-material acquisition and manufacturing emissions for an illustrative 5.5g bag based on US EPA WARM v15 current mix (-1.42 MTCO2E/ton). Does not include avoided landfill or combustion credits; product-specific film extrusion and bag converting emissions are not separately quantified.",
    effortLevel: "low",
    assumptions: [
      "Avoids ~15 plastic carry bags per month.",
      "Based on US EPA WARM v15 packaging source reduction factor for current mix HDPE (avoided raw-material acquisition and manufacturing emissions: 0.0055 kg * 1.565 kg CO2e/kg = 0.0086 kg CO2e/bag rounded to 0.009 kg CO2e; does not include avoided landfill or combustion credits).",
      "Illustrative item mass assumption: 5.5g is an independently selected illustrative project benchmark for a thin HDPE carry bag without external verification (the 2018 Danish EPA study evaluates LDPE bags at 17.9g–29g and does not report a 5.5g HDPE bag; commercial bag weights vary widely from 4.5g to 15g+).",
      "Product conversion limitation: the selected EPA WARM factor quantifies avoided resin raw material acquisition and manufacturing emissions; product-specific bag converting and film extrusion emissions are not separately quantified.",
      "CRITICAL REUSABLE TOTE QUALIFICATION: A reusable cotton or jute tote bag requires significant agricultural, water, and manufacturing energy inputs and regular laundering. Reusable bags must be used consistently across their lifespan rather than stockpiled to achieve net greenhouse gas reductions compared to thin HDPE film.",
      "Geographic limitation: US EPA WARM is a US-centric model and does not represent an India-specific factor.",
    ],
    hasCalculableImpact: true,
    calculationType: "waste",
    defaultParams: {
      defaultItemsSaved: 15,
    },
    sourceReferences: [
      FACTOR_SOURCES.UNEP_LCA_2022,
      FACTOR_SOURCES.EPA_WARM_2023,
    ],
  },
  {
    id: "waste_food_waste_prevention",
    category: "waste_reduction",
    title: "Meal Planning & Household Food Waste Minimization",
    description:
      "Plan weekly household meals, rotate refrigerator perishables (first-in, first-out), and preserve leftovers to stop food degradation in landfills.",
    practicalSteps: [
      "Draft a weekly dinner menu and grocery checklist before visiting the supermarket.",
      "Store green herbs and vegetables in breathable produce containers.",
      "Repurpose dinner leftovers for lunchtime meals.",
    ],
    environmentalRationale:
      "Decomposing food in anaerobic municipal landfills produces methane (CH4), a potent short-lived greenhouse gas with 28 times the 100-year warming potential of CO2.",
    effortLevel: "medium",
    assumptions: [
      "Household organic food diversion prevents unmanaged landfill methane formation.",
    ],
    hasCalculableImpact: false,
    calculationType: "qualitative",
    sourceReferences: [FACTOR_SOURCES.EPA_WARM_2023],
  },
  {
    id: "waste_organic_composting",
    category: "waste_reduction",
    title: "Decentralized Kitchen Waste Composting",
    description:
      "Compost fruit peels, vegetable ends, and tea grounds using an indoor airtight bokashi bucket or aerated terrace composter.",
    practicalSteps: [
      "Set up a covered terracotta khamba or bokashi bin with microbial bran.",
      "Layer brown carbon materials (dry leaves, shredded cardboard) with green kitchen scraps.",
      "Use mature compost to nourish balcony potted plants and community gardens.",
    ],
    environmentalRationale:
      "Aerobic composting digests organic material with oxygen, preventing the anaerobic methane generation that occurs when organic waste is dumped in open landfills.",
    effortLevel: "medium",
    assumptions: [
      "No universal residential methane capture factor is applicable without physical monitoring; presented as an ecological best practice.",
    ],
    hasCalculableImpact: false,
    calculationType: "qualitative",
    sourceReferences: [FACTOR_SOURCES.EPA_WARM_2023],
  },

  // ==========================================================================
  // Daily Lifestyle Actions
  // ==========================================================================
  {
    id: "lifestyle_errand_consolidation",
    category: "daily_lifestyle",
    title: "Trip Chaining & Errand Consolidation",
    description:
      "Group multiple outdoor appointments, school runs, and grocery visits into a single continuous loop rather than multiple fragmented short trips.",
    practicalSteps: [
      "Plan outdoor errands on a weekly calendar checklist.",
      "Map errands sequentially along a single logical geographical loop.",
      "Perform errands along your existing evening commute return route.",
    ],
    environmentalRationale:
      "A warm vehicle engine running a consolidated 10 km loop produces significantly fewer tailpipe particulates and carbon emissions than three separate 3 km cold-start trips.",
    effortLevel: "low",
    assumptions: [
      "Eliminates 1–2 cold start journeys per week.",
    ],
    hasCalculableImpact: false,
    calculationType: "qualitative",
    sourceReferences: [FACTOR_SOURCES.ARAI_TERI_2022],
  },
  {
    id: "lifestyle_air_drying_clothes",
    category: "daily_lifestyle",
    title: "Air-Dry Laundry Using Solar Energy & Balcony Racks",
    description:
      "Dry washed garments naturally on outdoor balcony clotheslines or indoor folding racks rather than running electric clothes dryer cycles.",
    practicalSteps: [
      "Install a ceiling-mounted pulley clothes drying rack on a covered balcony.",
      "Take advantage of warm afternoon solar warmth and ambient air currents.",
      "Reserve electric tumble dryers strictly for continuous monsoon emergency use.",
    ],
    environmentalRationale:
      "Electric tumble dryers consume 2 to 4 kWh per load. Air-drying eliminates 100% of this energy demand using free solar and convective thermal energy.",
    effortLevel: "low",
    assumptions: [
      "Indian households predominantly practice natural air drying.",
    ],
    hasCalculableImpact: true,
    calculationType: "electricity",
    defaultParams: {
      defaultKwhSaved: 25, // ~25 kWh monthly if displacing an electric dryer
    },
    sourceReferences: [FACTOR_SOURCES.BEE_2023, FACTOR_SOURCES.CEA_2026],
  },
  {
    id: "lifestyle_sustainable_diet",
    category: "daily_lifestyle",
    title: "Incorporate Seasonal & Plant-Forward Meals",
    description:
      "Prioritize regional seasonal legumes, whole grains, and fresh local produce over energy-intensive ultra-processed or long-distance imported foodstuffs.",
    practicalSteps: [
      "Shop at local weekly farmers' markets (mandi) for in-season regional vegetables.",
      "Base main dishes on lentils (dal), chickpeas, millets (ragi, jowar), and seasonal greens.",
      "Reduce consumption of air-freighted out-of-season produce and packaged snacks.",
    ],
    environmentalRationale:
      "Plant-rich diets require significantly less land, water, and synthetic fossil-fertilizer inputs while reducing cold-chain logistical footprints.",
    effortLevel: "medium",
    assumptions: [
      "Qualitative dietary shift; individual emission savings vary widely by culinary practice.",
    ],
    hasCalculableImpact: false,
    calculationType: "qualitative",
    sourceReferences: [FACTOR_SOURCES.UNEP_LCA_2022],
  },
];

/**
 * Retrieves a single action by unique ID.
 */
export function getActionById(id: string): SustainableAction | null {
  return SUSTAINABLE_ACTION_LIBRARY.find((a) => a.id === id) || null;
}

/**
 * Retrieves all actions matching a specific category.
 */
export function getActionsByCategory(category: ActionCategory): SustainableAction[] {
  return SUSTAINABLE_ACTION_LIBRARY.filter((a) => a.category === category);
}

/**
 * Returns the complete action library.
 */
export function getAllActions(): SustainableAction[] {
  return [...SUSTAINABLE_ACTION_LIBRARY];
}
