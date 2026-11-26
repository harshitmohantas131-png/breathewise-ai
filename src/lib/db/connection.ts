import fs from "fs";
import path from "path";
import { createRequire } from "node:module";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { StorageMode } from "@/types/community-persistence";

const nativeRequire = createRequire(import.meta.url);
let DatabaseSyncClass: typeof DatabaseSyncType;
try {
  DatabaseSyncClass = nativeRequire("node:sqlite").DatabaseSync;
} catch {
  // Fallback if node:sqlite is unavailable
}

/**
 * Singleton database wrapper managing connection, pragma settings, and lifecycle.
 */
class DatabaseConnection {
  private static instance: DatabaseConnection | null = null;
  private db: DatabaseSyncType | null = null;
  private storageMode: StorageMode = "durable_sqlite";
  private dbPath: string = "";

  private constructor() {
    this.initDatabase();
  }

  public static getInstance(): DatabaseConnection {
    if (!DatabaseConnection.instance) {
      DatabaseConnection.instance = new DatabaseConnection();
    }
    return DatabaseConnection.instance;
  }

  /**
   * Resets connection (used primarily during testing to re-initialize clean state).
   */
  public static resetInstance(): void {
    if (DatabaseConnection.instance?.db) {
      try {
        DatabaseConnection.instance.db.close();
      } catch {
        // Ignore close errors during reset
      }
    }
    DatabaseConnection.instance = null;
  }

  private applyPragmas(db: DatabaseSyncType, isFile: boolean): void {
    try {
      db.exec("PRAGMA foreign_keys = ON;");
      db.exec("PRAGMA busy_timeout = 5000;");
      if (isFile) {
        db.exec("PRAGMA journal_mode = WAL;");
        db.exec("PRAGMA synchronous = NORMAL;");
      }
    } catch (err) {
      console.error("[DatabaseConnection] Error applying SQLite pragmas:", err);
    }
  }

  private safelyCloseConnection(): void {
    if (this.db) {
      try {
        if (this.dbPath !== ":memory:") {
          try {
            this.db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
          } catch {
            // Best effort checkpoint during shutdown
          }
        }
        this.db.close();
      } catch (closeErr) {
        console.warn("[DatabaseConnection] Error during database close:", closeErr);
      } finally {
        this.db = null;
      }
    }
  }

  private initDatabase(): void {
    const configuredPath = process.env.DATABASE_PATH;
    const isVitest = Boolean(process.env.VITEST);

    if (configuredPath === ":memory:" || (isVitest && !configuredPath)) {
      this.db = new DatabaseSyncClass(":memory:");
      this.storageMode = "durable_sqlite"; // In-memory sqlite still enforces full relational constraints
      this.dbPath = ":memory:";
    } else {
      const dataDir = path.join(process.cwd(), "data");
      try {
        if (!fs.existsSync(dataDir)) {
          fs.mkdirSync(dataDir, { recursive: true });
        }
        const resolvedPath = configuredPath || path.join(dataDir, "breathewise.db");
        this.db = new DatabaseSyncClass(resolvedPath);
        this.storageMode = "durable_sqlite";
        this.dbPath = resolvedPath;
      } catch (err) {
        console.warn("[DatabaseConnection] Failed to open file-based SQLite, falling back to memory:", err);
        this.db = new DatabaseSyncClass(":memory:");
        this.storageMode = "in_memory_demo";
        this.dbPath = ":memory:";
      }
    }

    // Configure SQLite pragmas for relational integrity, concurrency, and write-ahead logging
    this.applyPragmas(this.db, this.dbPath !== ":memory:");
  }

  public getDatabase(): DatabaseSyncType {
    if (!this.db) {
      this.initDatabase();
    }
    return this.db!;
  }

  public getStorageMode(): StorageMode {
    return this.storageMode;
  }

  public getDbPath(): string {
    return this.dbPath;
  }

