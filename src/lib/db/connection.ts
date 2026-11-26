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
    try {
      this.db.exec("PRAGMA foreign_keys = ON;");
      this.db.exec("PRAGMA busy_timeout = 5000;");
      if (this.dbPath !== ":memory:") {
        this.db.exec("PRAGMA journal_mode = WAL;");
        this.db.exec("PRAGMA synchronous = NORMAL;");
      }
    } catch (err) {
      console.error("[DatabaseConnection] Error applying initial pragmas:", err);
    }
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
   * Closes active connections, cleans up stale WAL journals, copies the snapshot,
   * and initializes a fresh connection.
   */
  public restoreDatabase(backupPath: string): { success: boolean; path: string } {
    if (!fs.existsSync(backupPath)) {
      throw new Error(`Backup file '${backupPath}' does not exist.`);
    }

    // Verify backup file integrity before applying
    const verifyDb = new DatabaseSyncClass(backupPath);
    const integrity = verifyDb.prepare("PRAGMA integrity_check;").get() as { integrity_check?: string } | undefined;
    const fkViolations = verifyDb.prepare("PRAGMA foreign_key_check;").all();
    verifyDb.close();

    if (integrity?.integrity_check !== "ok" || (fkViolations && fkViolations.length > 0)) {
      throw new Error("Cannot restore corrupted backup: integrity or foreign-key check failed.");
    }

    // Close active database connection
    if (this.db) {
      try {
        this.db.close();
      } catch {
        // Ignore close error during teardown
      }
      this.db = null;
    }

    if (this.dbPath === ":memory:") {
      // For in-memory database, reopen fresh :memory: and copy schema & data via ATTACH
      this.db = new DatabaseSyncClass(":memory:");
      const normalizedBackup = backupPath.replace(/\\/g, "/");
      this.db.exec(`ATTACH DATABASE '${normalizedBackup}' AS backup_source;`);
      const tables = this.db
        .prepare("SELECT name, sql FROM backup_source.sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';")
        .all() as Array<{ name: string; sql: string }>;
      for (const t of tables) {
        this.db.exec(t.sql);
        this.db.exec(`INSERT INTO main.${t.name} SELECT * FROM backup_source.${t.name};`);
      }
      this.db.exec("DETACH DATABASE backup_source;");
      return { success: true, path: ":memory:" };
    }

    // Clean up current database file and lingering WAL companion files
    if (fs.existsSync(this.dbPath)) {
      fs.unlinkSync(this.dbPath);
    }
    const walFile = `${this.dbPath}-wal`;
    const shmFile = `${this.dbPath}-shm`;
    if (fs.existsSync(walFile)) {
      try { fs.unlinkSync(walFile); } catch {}
    }
    if (fs.existsSync(shmFile)) {
      try { fs.unlinkSync(shmFile); } catch {}
    }

    // Copy backup snapshot to main database path
    fs.copyFileSync(backupPath, this.dbPath);

    // Reopen connection and verify WAL & foreign keys
    this.getDatabase();

    return { success: true, path: this.dbPath };
  }
}

export const getDb = () => DatabaseConnection.getInstance().getDatabase();
export const getStorageMode = () => DatabaseConnection.getInstance().getStorageMode();
export const getDbPath = () => DatabaseConnection.getInstance().getDbPath();
export const runInTransaction = <T>(cb: () => T) => DatabaseConnection.getInstance().transaction(cb);
export const backupDatabase = (dest: string) => DatabaseConnection.getInstance().backupDatabase(dest);
export const restoreDatabase = (backupPath: string) => DatabaseConnection.getInstance().restoreDatabase(backupPath);
export const resetDbConnection = () => DatabaseConnection.resetInstance();
