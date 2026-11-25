import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { getDb, resetDbConnection, runInTransaction, backupDatabase } from "@/lib/db/connection";
import { ensureDatabaseMigrated } from "@/lib/db/migrations";
import {
  createSession,
  validateSession,
  destroySession,
  revokeAllUserSessions,
  verifyCommunityAccess,
  hasMinimumRole,
} from "@/lib/auth/session-manager";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { campaignRepository } from "@/lib/community/campaign-repository";
import { activityRepository } from "@/lib/community/activity-repository";
import { participationRepository } from "@/lib/community/participation-repository";
import fs from "fs";
import path from "path";

describe("Level 8.0.1: Security, Persistence, RBAC & Data Integrity Audit", () => {
  beforeEach(() => {
    resetDbConnection();
    ensureDatabaseMigrated();
  });

  describe("1. Database Durability, Pragmas & Concurrency", () => {
    it("enforces foreign-key constraints on every database connection", () => {
      const db = getDb();
      const fk = db.prepare("PRAGMA foreign_keys;").get() as { foreign_keys: number };
      expect(fk.foreign_keys).toBe(1);
    });

    it("verifies busy_timeout pragma is configured to at least 5000ms", () => {
      const db = getDb();
      const bt = db.prepare("PRAGMA busy_timeout;").get() as { timeout: number };
      expect(bt.timeout).toBeGreaterThanOrEqual(5000);
    });

    it("preserves data integrity and rolls back transaction on error", () => {
      const db = getDb();
      const initialCount = (db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number }).count;

      expect(() => {
        runInTransaction(() => {
          db.prepare(`
            INSERT INTO users (id, email, display_name, password_hash, salt, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `).run("user-temp-fail", "fail@demo.test", "Fail User", "hash", "salt", new Date().toISOString(), new Date().toISOString());

          // Trigger simulated failure
          throw new Error("SIMULATED_TRANSACTION_FAILURE");
        });
      }).toThrow("SIMULATED_TRANSACTION_FAILURE");

      const finalCount = (db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number }).count;
      expect(finalCount).toBe(initialCount);
    });
  });

  describe("2. Authentication & PBKDF2 Modern Security Work Factor", () => {
    it("uses 256-bit cryptographic salt and derived 64-byte key length", () => {
      const { hash, salt } = hashPassword("TestPassword@2026");
      expect(hash).toHaveLength(128); // 64 bytes = 128 hex chars
      expect(salt).toHaveLength(64);  // 32 bytes = 64 hex chars (256 bits entropy)
    });

    it("performs safe constant-time password verification without throwing on length mismatches", () => {
      const { hash, salt } = hashPassword("TestPassword@2026");
      expect(verifyPassword("TestPassword@2026", hash, salt)).toBe(true);
      expect(verifyPassword("WrongPassword", hash, salt)).toBe(false);

      // Malformed / truncated hash should return false safely instead of throwing
      expect(verifyPassword("TestPassword@2026", "short_hash", salt)).toBe(false);
    });

    it("revokes all active sessions for a user upon security revocation", () => {
      const { rawToken: token1 } = createSession("user-rwa-owner");
      const { rawToken: token2 } = createSession("user-rwa-owner");

      expect(validateSession(token1)).not.toBeNull();
      expect(validateSession(token2)).not.toBeNull();

      revokeAllUserSessions("user-rwa-owner");

      expect(validateSession(token1)).toBeNull();
      expect(validateSession(token2)).toBeNull();
    });
  });

  describe("3. RBAC Hierarchy & Cross-Community Isolation", () => {
    it("strictly enforces role weight hierarchy: owner > organizer > contributor > viewer", () => {
      expect(hasMinimumRole("owner", "viewer")).toBe(true);
      expect(hasMinimumRole("owner", "organizer")).toBe(true);
      expect(hasMinimumRole("organizer", "contributor")).toBe(true);
      expect(hasMinimumRole("contributor", "organizer")).toBe(false);
      expect(hasMinimumRole("viewer", "contributor")).toBe(false);
      expect(hasMinimumRole("viewer", "owner")).toBe(false);
    });

    it("prevents cross-community IDOR by blocking non-members from accessing foreign communities", () => {
      // user-school-organizer is NOT an owner of comm-delhi-okhla
      expect(() => {
        verifyCommunityAccess("user-school-organizer", "comm-delhi-okhla", "owner");
      }).toThrow("UNAUTHORIZED_CROSS_COMMUNITY_ACCESS");
    });

    it("prevents viewers from performing organizer or contributor operations", () => {
      expect(() => {
        verifyCommunityAccess("user-citizen-viewer", "comm-anand-vihar", "contributor");
      }).toThrow("INSUFFICIENT_ROLE_PERMISSIONS");

      expect(() => {
        verifyCommunityAccess("user-citizen-viewer", "comm-anand-vihar", "organizer");
      }).toThrow("INSUFFICIENT_ROLE_PERMISSIONS");
    });
  });

  describe("4. Participation Verification Integrity & Duplicate Prevention", () => {
    it("rejects client attempts to assign independently_verified status", () => {
      expect(() => {
        participationRepository.record({
          activityId: "act-anti-burning-patrol-1",
          campaignId: "camp-delhi-anti-burning-2026",
          userId: "user-resident-contributor",
          contributorName: "Amit Patel",
          contributionType: "patrol_rounds_logged",
          quantity: 2.0,
          unit: "rounds",
          verificationStatus: "independently_verified" as any,
          recordedBy: "user-resident-contributor",
          communityId: "comm-anand-vihar",
        });
      }).toThrow("UNAUTHORIZED_VERIFICATION_STATUS");
    });

    it("prevents same-day duplicate contributions for the same activity and user", () => {
      // 1st contribution: success
      participationRepository.record({
        activityId: "act-night-vigilance-1",
        campaignId: "camp-delhi-anti-burning-2026",
        userId: "user-resident-contributor",
        contributorName: "Amit Patel",
        contributionType: "guard_patrol_rounds",
        quantity: 3.0,
        unit: "rounds",
        verificationStatus: "self_reported",
        recordedBy: "user-resident-contributor",
        communityId: "comm-anand-vihar",
      });

      // 2nd identical daily contribution: rejected as duplicate
      expect(() => {
        participationRepository.record({
          activityId: "act-night-vigilance-1",
          campaignId: "camp-delhi-anti-burning-2026",
          userId: "user-resident-contributor",
          contributorName: "Amit Patel",
          contributionType: "guard_patrol_rounds",
          quantity: 4.0,
          unit: "rounds",
          verificationStatus: "self_reported",
          recordedBy: "user-resident-contributor",
          communityId: "comm-anand-vihar",
        });
      }).toThrow("DUPLICATE_CONTRIBUTION_SUBMISSION");
    });

    it("allows corrections of existing contributions while maintaining historical auditable chain", () => {
      const original = participationRepository.record({
        activityId: "act-night-vigilance-1",
        campaignId: "camp-delhi-anti-burning-2026",
        userId: "user-resident-contributor",
        contributorName: "Amit Patel",
        contributionType: "heaters_verified_working",
        quantity: 2.0,
        unit: "units",
        verificationStatus: "self_reported",
        recordedBy: "user-resident-contributor",
        communityId: "comm-anand-vihar",
      });

      const correction = participationRepository.correct({
        originalRecordId: original.id,
        quantity: 4.0,
        unit: "units",
        correctionReason: "Miscounted 2 additional deployed heaters at west gate.",
        actingUserId: "user-resident-contributor",
        communityId: "comm-anand-vihar",
      });

      expect(correction.isCorrection).toBe(true);
      expect(correction.originalRecordId).toBe(original.id);
      expect(correction.quantity).toBe(4.0);

      // Verify original record is retained in database
      const fetchedOriginal = participationRepository.getById(original.id);
      expect(fetchedOriginal).not.toBeNull();
      expect(fetchedOriginal?.quantity).toBe(2.0);
    });
  });

  describe("5. Audit History Preservation & Deletion Guardrails", () => {
    it("blocks deletion of an activity when participation records exist", () => {
      // act-composting-collection-1 has part-3 seeded in migrations
      expect(() => {
        activityRepository.delete("act-composting-collection-1", "user-rwa-owner", "comm-anand-vihar");
      }).toThrow("ACTIVITY_DELETE_FORBIDDEN");
    });

    it("blocks deletion of a campaign when participation records exist", () => {
      expect(() => {
        campaignRepository.delete("camp-delhi-anti-burning-2026", "user-rwa-owner");
      }).toThrow("DELETION_FORBIDDEN");
    });
  });
});
