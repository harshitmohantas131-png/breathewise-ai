import { getDb, runInTransaction } from "./connection";

export interface DatabaseReadinessReport {
  isReady: boolean;
  status: "healthy" | "unhealthy";
  checks: {
    connectivity: boolean;
    readAccess: boolean;
    writeAccess: boolean;
    pragmaForeignKeys: boolean;
    pragmaBusyTimeout: number;
    pragmaJournalMode: string;
    schemaVersion: number;
    appliedMigrationsCount: number;
  };
  storageMode: string;
  error?: string;
  timestamp: string;
}

/**
 * Safely inspects SQLite database connectivity, pragma settings, and migration readiness.
 * Sanitizes errors: NEVER exposes file paths, connection strings, or stack traces.
 */
export function checkDatabaseReadiness(): DatabaseReadinessReport {
  const timestamp = new Date().toISOString();
  try {
    const db = getDb();

    // 1. Connectivity & Read check
    const readResult = db.prepare("SELECT 1 AS alive").get() as { alive: number } | undefined;
    const canRead = readResult?.alive === 1;

    // 2. Pragmas verification
    const fkRow = db.prepare("PRAGMA foreign_keys").get() as { foreign_keys: number } | undefined;
    const busyRow = db.prepare("PRAGMA busy_timeout").get() as { timeout: number } | undefined;
    const journalRow = db.prepare("PRAGMA journal_mode").get() as { journal_mode: string } | undefined;

    const pragmaForeignKeys = fkRow?.foreign_keys === 1;
    const pragmaBusyTimeout = busyRow?.timeout ?? 0;
    const pragmaJournalMode = (journalRow?.journal_mode || "unknown").toLowerCase();

    // 3. Migration status check
    let schemaVersion = 0;
    let appliedCount = 0;
    try {
      const migRows = db
        .prepare("SELECT version FROM schema_migrations ORDER BY version DESC")
        .all() as Array<{ version: number }>;
      appliedCount = migRows.length;
      schemaVersion = migRows[0]?.version || 0;
    } catch {
      // Table may not exist yet if unmigrated
    }

    // 4. Safe write test probe within a temporary table transaction
    let canWrite = false;
    try {
      runInTransaction(() => {
        db.exec("CREATE TEMPORARY TABLE IF NOT EXISTS _health_probe (id INTEGER PRIMARY KEY);");
        db.exec("INSERT INTO _health_probe DEFAULT VALUES;");
        db.exec("DROP TABLE IF EXISTS _health_probe;");
      });
      canWrite = true;
    } catch {
      canWrite = false;
    }

    const isReady = canRead && canWrite && pragmaForeignKeys;

    return {
      isReady,
      status: isReady ? "healthy" : "unhealthy",
      checks: {
        connectivity: true,
        readAccess: canRead,
        writeAccess: canWrite,
        pragmaForeignKeys,
        pragmaBusyTimeout,
        pragmaJournalMode,
        schemaVersion,
        appliedMigrationsCount: appliedCount,
      },
      storageMode: "durable_sqlite",
      timestamp,
    };
  } catch (err: unknown) {
    const sanitizedError = err instanceof Error ? err.name : "DatabaseEngineUnavailable";
    return {
      isReady: false,
      status: "unhealthy",
      checks: {
        connectivity: false,
        readAccess: false,
        writeAccess: false,
        pragmaForeignKeys: false,
        pragmaBusyTimeout: 0,
        pragmaJournalMode: "unavailable",
        schemaVersion: 0,
        appliedMigrationsCount: 0,
      },
      storageMode: "unknown",
      error: sanitizedError,
      timestamp,
    };
  }
}
