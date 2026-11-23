/**
 * BreatheWiseAI — Sustainable Impact Domain Types
 *
 * Types for deterministic greenhouse gas calculation models, verified emission
 * factor registries, action libraries, and AI-powered personalized sustainability planning.
 */

// ============================================================================
// Legacy compatibility interfaces (preserved from Level 0)
// ============================================================================

export interface ImpactBreakdown {
  transitModeAvoidedEmissionsKg: number;
  energyEfficientPurificationKg: number;
  sustainableHeatingAlternativesKg: number;
  totalKgCO2eSaved: number;
}

export interface CommunityImpactMetric {
  activeParticipantsCount: number;
  totalCommunityKgSaved: number;
  equivalentTreesPlanted: number;
  carMilesAvoided: number;
}

// ============================================================================
// Level 5 Domain Types
// ============================================================================

export type ActionCategory =
  | "transportation"
  | "household_energy"
  | "waste_reduction"
  | "daily_lifestyle";

export type ActionEffort = "low" | "medium" | "high";

export type EmissionUnit =
  | "kg CO2/km"
  | "g CO2/km"
  | "kg CO2e/km"
  | "kg CO2/kWh"
  | "kg CO2e/kWh"
  | "kg CO2e/item";

export type AccountingScope =
  | "operational_direct" // Scope 1 direct combustion (tailpipe/burners)
  | "operational_indirect_grid" // Scope 2 electricity consumption
  | "operational_total" // Operational Scope 1 + Scope 2 (Well-to-Wheel operational)
  | "avoided_raw_material_and_manufacturing" // Scope 3 upstream (raw-material acquisition & manufacturing)
  | "lifecycle_cradle_to_grave"; // Full LCA (materials, manufacturing, use, end-of-life)

export type FunctionalUnit =
  | "vehicle_km"
  | "passenger_km"
  | "kwh_consumed"
  | "item_source_reduced";

export interface EmissionFactorSource {
  id: string;
  title: string;
  publisher: string;
  publicationYear: number;
  url: string;
  notes: string;
}

export interface EmissionFactorEntry {
  id: string;
  name: string;
  category: ActionCategory;
  value: number; // In standard SI unit (kg CO2 or kg CO2e per unit)
  unit: EmissionUnit;
  pollutantType: "CO2" | "CO2e";
  source: EmissionFactorSource;
  isIllustrative: boolean;
  assumptions: string[];
  accountingScope?: AccountingScope;
  functionalUnit?: FunctionalUnit;
  financialYear?: string;
  version?: string;
  methodologyClassification?: string;
  occupancyDefault?: number;
  tdLossesExcluded?: boolean;
  finishedProductConversionExcluded?: boolean;
  itemMassGrams?: number;
  itemMassProvenance?: {
    sourceTitle: string;
    publisher: string;
    publicationDate: string;
    pageOrTable: string;
    url: string;
    productType: string;
    geographicContext: string;
    isDirectlyReportedInSource: boolean;
    isIllustrativeAssumption: boolean;
    variationNotes: string;
    source?: string;
    date?: string;
  };
}

export interface SustainableAction {
  id: string;
  category: ActionCategory;
  title: string;
  description: string;
  practicalSteps: string[];
  environmentalRationale: string;
  effortLevel: ActionEffort;
  assumptions: string[];
  hasCalculableImpact: boolean;
  calculationType?: "transportation" | "electricity" | "waste" | "qualitative";
  defaultParams?: {
    baselineMode?: string;
    alternativeMode?: string;
    defaultDistanceKm?: number;
    defaultKwhSaved?: number;
    defaultItemsSaved?: number;
  };
  sourceReferences: EmissionFactorSource[];
}

export interface TransportationCalculationInput {
  distanceKm: number;
  tripsPerWeek: number;
  weeks?: number; // Defaults to 1 (weekly impact)
  baselineMode: "petrol_car" | "diesel_car" | "cab_solo";
  alternativeMode:
    | "metro_transit"
    | "city_bus"
    | "electric_2w"
    | "active_mobility"
    | "carpool_2p"
    | "remote_work";
  occupancy?: number;
}

