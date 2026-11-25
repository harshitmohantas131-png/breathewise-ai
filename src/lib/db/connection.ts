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

    // Configure SQLite pragmas for relational integrity and write-ahead logging
    try {
      this.db.exec("PRAGMA foreign_keys = ON;");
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
   * Executes a callback within an explicit atomic SQLite transaction.
   */
  public transaction<T>(callback: () => T): T {
    const db = this.getDatabase();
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
  }
}

export const getDb = () => DatabaseConnection.getInstance().getDatabase();
export const getStorageMode = () => DatabaseConnection.getInstance().getStorageMode();
export const getDbPath = () => DatabaseConnection.getInstance().getDbPath();
export const runInTransaction = <T>(cb: () => T) => DatabaseConnection.getInstance().transaction(cb);
export const resetDbConnection = () => DatabaseConnection.resetInstance();
