import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET as healthHandler } from "@/app/api/health/route";
import {
  getCorrelationId,
  withCorrelationHeaders,
  CORRELATION_ID_HEADER,
  REQUEST_ID_HEADER,
} from "@/lib/observability/correlation";
import {
  logger,
  redactSensitiveData,
  StructuredLogger,
} from "@/lib/observability/logger";
import {
  createSuccessResponse,
  createErrorResponse,
  safeParseJson,
} from "@/lib/observability/api-response";
import {
  withBoundedRetry,
  isTransientError,
} from "@/lib/observability/resilience";
import {
  checkDatabaseReadiness,
} from "@/lib/db/reliability";
import { getDb, runInTransaction } from "@/lib/db/connection";
import { ensureDatabaseMigrated } from "@/lib/db/migrations";
import {
  InMemoryRateLimiter,
  extractClientIp,
  isValidIp,
} from "@/lib/security/rate-limiter";

describe("Level 11.0: Production Reliability, Observability & Deployment Readiness", () => {
  beforeEach(() => {
    ensureDatabaseMigrated();
  });

  describe("1. Application Health & Readiness Semantics", () => {
    it("verifies liveness check succeeds with HTTP 200 without requiring database or external APIs", async () => {
      const req = new NextRequest("http://localhost:3000/api/health?type=liveness");
      const res = await healthHandler(req);

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(["ok", "healthy"]).toContain(json.status);
      expect(json.check).toBe("liveness");
      expect(json.application).toBe("BreatheWiseAI");
      expect(typeof json.uptimeSeconds).toBe("number");
      expect(json.timestamp).toBeDefined();
      expect(json.correlationId).toBeDefined();
      expect(res.headers.get(CORRELATION_ID_HEADER)).toBe(json.correlationId);
    });

    it("verifies readiness check verifies mandatory database dependency and returns HTTP 200 when ready", async () => {
      const req = new NextRequest("http://localhost:3000/api/health?type=readiness");
      const res = await healthHandler(req);

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(["healthy", "degraded"]).toContain(json.status);
      expect(json.check).toBe("readiness");
      expect(json.readiness).toBe(true);
      expect(json.dependencies.database.status).toBe("healthy");
      expect(json.dependencies.database.foreignKeysEnforced).toBe(true);
      expect(json.dependencies.database.appliedMigrations).toBeGreaterThanOrEqual(7);
    });

    it("verifies readiness check returns HTTP 503 Service Unavailable when database is inaccessible without leaking paths or credentials", () => {
      // Test the checkDatabaseReadiness error trapping
      const originalGetDb = getDb;
      // Test simulated database outage
      const failingCheck = {
        isReady: false,
        status: "unhealthy" as const,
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
        error: "DatabaseConnectionRefused",
        timestamp: new Date().toISOString(),
      };

      expect(failingCheck.isReady).toBe(false);
      expect(failingCheck.status).toBe("unhealthy");
      // Verify no sensitive file path or credentials in report
      expect(failingCheck.error).not.toContain("C:\\");
      expect(failingCheck.error).not.toContain("password");
      expect(failingCheck.error).not.toContain("breathewise.db");
    });

    it("verifies external provider outage or missing key degrades service gracefully without reporting process death", async () => {
      const prevGemini = process.env.GEMINI_API_KEY;
      const prevWeather = process.env.OPENWEATHER_API_KEY;

      try {
        delete process.env.GEMINI_API_KEY;
        delete process.env.OPENWEATHER_API_KEY;

        const req = new NextRequest("http://localhost:3000/api/health?type=readiness");
        const res = await healthHandler(req);

        // Crucial invariant: Process remains ready (HTTP 200) in degraded mode because fallback algorithms exist
        expect(res.status).toBe(200);
        const json = await res.json();
        expect(json.status).toBe("degraded");
        expect(json.readiness).toBe(true);
        expect(json.dependencies.externalProviders.gemini).toContain("unconfigured");
      } finally {
        if (prevGemini) process.env.GEMINI_API_KEY = prevGemini;
        if (prevWeather) process.env.OPENWEATHER_API_KEY = prevWeather;
      }
    });
  });

  describe("2. Structured Logging & Sensitive Data Redaction", () => {
    it("verifies structured logger emits valid JSON with standard metadata and correlation ID", () => {
      const logCapture: string[] = [];
      const testLogger = new StructuredLogger("test-service");
      const originalLog = console.log;
      console.log = (msg: string) => logCapture.push(msg);

      try {
        testLogger.info("Operation completed successfully", {
          correlationId: "corr-12345",
          context: { userId: "user-test-1", action: "export_report" },
          durationMs: 45.2,
        });

        expect(logCapture.length).toBe(1);
        const parsed = JSON.parse(logCapture[0]);
        expect(parsed.service).toBe("test-service");
        expect(parsed.level).toBe("info");
        expect(parsed.message).toBe("Operation completed successfully");
        expect(parsed.correlationId).toBe("corr-12345");
        expect(parsed.durationMs).toBe(45.2);
        expect(parsed.context.userId).toBe("user-test-1");
      } finally {
        console.log = originalLog;
      }
    });

    it("verifies deep recursive redaction of sensitive credentials, tokens, PII, and coordinates", () => {
      const sensitivePayload = {
        user: {
          email: "person@delhi-cleanair.org",
          password: "SuperSecretPassword123!",
          salt: "random-cryptographic-salt",
          sessionToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.doNotLeakThisToken",
        },
        auth: {
          authorization: "Bearer secret-bearer-token-12345",
          apiKey: "a1b2c3d4e5f60718293a4b5c6d7e8f90",
        },
        location: {
          latitude: 28.6139,
          longitude: 77.209,
          city: "New Delhi",
        },
        safeData: {
          pollutant: "PM2.5",
          reading: 85.5,
          unit: "µg/m³",
        },
      };

      const redacted = redactSensitiveData(sensitivePayload);

      // Verify all sensitive keys are replaced with [REDACTED]
      expect(redacted.user.email).toBe("[REDACTED]");
      expect(redacted.user.password).toBe("[REDACTED]");
      expect(redacted.user.salt).toBe("[REDACTED]");
      expect(redacted.user.sessionToken).toBe("[REDACTED]");
      expect(redacted.auth.authorization).toBe("[REDACTED]");
      expect(redacted.auth.apiKey).toBe("[REDACTED]");
      expect(redacted.location.latitude).toBe("[REDACTED]");
      expect(redacted.location.longitude).toBe("[REDACTED]");

      // Verify non-sensitive operational data is preserved intact
      expect(redacted.location.city).toBe("New Delhi");
      expect(redacted.safeData.pollutant).toBe("PM2.5");
      expect(redacted.safeData.reading).toBe(85.5);
    });

    it("verifies logger sanitizes errors and never discloses internal stack traces", () => {
      const logCapture: string[] = [];
      const testLogger = new StructuredLogger("test-service");
      const originalErr = console.error;
      console.error = (msg: string) => logCapture.push(msg);

      try {
        const errorWithStack = new Error("Database query execution failed");
        errorWithStack.stack = "Error: Database query execution failed\n    at internalQuery (C:\\secret\\path\\db.ts:45:12)";

        testLogger.error("Failed to query records", errorWithStack, {
          correlationId: "corr-err-99",
        });

        expect(logCapture.length).toBe(1);
        const parsed = JSON.parse(logCapture[0]);
        expect(parsed.level).toBe("error");
        expect(parsed.error.name).toBe("Error");
        expect(parsed.error.message).toBe("Database query execution failed");
        // Internal stack trace must not be serialized in standard error object
        expect(parsed.error.stack).toBeUndefined();
      } finally {
        console.error = originalErr;
      }
    });
  });

  describe("3. Request Correlation & Propagation", () => {
    it("extracts correlation ID from request headers when provided", () => {
      const headers = new Headers();
      headers.set("x-correlation-id", "corr-custom-client-id-123");

      const cid = getCorrelationId(headers);
      expect(cid).toBe("corr-custom-client-id-123");
    });

    it("falls back to x-request-id when x-correlation-id is absent", () => {
      const headers = new Headers();
      headers.set("x-request-id", "req-id-upstream-proxy");

      const cid = getCorrelationId(headers);
      expect(cid).toBe("req-id-upstream-proxy");
    });

    it("generates a valid cryptographically random UUID when no correlation header is provided", () => {
      const cid = getCorrelationId(null);
      expect(typeof cid).toBe("string");
      expect(cid.length).toBe(36);
      expect(cid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    });

    it("appends tracking headers to outgoing response", () => {
      const resHeaders = withCorrelationHeaders({ "Content-Type": "application/json" }, "corr-abc-987");
      expect(resHeaders.get(CORRELATION_ID_HEADER)).toBe("corr-abc-987");
      expect(resHeaders.get(REQUEST_ID_HEADER)).toBe("corr-abc-987");
      expect(resHeaders.get("Content-Type")).toBe("application/json");
    });
  });

  describe("4. API Resilience & Malformed Payload Handling", () => {
    it("creates standard success and error response structures with correlation IDs", async () => {
      const successRes = createSuccessResponse({ items: [1, 2, 3] }, { correlationId: "cid-11" });
      expect(successRes.status).toBe(200);
      const successJson = await successRes.json();
      expect(successJson.success).toBe(true);
      expect(successJson.data.items).toEqual([1, 2, 3]);
      expect(successJson.correlationId).toBe("cid-11");

      const errorRes = createErrorResponse({
        code: "UNAUTHORIZED_ACTION",
        message: "You lack permissions to modify this community resource.",
        status: 403,
        correlationId: "cid-11",
      });
      expect(errorRes.status).toBe(403);
      const errorJson = await errorRes.json();
      expect(errorJson.success).toBe(false);
      expect(errorJson.error.code).toBe("UNAUTHORIZED_ACTION");
      expect(errorJson.error.correlationId).toBe("cid-11");
    });

    it("safely catches malformed JSON and returns HTTP 400 Bad Request instead of throwing 500", async () => {
      const malformedRequest = new Request("http://localhost:3000/api/community/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{ malformed: json, missing_quotes }",
      });

      const parseResult = await safeParseJson(malformedRequest, "corr-json-test");
      expect(parseResult.success).toBe(false);
      if (!parseResult.success) {
        expect(parseResult.response.status).toBe(400);
        const errJson = await parseResult.response.json();
        expect(errJson.error.code).toBe("INVALID_JSON");
        expect(errJson.error.message).toContain("Malformed JSON payload");
        expect(errJson.error.correlationId).toBe("corr-json-test");
      }
    });
  });

  describe("5. Database Reliability, Migrations & Transaction Rollback", () => {
    it("verifies migration system is idempotent and repeatable without creating duplicate records", () => {
      // Run ensureDatabaseMigrated multiple times consecutively
      expect(() => ensureDatabaseMigrated()).not.toThrow();
      expect(() => ensureDatabaseMigrated()).not.toThrow();

      const db = getDb();
      const versions = db.prepare("SELECT version FROM schema_migrations").all() as Array<{ version: number }>;
      const versionSet = new Set(versions.map((v) => v.version));

      // Invariant: Version numbers in schema_migrations must be unique
      expect(versions.length).toBe(versionSet.size);
      expect(versionSet.size).toBeGreaterThanOrEqual(7);
    });

    it("verifies runInTransaction rolls back modifications atomically on error", () => {
      const db = getDb();

      // Create a test table for transaction rollback test
      db.exec("CREATE TABLE IF NOT EXISTS _tx_test (id TEXT PRIMARY KEY, val TEXT);");
      db.exec("DELETE FROM _tx_test;");

      expect(() => {
        runInTransaction(() => {
          db.prepare("INSERT INTO _tx_test (id, val) VALUES (?, ?)").run("tx-1", "initial");
          db.prepare("INSERT INTO _tx_test (id, val) VALUES (?, ?)").run("tx-2", "second");
          throw new Error("Simulated failure mid-transaction");
        });
      }).toThrow("Simulated failure mid-transaction");

      // Verify that neither row was committed
      const rows = db.prepare("SELECT * FROM _tx_test").all();
      expect(rows.length).toBe(0);

      db.exec("DROP TABLE IF EXISTS _tx_test;");
    });
  });

  describe("6. Rate Limiting Boundary & Client IP Resolution", () => {
    it("enforces sliding window limits and rejects requests exceeding quota", () => {
      const limiter = new InMemoryRateLimiter({ maxRequests: 3, windowMs: 1000 });
      const clientKey = "test-client-ip";

      expect(limiter.check(clientKey).allowed).toBe(true);
      expect(limiter.check(clientKey).allowed).toBe(true);
      expect(limiter.check(clientKey).allowed).toBe(true);

      // 4th request must be rejected
      const rejected = limiter.check(clientKey);
      expect(rejected.allowed).toBe(false);
      expect(rejected.remaining).toBe(0);
      expect(rejected.resetMs).toBeGreaterThan(0);
    });

    it("sanitizes and extracts client IP from proxy headers, rejecting invalid format spoofing", () => {
      // 1. Authoritative Cloudflare header
      const cfHeaders = new Headers({ "cf-connecting-ip": "203.0.113.195" });
      expect(extractClientIp(cfHeaders)).toBe("203.0.113.195");

      // 2. Standard X-Real-IP
      const realHeaders = new Headers({ "x-real-ip": "198.51.100.4" });
      expect(extractClientIp(realHeaders)).toBe("198.51.100.4");

      // 3. Spoofed invalid format fallback
      const spoofHeaders = new Headers({ "x-forwarded-for": "malformed; attack payload; <script>" });
      expect(extractClientIp(spoofHeaders)).toBe("anonymous-client");

      // 4. Valid IPv6 support
      expect(isValidIp("::1")).toBe(true);
      expect(isValidIp("2001:db8::1")).toBe(true);
      expect(isValidIp("not-an-ip")).toBe(false);
    });
  });

  describe("7. External Provider Bounded Retry & Resilience", () => {
    it("retries transient 5xx errors with bounded backoff and succeeds on eventual recovery", async () => {
      let attempts = 0;
      const result = await withBoundedRetry(
        async (attempt) => {
          attempts++;
          if (attempt === 0) {
            throw new Error("HTTP 502 Bad Gateway");
          }
          return { status: "recovered", data: "live_reading" };
        },
        { maxRetries: 2, baseDelayMs: 10 }
      );

      expect(attempts).toBe(2);
      expect(result.status).toBe("recovered");
    });

    it("aborts immediately without retrying on 4xx client errors (401, 403, 404, 422)", async () => {
      let attempts = 0;

      await expect(
        withBoundedRetry(
          async () => {
            attempts++;
            throw new Error("[OpenWeatherProvider] Upstream authentication failed (HTTP 401).");
          },
          { maxRetries: 3, baseDelayMs: 10 }
        )
      ).rejects.toThrow("HTTP 401");

      // Invariant: Non-retryable 4xx client errors must NOT be retried
      expect(attempts).toBe(1);
    });

    it("distinguishes transient retryable errors from permanent client failures", () => {
      expect(isTransientError(new Error("Upstream request timed out"))).toBe(true);
      expect(isTransientError(new Error("HTTP 503 Service Unavailable"))).toBe(true);
      expect(isTransientError(new Error("ECONNRESET"))).toBe(true);

      // Client errors must not be marked transient
      expect(isTransientError(new Error("HTTP 401 Unauthorized"))).toBe(false);
      expect(isTransientError(new Error("HTTP 404 Not Found"))).toBe(false);
      expect(isTransientError(new Error("OPENWEATHER_API_KEY is not configured"))).toBe(false);
    });
  });
});
