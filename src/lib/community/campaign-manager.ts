import {
  CampaignImpactEstimate,
  CampaignStatus,
  CommunityCampaign,
  IntendedParticipantGroup,
} from "@/types/community-action";
import { getCommunityActionById } from "./action-library";

/**
 * Calculates deterministic environmental impact potential for a community campaign.
 *
 * RIGOROUS ACCOUNTING RULES:
 * 1. Zero Duplicate Counting: Action IDs are strictly de-duplicated.
 * 2. Boundary Integrity: Separates Scope 1/2 operational CO2 from Scope 3 lifecycle CO2e.
 * 3. Zero Fabrication: Actions without credible institutional factors remain qualitative.
 * 4. Non-Verification Disclosure: Campaign participation is NEVER presented as independently verified impact.
 */
export function calculateCampaignImpact(selectedActionIds: string[]): CampaignImpactEstimate {
  // Deduplicate action IDs to prevent double counting
  const uniqueActionIds = Array.from(new Set(selectedActionIds));
  const assumptions: string[] = [];
  let totalPotentialKg: number | null = null;
  const boundariesEncountered = new Set<string>();

  uniqueActionIds.forEach((actionId) => {
    const action = getCommunityActionById(actionId);
    if (!action) return;

    if (action.potentialAvoidedKgCO2ePerUnit && typeof action.potentialAvoidedKgCO2ePerUnit === "number") {
      totalPotentialKg = (totalPotentialKg ?? 0) + action.potentialAvoidedKgCO2ePerUnit;

      if (action.accountingBoundary) {
        boundariesEncountered.add(action.accountingBoundary);
      }

      if (action.calculationAssumptions) {
        assumptions.push(`${action.title}: ${action.calculationAssumptions.join(" ")}`);
      }
    }
  });

  let accountingBoundary: string | null = null;
  if (boundariesEncountered.size === 1) {
    accountingBoundary = Array.from(boundariesEncountered)[0];
  } else if (boundariesEncountered.size > 1) {
    accountingBoundary =
      "Mixed Boundary (Separated Scope 1/2 Operational Tailpipe/Electricity Direct CO2 and Scope 3 Cradle-to-Grave Life-Cycle CO2e)";
  } else {
    accountingBoundary = "Qualitative Exposure Reduction & Life-Safety Stewardship";
  }

  assumptions.push(
    "Baseline Factor Standards: CEA Version 22.0 FY 2025–26 (0.675 kg CO2/kWh direct CO2, excludes T&D losses), ARAI/TERI 2022 MIDC tailpipe CO2, DMRC/TERI 2023 Metro traction, and US EPA WARM v15 packaging.",
    "Non-Verification Notice: Figures represent modeled potential avoidance per standard implementation unit. Campaign participation does NOT constitute independently verified physical emission reductions or ambient AQI improvements."
  );

  return {
    potentialAvoidedKgCO2e:
      totalPotentialKg !== null ? Math.round(totalPotentialKg * 100) / 100 : null,
    accountingBoundary,
    calculationAssumptions: assumptions,
    isIndependentlyVerified: false, // STRICT: Always false
  };
}

/**
 * Initial sample campaigns for community action demonstration.
 */
