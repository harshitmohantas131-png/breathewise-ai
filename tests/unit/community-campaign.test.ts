import { describe, it, expect, beforeEach } from "vitest";
import {
  CreateCampaignRequestSchema,
  UpdateCampaignStatusSchema,
} from "@/lib/validation/community-action-schema";
import {
  calculateCampaignImpact,
  campaignStore,
} from "@/lib/community/campaign-manager";

describe("Community Campaign Planner & Environmental Impact Engine", () => {
  beforeEach(() => {
    campaignStore.resetToDefaults();
  });

  describe("Campaign Request Schema Validation", () => {
    it("validates a compliant campaign creation request", () => {
      const validPayload = {
        title: "Clean Commute Month",
        objective: "Promote cycling and metro transit among society residents.",
        targetParticipantGroup: "rwa",
        selectedActionIds: ["comm_transit_metro_campaign", "comm_carpool_network"],
        startDate: "2026-11-01",
        endDate: "2026-11-30",
        requiredResources: ["Flyers", "Notice board"],
        locationId: "delhi-anand-vihar",
        notes: "Approved by committee",
      };

      const result = CreateCampaignRequestSchema.safeParse(validPayload);
      expect(result.success).toBe(true);
    });

    it("rejects campaign request when title is too short", () => {
      const invalid = {
        title: "No",
        objective: "Promote clean air.",
        targetParticipantGroup: "rwa",
        selectedActionIds: ["comm_transit_metro_campaign"],
        startDate: "2026-11-01",
        endDate: "2026-11-30",
      };

      const result = CreateCampaignRequestSchema.safeParse(invalid);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0].path).toContain("title");
    });

    it("rejects campaign request when endDate is before startDate", () => {
      const invalidDates = {
        title: "Time Travel Campaign",
        objective: "Promote clean air across inverted timeline.",
        targetParticipantGroup: "rwa",
        selectedActionIds: ["comm_transit_metro_campaign"],
        startDate: "2026-12-01",
        endDate: "2026-11-01", // earlier than start date
      };

      const result = CreateCampaignRequestSchema.safeParse(invalidDates);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0].message).toContain("End date must be on or after start date");
    });

    it("rejects campaign request with empty selectedActionIds", () => {
      const invalid = {
        title: "Empty Actions Campaign",
        objective: "Has no actions selected.",
        targetParticipantGroup: "rwa",
        selectedActionIds: [],
        startDate: "2026-11-01",
        endDate: "2026-11-30",
      };

      const result = CreateCampaignRequestSchema.safeParse(invalid);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0].path).toContain("selectedActionIds");
    });

    it("validates campaign status updates", () => {
      const valid = UpdateCampaignStatusSchema.safeParse({
        id: "camp-test-123",
        status: "completed",
        notes: "Campaign wrapped up successfully.",
      });
      expect(valid.success).toBe(true);

      const invalidStatus = UpdateCampaignStatusSchema.safeParse({
        id: "camp-test-123",
        status: "super-done",
      });
      expect(invalidStatus.success).toBe(false);
    });
  });

  describe("Deterministic Campaign Impact & Anti-Duplicate Accounting", () => {
    it("calculates potential impact for quantified actions correctly", () => {
      const impact = calculateCampaignImpact(["comm_transit_metro_campaign"]);
      expect(impact.potentialAvoidedKgCO2e).toBe(1.86);
      expect(impact.accountingBoundary).toContain("Operational Tailpipe & Traction Electricity CO2");
      expect(impact.isIndependentlyVerified).toBe(false);
      expect(impact.calculationAssumptions.length).toBeGreaterThan(0);
    });

    it("strictly prevents duplicate action accounting (double counting)", () => {
      // Calling with duplicated action ID
      const singleActionImpact = calculateCampaignImpact(["comm_transit_metro_campaign"]);
      const duplicateActionImpact = calculateCampaignImpact([
        "comm_transit_metro_campaign",
        "comm_transit_metro_campaign",
        "comm_transit_metro_campaign",
      ]);

      expect(duplicateActionImpact.potentialAvoidedKgCO2e).toBe(singleActionImpact.potentialAvoidedKgCO2e);
    });

    it("correctly identifies mixed boundary when combining operational and lifecycle actions", () => {
      // comm_transit_metro_campaign (Scope 1/2 operational) + comm_waste_segregation (Scope 3 lifecycle)
      const mixedImpact = calculateCampaignImpact([
        "comm_transit_metro_campaign",
        "comm_waste_segregation",
      ]);

      expect(mixedImpact.accountingBoundary).toContain("Mixed Boundary");
      expect(mixedImpact.accountingBoundary).toContain("Separated Scope 1/2");
      expect(mixedImpact.accountingBoundary).toContain("Scope 3");
      expect(mixedImpact.potentialOperationalCO2Kg).toBe(1.86);
      expect(mixedImpact.potentialLifecycleCO2eKg).toBe(2.38);
      expect(mixedImpact.potentialAvoidedKgCO2e).toBeCloseTo(1.86 + 2.38, 2);
    });

    it("treats community composting as qualitative stewardship without fabricating numerical carbon savings", () => {
      const compostImpact = calculateCampaignImpact(["comm_community_composting"]);
      expect(compostImpact.potentialAvoidedKgCO2e).toBeNull();
      expect(compostImpact.potentialOperationalCO2Kg).toBeNull();
      expect(compostImpact.potentialLifecycleCO2eKg).toBeNull();
      expect(compostImpact.accountingBoundary).toContain("Qualitative");
      expect(compostImpact.calculationAssumptions.some((a) => a.includes("not fabricated"))).toBe(true);
    });

    it("returns null potentialAvoidedKgCO2e and qualitative boundary when actions have no quantified factors", () => {
      const qualitativeImpact = calculateCampaignImpact([
        "comm_anti_open_burning",
        "comm_safe_combustion",
      ]);

      expect(qualitativeImpact.potentialAvoidedKgCO2e).toBeNull();
      expect(qualitativeImpact.accountingBoundary).toContain("Qualitative");
      expect(qualitativeImpact.isIndependentlyVerified).toBe(false);
    });

    it("always enforces isIndependentlyVerified as false", () => {
      const impact = calculateCampaignImpact(["comm_carpool_network"]);
      expect(impact.isIndependentlyVerified).toBe(false);
    });
  });

  describe("Campaign Store Lifecycle & Persistence", () => {
    it("initializes with default sample campaigns", () => {
      const all = campaignStore.getAll();
      expect(all.length).toBeGreaterThanOrEqual(3);
    });

    it("creates a campaign with deterministic impact and retrieves by ID", () => {
      const newCamp = campaignStore.create({
        title: "South Delhi Zero-Idling Drive",
        objective: "Eliminate vehicle idling at residential entry gates.",
        targetParticipantGroup: "rwa",
        selectedActionIds: ["comm_idle_reduction"],
        startDate: "2026-11-20",
        endDate: "2026-12-20",
        requiredResources: ["Gate signage", "Marshals"],
      });

      expect(newCamp.id).toBeDefined();
      expect(newCamp.status).toBe("planned");
      expect(newCamp.estimatedImpact?.potentialAvoidedKgCO2e).toBe(0.38);

      const retrieved = campaignStore.getById(newCamp.id);
      expect(retrieved).not.toBeNull();
      expect(retrieved?.title).toBe("South Delhi Zero-Idling Drive");
    });

    it("updates campaign status and notes correctly", () => {
      const campaigns = campaignStore.getAll();
      const target = campaigns[0];

      const updated = campaignStore.updateStatus(target.id, "cancelled", "Cancelled due to emergency municipal order.");
      expect(updated).not.toBeNull();
      expect(updated?.status).toBe("cancelled");
      expect(updated?.notes).toContain("emergency municipal order");

      const notFound = campaignStore.updateStatus("non-existent-id", "completed");
      expect(notFound).toBeNull();
    });

    it("enforces strict lifecycle transitions and rejects invalid state changes", () => {
      const camp = campaignStore.create({
        title: "Lifecycle Transition Test",
        objective: "Verify valid status progression.",
        targetParticipantGroup: "rwa",
        selectedActionIds: ["comm_idle_reduction"],
        startDate: "2026-11-20",
        endDate: "2026-12-20",
      });

      // 1. Initial state is planned
      expect(camp.status).toBe("planned");

      // 2. planned -> ongoing is valid
      const toOngoing = campaignStore.updateStatus(camp.id, "ongoing");
      expect(toOngoing).not.toBeNull();
      expect(toOngoing?.status).toBe("ongoing");

      // 3. ongoing -> completed is valid
      const toCompleted = campaignStore.updateStatus(camp.id, "completed");
      expect(toCompleted).not.toBeNull();
      expect(toCompleted?.status).toBe("completed");

      // 4. completed -> planned is INVALID (terminal state)
      const invalidReopen = campaignStore.updateStatus(camp.id, "planned");
      expect(invalidReopen).toBeNull();
      expect(campaignStore.getById(camp.id)?.status).toBe("completed");

      // 5. completed -> ongoing is INVALID (terminal state)
      const invalidResume = campaignStore.updateStatus(camp.id, "ongoing");
      expect(invalidResume).toBeNull();
      expect(campaignStore.getById(camp.id)?.status).toBe("completed");
    });

    it("attaches in-memory persistence disclosure to all campaigns", () => {
      const camp = campaignStore.create({
        title: "Persistence Disclosure Test",
        objective: "Verify in-memory disclosure.",
        targetParticipantGroup: "rwa",
        selectedActionIds: ["comm_idle_reduction"],
        startDate: "2026-11-20",
        endDate: "2026-12-20",
      });

      expect(camp.persistenceDisclosure).toBeDefined();
      expect(camp.persistenceDisclosure).toContain("In-Memory Temporary Store");
    });

    it("deletes a campaign successfully", () => {
      const newCamp = campaignStore.create({
        title: "Temporary Test Campaign",
        objective: "To be deleted immediately.",
        targetParticipantGroup: "individual",
        selectedActionIds: ["comm_active_micro_mobility"],
        startDate: "2026-11-20",
        endDate: "2026-11-25",
      });

      expect(campaignStore.getById(newCamp.id)).not.toBeNull();
      const deleted = campaignStore.delete(newCamp.id);
      expect(deleted).toBe(true);
      expect(campaignStore.getById(newCamp.id)).toBeNull();
    });
  });
});
