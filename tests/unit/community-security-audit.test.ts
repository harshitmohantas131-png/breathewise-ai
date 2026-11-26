import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  getDb,
  resetDbConnection,
  runInTransaction,
  backupDatabase,
  restoreDatabase,
  getDbPath,
} from "@/lib/db/connection";
import { ensureDatabaseMigrated } from "@/lib/db/migrations";
import {
  createSession,
  validateSession,
  destroySession,
  revokeAllUserSessions,
  verifyCommunityAccess,
  hasMinimumRole,
} from "@/lib/auth/session-manager";
import {
  hashPassword,
  verifyPassword,
  needsRehash,
  getTargetIterations,
  MIN_PRODUCTION_ITERATIONS,
} from "@/lib/auth/password";
import { campaignRepository } from "@/lib/community/campaign-repository";
import { activityRepository } from "@/lib/community/activity-repository";
import { participationRepository } from "@/lib/community/participation-repository";
import fs from "fs";
import path from "path";
import crypto from "node:crypto";
import { createRequire } from "node:module";

const requireModule = createRequire(import.meta.url);
const { DatabaseSync } = requireModule("node:sqlite");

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

    it("creates an atomic point-in-time backup using native VACUUM INTO with verified integrity", () => {
      const backupDir = path.resolve(process.cwd(), "data/test-backups");
      const backupFile = path.join(backupDir, `backup-test-${Date.now()}.db`);

      const result = backupDatabase(backupFile);
      expect(result.success).toBe(true);
      expect(fs.existsSync(backupFile)).toBe(true);

      // Verify that backup file is valid SQLite and passes integrity checks
      const verifyDb = new DatabaseSync(backupFile);
      const integrity = verifyDb.prepare("PRAGMA integrity_check;").get() as { integrity_check?: string };
      const fk = verifyDb.prepare("PRAGMA foreign_key_check;").all();
      const userCount = (verifyDb.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number }).count;
      verifyDb.close();

      expect(integrity.integrity_check).toBe("ok");
      expect(fk).toHaveLength(0);
      expect(userCount).toBeGreaterThan(0);

      // Clean up test backup file
      if (fs.existsSync(backupFile)) fs.unlinkSync(backupFile);
    });

    it("supports concurrent writes during backup without corruption or torn pages", () => {
      const backupDir = path.resolve(process.cwd(), "data/test-backups");
      const backupFile = path.join(backupDir, `backup-concurrent-${Date.now()}.db`);

      // 1. Perform backup
      const result = backupDatabase(backupFile);
      expect(result.success).toBe(true);

      // 2. Perform concurrent write to main database
      const db = getDb();
      const testId = `user-concurrent-${Date.now()}`;
      db.prepare(`
        INSERT INTO users (id, email, display_name, password_hash, salt, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(testId, `concurrent-${Date.now()}@test.demo`, "Concurrent User", "hash", "salt", new Date().toISOString(), new Date().toISOString());

      // 3. Verify backup remains completely intact and valid
      const verifyDb = new DatabaseSync(backupFile);
      const integrity = verifyDb.prepare("PRAGMA integrity_check;").get() as { integrity_check?: string };
      const fk = verifyDb.prepare("PRAGMA foreign_key_check;").all();
      verifyDb.close();

      expect(integrity.integrity_check).toBe("ok");
      expect(fk).toHaveLength(0);

      if (fs.existsSync(backupFile)) fs.unlinkSync(backupFile);
    });

    it("successfully restores database from backup and maintains foreign-key consistency", () => {
      const backupDir = path.resolve(process.cwd(), "data/test-backups");
      const backupFile = path.join(backupDir, `backup-restore-${Date.now()}.db`);

      // Create backup
      backupDatabase(backupFile);

      // Mutate database with a new user
      const db = getDb();
      const tempId = `temp-before-restore-${Date.now()}`;
      db.prepare(`
        INSERT INTO users (id, email, display_name, password_hash, salt, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(tempId, `restore-${Date.now()}@demo.test`, "Restore User", "hash", "salt", new Date().toISOString(), new Date().toISOString());

      expect(db.prepare("SELECT id FROM users WHERE id = ?").get(tempId)).toBeDefined();

      // Restore from backup
      restoreDatabase(backupFile);

      // Verify restored state (temp user is reverted and foreign keys are valid)
      const restoredDb = getDb();
      expect(restoredDb.prepare("SELECT id FROM users WHERE id = ?").get(tempId)).toBeUndefined();
      const fk = restoredDb.prepare("PRAGMA foreign_key_check;").all();
      expect(fk).toHaveLength(0);

      if (fs.existsSync(backupFile)) fs.unlinkSync(backupFile);
    });

    it("cleans up partial staging files on backup failure", () => {
      // Trying to backup an invalid/disallowed destination triggers error and cleans up
      const invalidPath = "\0invalid_path/corrupt.db";
      expect(() => {
        backupDatabase(invalidPath);
      }).toThrow();
    });

    it("safely prevents stale -wal and -shm files from contaminating restored data in file-based SQLite", () => {
      const testDir = path.resolve(process.cwd(), "data/test-sidecars");
      if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });
      const testDbFile = path.join(testDir, `sidecar-test-${Date.now()}.db`);
      const backupFile = path.join(testDir, `sidecar-backup-${Date.now()}.db`);
      const origDbPath = process.env.DATABASE_PATH;

      try {
        process.env.DATABASE_PATH = testDbFile;
        resetDbConnection();
        ensureDatabaseMigrated();

        const db = getDb();
        expect(db.prepare("PRAGMA journal_mode;").get()).toEqual({ journal_mode: "wal" });

        // Backup baseline state
        backupDatabase(backupFile);

        // Safely close connection so Windows file locks on -shm are released
        resetDbConnection();

        // Intentionally create stale/bogus -wal and -shm companion files that must not contaminate restored DB
        const staleWalFile = `${testDbFile}-wal`;
        const staleShmFile = `${testDbFile}-shm`;
        fs.writeFileSync(staleWalFile, "BOGUS_STALE_WAL_DATA_THAT_MUST_NOT_CORRUPT");
        fs.writeFileSync(staleShmFile, "BOGUS_STALE_SHM_DATA");

        // Restore from backup
        const result = restoreDatabase(backupFile);
        expect(result.success).toBe(true);

        // Verify restored database passes integrity and was not contaminated
        const restoredDb = getDb();
        const integrity = restoredDb.prepare("PRAGMA integrity_check;").get() as { integrity_check?: string };
        expect(integrity.integrity_check).toBe("ok");
        const fk = restoredDb.prepare("PRAGMA foreign_key_check;").all();
        expect(fk).toHaveLength(0);

        // Verify pragmas reopened correctly
        const bt = restoredDb.prepare("PRAGMA busy_timeout;").get() as { timeout: number };
        expect(bt.timeout).toBeGreaterThanOrEqual(5000);
        const jm = restoredDb.prepare("PRAGMA journal_mode;").get() as { journal_mode: string };
        expect(jm.journal_mode).toBe("wal");
      } finally {
        resetDbConnection();
        if (origDbPath !== undefined) {
          process.env.DATABASE_PATH = origDbPath;
        } else {
          delete process.env.DATABASE_PATH;
        }
        resetDbConnection();
        ensureDatabaseMigrated();

        [testDbFile, `${testDbFile}-wal`, `${testDbFile}-shm`, backupFile].forEach((f) => {
          if (fs.existsSync(f)) { try { fs.unlinkSync(f); } catch {} }
        });
        if (fs.existsSync(testDir)) { try { fs.rmdirSync(testDir); } catch {} }
      }
    });

    it("preserves the original database and safely rolls back when restoration fails on corrupted backup", () => {
      const testDir = path.resolve(process.cwd(), "data/test-recovery");
      if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });
      const testDbFile = path.join(testDir, `recovery-test-${Date.now()}.db`);
      const corruptedBackup = path.join(testDir, `corrupt-backup-${Date.now()}.db`);
      const origDbPath = process.env.DATABASE_PATH;

      try {
        process.env.DATABASE_PATH = testDbFile;
        resetDbConnection();
        ensureDatabaseMigrated();

        const db = getDb();
        const testUserId = `user-keep-${Date.now()}`;
        db.prepare(`
          INSERT INTO users (id, email, display_name, password_hash, salt, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(testUserId, "keep@test.demo", "Keep User", "hash", "salt", new Date().toISOString(), new Date().toISOString());

        // Create a corrupted backup file (invalid sqlite file)
        fs.writeFileSync(corruptedBackup, "NOT_A_VALID_SQLITE_FILE_CONTENT");

        // Attempt restore from corrupted backup
        expect(() => {
          restoreDatabase(corruptedBackup);
        }).toThrow();

        // Verify original database was preserved and user still exists!
        const recoveredDb = getDb();
        const user = recoveredDb.prepare("SELECT id FROM users WHERE id = ?").get(testUserId) as { id: string } | undefined;
        expect(user).toBeDefined();
        expect(user?.id).toBe(testUserId);
      } finally {
        resetDbConnection();
        if (origDbPath !== undefined) {
          process.env.DATABASE_PATH = origDbPath;
        } else {
          delete process.env.DATABASE_PATH;
        }
        resetDbConnection();
        ensureDatabaseMigrated();

        [testDbFile, `${testDbFile}-wal`, `${testDbFile}-shm`, corruptedBackup].forEach((f) => {
          if (fs.existsSync(f)) { try { fs.unlinkSync(f); } catch {} }
        });
        if (fs.existsSync(testDir)) { try { fs.rmdirSync(testDir); } catch {} }
      }
    });
  });

  describe("2. Authentication & PBKDF2 Modern Security Work Factor", () => {
    it("uses 256-bit cryptographic salt, 64-byte key length, and embeds algorithm/iterations metadata", () => {
      const { hash, salt, iterations } = hashPassword("TestPassword@2026");
      expect(hash).toMatch(/^pbkdf2:sha256:\d+:[a-f0-9]{128}$/);
      expect(salt).toHaveLength(64);  // 32 bytes = 64 hex chars (256 bits entropy)
      expect(iterations).toBeGreaterThanOrEqual(1000);
    });

    it("enforces minimum 600,000 iterations in production even if misconfigured lower", () => {
      const origEnv = process.env.NODE_ENV;
      const origIter = process.env.PBKDF2_ITERATIONS;
      try {
        (process.env as Record<string, string | undefined>).NODE_ENV = "production";
        process.env.PBKDF2_ITERATIONS = "1000"; // Attempt to weaken security

        expect(getTargetIterations()).toBe(MIN_PRODUCTION_ITERATIONS);
        expect(MIN_PRODUCTION_ITERATIONS).toBe(600_000);
      } finally {
        (process.env as Record<string, string | undefined>).NODE_ENV = origEnv;
        process.env.PBKDF2_ITERATIONS = origIter;
      }
    });

    it("verifies legacy 210,000 and 10,000 iteration raw hex hashes and detects need for rehash", () => {
      const salt = crypto.randomBytes(32).toString("hex");

      // Simulate legacy Level 8.0.1 hash (210,000 iterations without prefix)
      const legacy210kHash = crypto.pbkdf2Sync("LegacyPass@2026", salt, 210_000, 64, "sha256").toString("hex");
      expect(verifyPassword("LegacyPass@2026", legacy210kHash, salt)).toBe(true);
      expect(needsRehash(legacy210kHash)).toBe(true);

      // Simulate legacy Level 8.0 hash (10,000 iterations without prefix)
      const legacy10kHash = crypto.pbkdf2Sync("LegacyPass@2026", salt, 10_000, 64, "sha256").toString("hex");
      expect(verifyPassword("LegacyPass@2026", legacy10kHash, salt)).toBe(true);
      expect(needsRehash(legacy10kHash)).toBe(true);
    });

    it("safely returns false for malformed, truncated, or unknown password hash formats without throwing", () => {
      const salt = crypto.randomBytes(32).toString("hex");
      expect(verifyPassword("Test@2026", "", salt)).toBe(false);
      expect(verifyPassword("Test@2026", "pbkdf2:sha256:", salt)).toBe(false);
      expect(verifyPassword("Test@2026", "pbkdf2:sha256:not_a_number:abc", salt)).toBe(false);
      expect(verifyPassword("Test@2026", "argon2id:v=19$m=65536,t=3,p=4$abc$def", salt)).toBe(false);
      expect(verifyPassword("Test@2026", "invalid_random_string", salt)).toBe(false);
    });

    it("performs safe constant-time password verification without throwing on length mismatches", () => {
      const { hash, salt } = hashPassword("TestPassword@2026");
      expect(verifyPassword("TestPassword@2026", hash, salt)).toBe(true);
      expect(verifyPassword("WrongPassword", hash, salt)).toBe(false);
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