  /**
   * Executes a callback within an explicit atomic SQLite transaction with retry handling for SQLITE_BUSY.
   */
  public transaction<T>(callback: () => T): T {
    const db = this.getDatabase();
    let attempts = 0;
    const maxAttempts = 3;

    while (attempts < maxAttempts) {
      attempts++;
      try {
        db.exec("BEGIN IMMEDIATE TRANSACTION;");
        try {
          const result = callback();
          db.exec("COMMIT;");
          return result;
        } catch (error) {
          try {
            db.exec("ROLLBACK;");
          } catch {
            // Ignore rollback error if transaction already aborted
          }
          throw error;
        }
      } catch (err: unknown) {
        const isBusy =
          err instanceof Error &&
          (err.message.includes("busy") || err.message.includes("locked"));

        if (isBusy && attempts < maxAttempts) {
          // Micro-delay before retrying transaction
          continue;
        }
        throw err;
      }
    }

    throw new Error("SQLITE_BUSY: Database locked after retry attempts.");
  }

  /**
   * Creates an atomic, concurrency-safe snapshot of the live SQLite database
   * using SQLite's native `VACUUM INTO` online backup command.
   *
   * Concurrency & Durability Guarantees:
   * 1. Concurrent writes during backup: SQLite's `VACUUM INTO` creates a consistent,
   *    quiescent snapshot under an internal read lock. Active WAL writers can continue
   *    without corrupting the backup.
   * 2. Atomic generation: Writes to a temporary staging file first, verifies PRAGMA integrity
   *    and foreign key constraints, and atomically renames to the destination.
   * 3. Cleanup on failure: Any failed attempt automatically cleans up partial staging files.
   */
  public backupDatabase(destinationPath: string): { success: boolean; path: string } {
    const db = this.getDatabase();
    const destDir = path.dirname(destinationPath);
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }

    const tempPath = `${destinationPath}.tmp.${Date.now()}`;
    const normalizedTemp = tempPath.replace(/\\/g, "/");

    try {
      if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
      }

      // SQLite native online backup statement (SQLite 3.27.0+)
      db.exec(`VACUUM INTO '${normalizedTemp}';`);

      // Verify backup snapshot integrity and foreign-key consistency before promoting
      const verifyDb = new DatabaseSyncClass(tempPath);
      const integrity = verifyDb.prepare("PRAGMA integrity_check;").get() as { integrity_check?: string } | undefined;
      const fkViolations = verifyDb.prepare("PRAGMA foreign_key_check;").all();
      verifyDb.close();

      if (integrity?.integrity_check !== "ok") {
        throw new Error(`Backup corrupted: PRAGMA integrity_check returned '${integrity?.integrity_check}'.`);
      }
      if (fkViolations && fkViolations.length > 0) {
        throw new Error(`Backup corrupted: PRAGMA foreign_key_check found ${fkViolations.length} violations.`);
      }

      // Atomically promote temporary snapshot to target destination
      if (fs.existsSync(destinationPath)) {
        fs.unlinkSync(destinationPath);
      }
      fs.renameSync(tempPath, destinationPath);