const INITIAL_CAMPAIGNS: CommunityCampaign[] = [
  {
    id: "camp-delhi-anti-burning-2026",
    title: "Anand Vihar Zero Open Waste Burning & Night Vigilance",
    objective:
      "Deploy resident and guard vigilance teams to prevent roadside biomass and waste burning during calm winter stagnation nights.",
    targetParticipantGroup: "rwa",
    selectedActionIds: ["comm_anti_open_burning", "comm_community_composting"],
    startDate: "2026-11-01",
    endDate: "2026-12-31",
    requiredResources: [
      "Electric room heaters for night security posts",
      "RWA WhatsApp broadcast channel",
      "Designated garden leaf composting pit",
    ],
    status: "ongoing",
    locationId: "delhi-anand-vihar",
    notes:
      "Coordination meeting held with society management; 4 night electric heaters deployed to replace wood/plastic warming fires.",
    estimatedImpact: calculateCampaignImpact([
      "comm_anti_open_burning",
      "comm_community_composting",
    ]),
    createdAt: "2026-11-01T08:00:00.000Z",
    updatedAt: "2026-11-20T10:00:00.000Z",
  },
  {
    id: "camp-school-zero-idling-2026",
    title: "Central Delhi School Gate Zero-Idling & Carpool Initiative",
    objective:
      "Eliminate passenger car and school bus idling during morning drop-off and afternoon dismissal at campus entry gates.",
    targetParticipantGroup: "educational_institution",
    selectedActionIds: [
      "comm_idle_reduction",
      "comm_carpool_network",
      "comm_air_filtration",
    ],
    startDate: "2026-11-15",
    endDate: "2026-12-15",
    requiredResources: [
      "Turn Key Off informational gate signage",
      "Student volunteer marshals",
      "True-HEPA purifiers in library clean-air safe haven",
    ],
    status: "ongoing",
    locationId: "delhi-central",
    notes: "Zero-idling signage installed at gates 1 and 2.",
    estimatedImpact: calculateCampaignImpact([
      "comm_idle_reduction",
      "comm_carpool_network",
      "comm_air_filtration",
    ]),
    createdAt: "2026-11-10T09:30:00.000Z",
    updatedAt: "2026-11-22T14:15:00.000Z",
  },
  {
    id: "camp-okhla-bldc-energy-2026",
    title: "Okhla Residential Complex BLDC Fan & LED Transition",
    objective:
      "Encourage bulk replacement of conventional 75W ceiling fans with 28W BLDC fans and promote 24°C AC setpoint awareness.",
    targetParticipantGroup: "rwa",
    selectedActionIds: [
      "comm_energy_conservation",
      "comm_efficient_appliance",
      "comm_electricity_monitoring",
    ],
    startDate: "2026-10-01",
    endDate: "2026-11-30",
    requiredResources: [
      "BEE 5-star appliance vendor discount catalog",
      "Society notice board flyers",
    ],
    status: "completed",
    locationId: "delhi-okhla",
    notes: "Over 80 apartments participated in collective BLDC fan procurement.",
    estimatedImpact: calculateCampaignImpact([
      "comm_energy_conservation",
      "comm_efficient_appliance",
      "comm_electricity_monitoring",
    ]),
    createdAt: "2026-09-25T11:00:00.000Z",
    updatedAt: "2026-11-24T18:00:00.000Z",
  },
];

/**
 * Server-side campaign repository maintaining campaign state in-memory.
 */
class CampaignStore {
  private campaigns: Map<string, CommunityCampaign> = new Map();

  constructor() {
    this.resetToDefaults();
  }

  public resetToDefaults(): void {
    this.campaigns.clear();
    INITIAL_CAMPAIGNS.forEach((c) => {
      this.campaigns.set(c.id, { ...c });
    });
  }

  public getAll(): CommunityCampaign[] {
    return Array.from(this.campaigns.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public getById(id: string): CommunityCampaign | null {
    return this.campaigns.get(id) || null;
  }

  public create(params: {
    title: string;
    objective: string;
    targetParticipantGroup: IntendedParticipantGroup;
    selectedActionIds: string[];
    startDate: string;
    endDate: string;
    requiredResources?: string[];
    locationId?: string;
    notes?: string;
  }): CommunityCampaign {
    const id = `camp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const nowIso = new Date().toISOString();
    const impact = calculateCampaignImpact(params.selectedActionIds);

    const campaign: CommunityCampaign = {
      id,
      title: params.title.trim(),
      objective: params.objective.trim(),
      targetParticipantGroup: params.targetParticipantGroup,
      selectedActionIds: Array.from(new Set(params.selectedActionIds)),
      startDate: params.startDate,
      endDate: params.endDate,
      requiredResources: params.requiredResources || [],
      status: "planned",
      locationId: params.locationId,
      notes: params.notes?.trim() || undefined,
      estimatedImpact: impact,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.campaigns.set(id, campaign);
    return campaign;
  }

  public updateStatus(
    id: string,
    status: CampaignStatus,
    notes?: string
  ): CommunityCampaign | null {
    const existing = this.campaigns.get(id);
    if (!existing) return null;

    const updated: CommunityCampaign = {
      ...existing,
      status,
      notes: notes ? notes.trim() : existing.notes,
      updatedAt: new Date().toISOString(),
    };

    this.campaigns.set(id, updated);
    return updated;
  }

  public delete(id: string): boolean {
    return this.campaigns.delete(id);
  }
}

export const campaignStore = new CampaignStore();
