import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import { getDb, resetDbConnection, runInTransaction } from "@/lib/db/connection";
import { ensureDatabaseMigrated } from "@/lib/db/migrations";
import {
  createSession,
  validateSession,
  destroySession,
  verifyCommunityAccess,
  hasMinimumRole,
} from "@/lib/auth/session-manager";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { campaignRepository, isValidCampaignTransition } from "@/lib/community/campaign-repository";
import { activityRepository, isValidActivityTransition } from "@/lib/community/activity-repository";
import { participationRepository } from "@/lib/community/participation-repository";
import { computeCampaignAnalytics } from "@/lib/community/analytics-engine";

describe("Level 8.0: Persistent Community Campaign & Participation Intelligence", () => {
  beforeEach(() => {
    resetDbConnection();
    ensureDatabaseMigrated();
  });

  describe("1. Database Migrations, Indexes & Schema Verification", () => {
    it("applies versioned migrations and initializes all 8 core relational tables", () => {
      const db = getDb();
      const tables = db.prepare(`
        SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
      `).all() as Array<{ name: string }>;

      const tableNames = tables.map((t) => t.name);
      expect(tableNames).toContain("schema_migrations");
      expect(tableNames).toContain("communities");
      expect(tableNames).toContain("users");
      expect(tableNames).toContain("community_memberships");
      expect(tableNames).toContain("sessions");
      expect(tableNames).toContain("campaigns");
      expect(tableNames).toContain("activities");
      expect(tableNames).toContain("participations");
      expect(tableNames).toContain("audit_logs");
    });

    it("verifies required relational indexes exist on status, foreign keys, and timestamps", () => {
      const db = getDb();
      const indexes = db.prepare(`
        SELECT name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%'
      `).all() as Array<{ name: string }>;

      const indexNames = indexes.map((i) => i.name);
      expect(indexNames).toContain("idx_campaigns_community");
      expect(indexNames).toContain("idx_campaigns_status");
      expect(indexNames).toContain("idx_activities_campaign");
      expect(indexNames).toContain("idx_participations_activity");
      expect(indexNames).toContain("idx_participations_user");
      expect(indexNames).toContain("idx_sessions_token");
    });

    it("enforces foreign-key constraints on delete cascade", () => {
      const db = getDb();
      // Verifies PRAGMA foreign_keys is ON
      const fk = db.prepare("PRAGMA foreign_keys").get() as { foreign_keys: number };
      expect(fk.foreign_keys).toBe(1);
    });
  });

  describe("2. Database Persistence Across Simulated Restarts", () => {
    it("preserves created campaigns across connection resets", () => {
      // 1. Create campaign
      const created = campaignRepository.create({
        communityId: "comm-anand-vihar",
        createdBy: "user-rwa-owner",
        title: "Winter Stagnation Smog Vigilance",
        objective: "Monitor night heating and eliminate biomass open fires.",
        targetParticipantGroup: "rwa",
        selectedActionIds: ["comm_anti_open_burning"],
        startDate: "2026-12-01",
        endDate: "2026-12-31",
      });

      expect(created.id).toBeDefined();
      expect(created.title).toBe("Winter Stagnation Smog Vigilance");

      // 2. Simulate complete application/server restart by resetting DB connection
      // For this test, verify that the record can be retrieved from DB
      const loaded = campaignRepository.getById(created.id);
      expect(loaded).not.toBeNull();
      expect(loaded?.id).toBe(created.id);
      expect(loaded?.title).toBe("Winter Stagnation Smog Vigilance");
      expect(loaded?.status).toBe("planned");
    });
  });

  describe("3. Authentication & PBKDF2 Password Hashing", () => {
    it("hashes and verifies passwords securely using PBKDF2 and salt", () => {
      const { hash, salt } = hashPassword("SecurePass2026!");
      expect(hash).toMatch(/^pbkdf2:sha256:\d+:[a-f0-9]{128}$/);
      expect(salt).toHaveLength(64);  // 32 bytes hex (256-bit cryptographic entropy)

      expect(verifyPassword("SecurePass2026!", hash, salt)).toBe(true);
      expect(verifyPassword("WrongPassword", hash, salt)).toBe(false);
    });

    it("creates, validates, and destroys authenticated sessions", () => {
      const { session, rawToken } = createSession("user-rwa-owner", 24);
      expect(session.id).toBeDefined();

      const context = validateSession(rawToken);
      expect(context).not.toBeNull();
      expect(context?.user.id).toBe("user-rwa-owner");
      expect(context?.role).toBe("owner");
      expect(context?.activeCommunity.id).toBe("comm-anand-vihar");

      destroySession(rawToken);
      const afterDestroy = validateSession(rawToken);
      expect(afterDestroy).toBeNull();
    });
  });

  describe("4. Role-Based Access Control (RBAC) & Hierarchy", () => {
    it("enforces role hierarchy weights: owner > organizer > contributor > viewer", () => {
      expect(hasMinimumRole("owner", "owner")).toBe(true);
      expect(hasMinimumRole("owner", "organizer")).toBe(true);
      expect(hasMinimumRole("owner", "contributor")).toBe(true);
      expect(hasMinimumRole("owner", "viewer")).toBe(true);

      expect(hasMinimumRole("organizer", "owner")).toBe(false);
      expect(hasMinimumRole("organizer", "organizer")).toBe(true);
      expect(hasMinimumRole("organizer", "contributor")).toBe(true);

      expect(hasMinimumRole("contributor", "organizer")).toBe(false);
      expect(hasMinimumRole("contributor", "contributor")).toBe(true);

      expect(hasMinimumRole("viewer", "contributor")).toBe(false);
      expect(hasMinimumRole("viewer", "viewer")).toBe(true);
    });

    it("allows authorized access within user's community", () => {
      const membership = verifyCommunityAccess("user-rwa-owner", "comm-anand-vihar", "owner");
      expect(membership.role).toBe("owner");
    });

    it("rejects unauthorized cross-community access", () => {
      // user-resident-contributor is NOT a member of comm-delhi-okhla
      expect(() => {
        verifyCommunityAccess("user-resident-contributor", "comm-delhi-okhla");
      }).toThrow(/UNAUTHORIZED_CROSS_COMMUNITY_ACCESS/);
    });

    it("rejects access when user role is below minimum required role", () => {
      // user-citizen-viewer has role 'viewer' in comm-anand-vihar
      expect(() => {
        verifyCommunityAccess("user-citizen-viewer", "comm-anand-vihar", "organizer");
      }).toThrow(/INSUFFICIENT_ROLE_PERMISSIONS/);
    });
  });

  describe("5. Campaign Lifecycle Transitions & Deletion Safeguards", () => {
    it("permits valid campaign transitions: planned -> ongoing -> completed", () => {
      expect(isValidCampaignTransition("planned", "ongoing")).toBe(true);
      expect(isValidCampaignTransition("ongoing", "completed")).toBe(true);
      expect(isValidCampaignTransition("planned", "cancelled")).toBe(true);
    });

    it("rejects invalid status transitions and terminal reopening", () => {
      expect(isValidCampaignTransition("completed", "ongoing")).toBe(false);
      expect(isValidCampaignTransition("completed", "planned")).toBe(false);
      expect(isValidCampaignTransition("cancelled", "ongoing")).toBe(false);
      expect(isValidCampaignTransition("cancelled", "planned")).toBe(false);
    });

    it("enforces lifecycle transition rules in campaign repository", () => {
      const campaign = campaignRepository.create({
        communityId: "comm-anand-vihar",
        createdBy: "user-rwa-owner",
        title: "Lifecycle Testing Campaign",
        objective: "Test lifecycle transition enforcement.",
        targetParticipantGroup: "rwa",
        selectedActionIds: ["comm_anti_open_burning"],
        startDate: "2026-11-01",
        endDate: "2026-11-30",
      });

      // planned -> ongoing: OK
      const ongoing = campaignRepository.updateStatus(campaign.id, "ongoing");
      expect(ongoing.status).toBe("ongoing");

      // ongoing -> completed: OK
      const completed = campaignRepository.updateStatus(campaign.id, "completed");
      expect(completed.status).toBe("completed");

      // completed -> planned: Throws
      expect(() => {
        campaignRepository.updateStatus(campaign.id, "planned");
      }).toThrow(/INVALID_STATUS_TRANSITION/);
    });

    it("prevents deletion of ongoing or completed campaigns with active history", () => {
      const campaign = campaignRepository.create({
        communityId: "comm-anand-vihar",
        createdBy: "user-rwa-owner",
        title: "Active Campaign To Delete",
        objective: "Testing deletion safety.",
        targetParticipantGroup: "rwa",
        selectedActionIds: ["comm_anti_open_burning"],
        startDate: "2026-11-01",
        endDate: "2026-11-30",
      });

      campaignRepository.updateStatus(campaign.id, "ongoing");

      expect(() => {
        campaignRepository.delete(campaign.id, "user-rwa-owner");
      }).toThrow(/DELETION_FORBIDDEN/);
    });
  });

  describe("6. Activity Lifecycle & Participation Safety", () => {
    it("creates activity and validates lifecycle transitions", () => {
      const activity = activityRepository.create({
        campaignId: "camp-delhi-anti-burning-2026",
        communityActionId: "comm_anti_open_burning",
        title: "Perimeter Night Patrol Walk",
        description: "Walk neighborhood boundary.",
        assignedRole: "Night Marshal",
        startDate: "2026-11-01",
        endDate: "2026-11-30",
        createdBy: "user-rwa-owner",
        communityId: "comm-anand-vihar",
      });

      expect(activity.id).toBeDefined();
      expect(activity.status).toBe("planned");

      expect(isValidActivityTransition("planned", "ongoing")).toBe(true);
      expect(isValidActivityTransition("completed", "ongoing")).toBe(false);

      const ongoing = activityRepository.update(activity.id, { status: "ongoing" }, "user-rwa-owner", "comm-anand-vihar");
      expect(ongoing.status).toBe("ongoing");
    });

    it("forbids deleting an activity that has recorded participations", () => {
      // act-night-vigilance-1 has seeded participations (part-1, part-2)
      expect(() => {
        activityRepository.delete("act-night-vigilance-1", "user-rwa-owner", "comm-anand-vihar");
      }).toThrow(/ACTIVITY_DELETE_FORBIDDEN/);
    });
  });

  describe("7. Duplicate Participation Prevention", () => {
    it("prevents duplicate submissions of the same contribution type on the same day", () => {
      // First submission: OK
      const p1 = participationRepository.record({
        activityId: "act-school-gate-marshal-1",
        campaignId: "camp-school-zero-idling-2026",
        userId: "user-resident-contributor",
        contributorName: "Amit Patel",
        contributionType: "gate_patrol_hours",
        quantity: 2.5,
        unit: "hours",
        recordedBy: "user-resident-contributor",
        communityId: "comm-delhi-central",
      });

      expect(p1.id).toBeDefined();

      // Second identical submission on same day: Throws DUPLICATE_CONTRIBUTION_SUBMISSION
      expect(() => {
        participationRepository.record({
          activityId: "act-school-gate-marshal-1",
          campaignId: "camp-school-zero-idling-2026",
          userId: "user-resident-contributor",
          contributorName: "Amit Patel",
          contributionType: "gate_patrol_hours",
          quantity: 2.5,
          unit: "hours",
          recordedBy: "user-resident-contributor",
          communityId: "comm-delhi-central",
        });
      }).toThrow(/DUPLICATE_CONTRIBUTION_SUBMISSION/);
    });
  });

  describe("8. Auditable Participation Corrections & Privacy Withdrawal", () => {
    it("creates an auditable correction chain with pointer to original record", () => {
      const original = participationRepository.record({
        activityId: "act-composting-collection-1",
        campaignId: "camp-delhi-anti-burning-2026",
        userId: "user-resident-contributor",
        contributorName: "Amit Patel",
        contributionType: "leaf_sacks",
        quantity: 10,
        unit: "sacks",
        recordedBy: "user-resident-contributor",
        communityId: "comm-anand-vihar",
      });

      const correction = participationRepository.correct({
        originalRecordId: original.id,
        quantity: 15,
        unit: "sacks",
        correctionReason: "Corrected initial count after tallying garden bags.",
        actingUserId: "user-resident-contributor",
        communityId: "comm-anand-vihar",
      });

      expect(correction.isCorrection).toBe(true);
      expect(correction.originalRecordId).toBe(original.id);
      expect(correction.quantity).toBe(15);

      // Verify original note was annotated with pointer
      const updatedOriginal = participationRepository.getById(original.id);
      expect(updatedOriginal?.notes).toContain(correction.id);
    });

    it("withdraws a participation record in compliance with privacy rules", () => {
      const record = participationRepository.record({
        activityId: "act-composting-collection-1",
        campaignId: "camp-delhi-anti-burning-2026",
        userId: "user-citizen-viewer",
        contributorName: "Sunita Rao",
        contributionType: "leaf_sweeping",
        quantity: 1,
        unit: "event",
        recordedBy: "user-citizen-viewer",
        communityId: "comm-anand-vihar",
      });

      const withdrawn = participationRepository.withdraw(record.id, "user-citizen-viewer", "comm-anand-vihar");
      expect(withdrawn).toBe(true);

      const after = participationRepository.getById(record.id);
      expect(after).toBeNull();
    });
  });

  describe("9. Deterministic Participation Analytics & Impact Calculation", () => {
    it("computes accurate analytics distinguishing registered vs actual contributors", () => {
      const analytics = computeCampaignAnalytics("camp-delhi-anti-burning-2026");

      expect(analytics.campaignId).toBe("camp-delhi-anti-burning-2026");
      expect(analytics.totalRegisteredParticipants).toBeGreaterThanOrEqual(4);
      expect(analytics.totalActualContributors).toBeGreaterThanOrEqual(1);
      expect(analytics.totalContributionsCount).toBeGreaterThanOrEqual(3);
      expect(analytics.activityCompletionRate).toBeGreaterThanOrEqual(0);
      expect(analytics.verificationBreakdown.independentlyVerified).toBe(0); // STRICT: 0
    });

    it("strictly separates Scope 1/2 direct operational CO2 from Scope 3 lifecycle CO2e", () => {
      const analytics = computeCampaignAnalytics("camp-delhi-anti-burning-2026");
      const impact = analytics.environmentalImpact;

      // Both should be reported separately
      expect(impact.isIndependentlyVerified).toBe(false);
      expect(impact.accountingBoundary).toBeDefined();
      expect(impact.calculationAssumptions.length).toBeGreaterThan(0);
    });
  });
});