      return { success: true, path: destinationPath };
    } catch (err) {
      // Failure cleanup: Remove partial temp file if present
      if (fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath);
        } catch {
          // Ignore secondary cleanup error
        }
      }
      console.error("[DatabaseConnection] Concurrency-safe backup failed:", err);
      throw new Error(`Backup failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  /**
   * Restores the database from a verified backup snapshot.
   * Guarantees:
   * 1. Safely checkpoints and closes active connections before file operations.
   * 2. Cleans up stale WAL sidecars (-wal, -shm) so old transactions cannot contaminate restored data.
   * 3. Stages the backup and verifies PRAGMA integrity_check and foreign_key_check.
   * 4. Recovery protection: If restoration fails, rolls back to original database files without data loss.
   * 5. Reopens with complete PRAGMA configuration (foreign_keys, busy_timeout, WAL mode).
   */
  public restoreDatabase(backupPath: string): { success: boolean; path: string } {
    if (!fs.existsSync(backupPath)) {
      throw new Error(`Backup file '${backupPath}' does not exist.`);
    }

    const stat = fs.statSync(backupPath);
    if (stat.size === 0) {
      throw new Error("Cannot restore empty backup file.");
    }

    // Verify backup file integrity in an isolated test connection before touching the active database
    let verifyDb: DatabaseSyncType | null = null;
    try {
      verifyDb = new DatabaseSyncClass(backupPath);
      const integrity = verifyDb.prepare("PRAGMA integrity_check;").get() as { integrity_check?: string } | undefined;
      const fkViolations = verifyDb.prepare("PRAGMA foreign_key_check;").all();
      if (integrity?.integrity_check !== "ok" || (fkViolations && fkViolations.length > 0)) {
        throw new Error("Cannot restore corrupted backup: integrity or foreign-key check failed.");
      }
    } finally {
      if (verifyDb) {
        try { verifyDb.close(); } catch {}
      }
    }

    if (this.dbPath === ":memory:") {
      // For in-memory database: stage in a temporary memory instance, populate and verify before swapping
      const newDb = new DatabaseSyncClass(":memory:");
      this.applyPragmas(newDb, false);
      const normalizedBackup = backupPath.replace(/\\/g, "/");

      try {
        newDb.exec(`ATTACH DATABASE '${normalizedBackup}' AS backup_source;`);
        const tables = newDb
          .prepare("SELECT name, sql FROM backup_source.sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';")
          .all() as Array<{ name: string; sql: string }>;
        for (const t of tables) {
          newDb.exec(t.sql);
          newDb.exec(`INSERT INTO main.${t.name} SELECT * FROM backup_source.${t.name};`);
        }
        newDb.exec("DETACH DATABASE backup_source;");

        const postInteg = newDb.prepare("PRAGMA integrity_check;").get() as { integrity_check?: string } | undefined;
        const postFk = newDb.prepare("PRAGMA foreign_key_check;").all();
        if (postInteg?.integrity_check !== "ok" || (postFk && postFk.length > 0)) {
          throw new Error("In-memory restored database failed integrity or foreign-key verification.");
        }

        // Swap active database safely
        this.safelyCloseConnection();
        this.db = newDb;
        return { success: true, path: ":memory:" };
      } catch (err) {
        try { newDb.close(); } catch {}
        throw new Error(`In-memory database restoration failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    // File-based restoration with staging, atomic promotion, stale sidecar sanitization, and rollback protection
    const timestamp = Date.now();
    const stagingPath = `${this.dbPath}.restore_stage.${timestamp}`;
    const origBackup = `${this.dbPath}.orig.${timestamp}`;
    const origWal = `${this.dbPath}-wal.orig.${timestamp}`;
    const origShm = `${this.dbPath}-shm.orig.${timestamp}`;
    const walFile = `${this.dbPath}-wal`;
    const shmFile = `${this.dbPath}-shm`;

    try {
      // Step 1: Stage backup copy and verify staged snapshot
      fs.copyFileSync(backupPath, stagingPath);
      const verifyStage = new DatabaseSyncClass(stagingPath);
      const stageInteg = verifyStage.prepare("PRAGMA integrity_check;").get() as { integrity_check?: string } | undefined;
      const stageFk = verifyStage.prepare("PRAGMA foreign_key_check;").all();
      verifyStage.close();

      if (stageInteg?.integrity_check !== "ok" || (stageFk && stageFk.length > 0)) {
        throw new Error("Staged backup file failed integrity or foreign-key verification.");
      }

      // Step 2: Safely close active connection with WAL checkpoint
      this.safelyCloseConnection();

      // Step 3: Move original database and sidecars to rollback staging locations
      if (fs.existsSync(this.dbPath)) {
        fs.renameSync(this.dbPath, origBackup);
      }
      if (fs.existsSync(walFile)) {
        try { fs.renameSync(walFile, origWal); } catch {}
      }
      if (fs.existsSync(shmFile)) {
        try { fs.renameSync(shmFile, origShm); } catch {}
      }

      // Step 4: Promote verified staged file to primary database path
      fs.renameSync(stagingPath, this.dbPath);

      // Step 5: Guarantee NO stale -wal or -shm sidecar files remain to contaminate restored data
      if (fs.existsSync(walFile)) {
        try { fs.unlinkSync(walFile); } catch {}
      }
      if (fs.existsSync(shmFile)) {
        try { fs.unlinkSync(shmFile); } catch {}
      }

      // Step 6: Reopen connection and verify pragmas and post-restore integrity
      const restoredDb = new DatabaseSyncClass(this.dbPath);
      this.applyPragmas(restoredDb, true);

      const postInteg = restoredDb.prepare("PRAGMA integrity_check;").get() as { integrity_check?: string } | undefined;
      const postFk = restoredDb.prepare("PRAGMA foreign_key_check;").all();
      if (postInteg?.integrity_check !== "ok" || (postFk && postFk.length > 0)) {
        throw new Error("Restored database failed post-open integrity or foreign-key check.");
      }
      this.db = restoredDb;

      // Restoration succeeded: remove temporary rollback preservation files
      if (fs.existsSync(origBackup)) {
        try { fs.unlinkSync(origBackup); } catch {}
      }
      if (fs.existsSync(origWal)) {
        try { fs.unlinkSync(origWal); } catch {}
      }
      if (fs.existsSync(origShm)) {
        try { fs.unlinkSync(origShm); } catch {}
      }

      return { success: true, path: this.dbPath };
    } catch (err) {
      // FAILURE ROLLBACK: Restore original database and sidecars if restore failed
      console.error("[DatabaseConnection] Restore failed, rolling back to original database:", err);

      if (this.db) {
        try { this.db.close(); } catch {}
        this.db = null;
      }
      if (fs.existsSync(this.dbPath)) {
        try { fs.unlinkSync(this.dbPath); } catch {}
      }
      if (fs.existsSync(walFile)) {
        try { fs.unlinkSync(walFile); } catch {}
      }
      if (fs.existsSync(shmFile)) {
        try { fs.unlinkSync(shmFile); } catch {}
      }
      if (fs.existsSync(stagingPath)) {
        try { fs.unlinkSync(stagingPath); } catch {}
      }

      // Recover original files
      if (fs.existsSync(origBackup)) {
        try { fs.renameSync(origBackup, this.dbPath); } catch {}
      }
      if (fs.existsSync(origWal)) {
        try { fs.renameSync(origWal, walFile); } catch {}
      }
      if (fs.existsSync(origShm)) {
        try { fs.renameSync(origShm, shmFile); } catch {}
      }

      // Reopen original connection
      try {
        if (fs.existsSync(this.dbPath)) {
          this.db = new DatabaseSyncClass(this.dbPath);
          this.applyPragmas(this.db, true);
        }
      } catch (reopenErr) {
        console.error("[DatabaseConnection] Failed to reopen original database during rollback:", reopenErr);
      }

      throw new Error(`Database restoration failed, safely rolled back: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

export const getDb = () => DatabaseConnection.getInstance().getDatabase();
export const getStorageMode = () => DatabaseConnection.getInstance().getStorageMode();
export const getDbPath = () => DatabaseConnection.getInstance().getDbPath();
export const runInTransaction = <T>(cb: () => T) => DatabaseConnection.getInstance().transaction(cb);
export const backupDatabase = (dest: string) => DatabaseConnection.getInstance().backupDatabase(dest);
export const restoreDatabase = (backupPath: string) => DatabaseConnection.getInstance().restoreDatabase(backupPath);
export const resetDbConnection = () => DatabaseConnection.resetInstance();