export interface ElectricityCalculationInput {
  electricitySavedKwh: number;
  periodDays?: number; // Defaults to 30 (monthly)
  gridFactorId?: string;
}

export interface WasteCalculationInput {
  itemType:
    | "reusable_water_bottle"
    | "reusable_shopping_bag"
    | "composting_organic"
    | "general_waste_reduction";
  countAvoided: number;
  customItemMassGrams?: number;
  assumedMaterial?: "PET" | "HDPE";
}

export interface CalculationStep {
  description: string;
  formula: string;
  inputValues: Record<string, number | string>;
  resultValue: number;
  resultUnit: string;
}

export interface DeterministicCalculationResult {
  category: ActionCategory;
  baselineEmissionsKg: number;
  alternativeEmissionsKg: number;
  avoidedEmissionsKg: number;
  displayAvoided: string; // e.g. "1.64 kg CO2e" or "450 g CO2"
  pollutantType: "CO2" | "CO2e";
  isQualitativeOnly: boolean;
  steps: CalculationStep[];
  factorsUsed: EmissionFactorEntry[];
  assumptions: string[];
  limitationsDisclaimer: string;
}

export interface TotalImpactCalculationResult {
  // Category-specific subtotals with rigorous scope and gas boundaries (MANDATORY SEPARATION)
  operationalTransportationKgCO2: number; // Scope 1 / Scope 2 direct tailpipe and traction CO2
  operationalElectricityKgCO2: number; // Scope 2 location-based grid electricity CO2
  lifecycleWasteKgCO2e: number; // Scope 3 cradle-to-grave packaging LCA CO2e

  // Educational mixed-boundary aggregate with explicit disclaimer (NOT suitable for formal accounting)
  indicativeMixedBoundaryAggregateKg: number;
  boundarySeparationNotice: string;

  // Backwards-compatibility aliases
  totalAvoidedKgCO2e: number; // Equals indicativeMixedBoundaryAggregateKg
  transportationKgCO2e: number; // Equals operationalTransportationKgCO2
  electricityKgCO2e: number; // Equals operationalElectricityKgCO2
  wasteKgCO2e: number; // Equals lifecycleWasteKgCO2e

  actionsCalculatedCount: number;
  qualitativeActionsCount: number;
  individualResults: DeterministicCalculationResult[];
  provenanceTrail: EmissionFactorSource[];
  methodologyNotes: string[];
}

export interface UserSustainablePreferences {
  primaryCommuteMode?: string;
  typicalCommuteDistanceKm?: number;
  housingType?: "apartment" | "independent_house" | "other";
  hasAirConditioning?: boolean;
  targetFocusAreas?: ActionCategory[];
  budgetConstraint?: "low" | "medium" | "flexible";
  notes?: string;
}

export interface TrackedActionRecord {
  actionId: string;
  completed: boolean;
  loggedAt: string;
  customDistanceKm?: number;
  customKwhSaved?: number;
}

export interface PersonalizedActionRecommendation {
  actionId: string;
  title: string;
  category: ActionCategory;
  effort: ActionEffort;
  practicalGuidance: string;
  environmentalBenefit: string;
  isCalculated: boolean;
  estimatedAvoidedKgCO2e?: number | null;
  avoidedQuantity?: number | null;
  avoidedUnit?: string | null;
  accountingBoundary?: string | null;
}

export interface PersonalizedSustainabilityPlan {
  summary: string;
  recommendations: PersonalizedActionRecommendation[];
  quickWins: string[];
  longTermHabits: string[];
  distinctionNote: string;
  limitations: string[];
  generatedAt: string;
}

export interface SustainableImpactRequest {
  selectedActionIds: string[];
  customTransportation?: TransportationCalculationInput;
  customElectricity?: ElectricityCalculationInput;
  customWaste?: WasteCalculationInput;
  userPreferences?: UserSustainablePreferences;
  trackedActions?: TrackedActionRecord[];
}

export interface SustainableImpactResponse {
  deterministicImpact: TotalImpactCalculationResult;
  actionLibrary: SustainableAction[];
  personalizedPlan: PersonalizedSustainabilityPlan | null;
  isAiGenerated: boolean;
  generatedAt: string;
}
