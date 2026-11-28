import { NextRequest, NextResponse } from "next/server";
import { getCorrelationId, withCorrelationHeaders } from "@/lib/observability/correlation";
import { checkDatabaseReadiness } from "@/lib/db/reliability";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Operational Health & Readiness Endpoint (Level 11 Audited)
 *
 * Requirements:
 * 1. Liveness (?type=liveness or default):
 *    - Verifies process execution and event loop responsiveness.
 *    - Does NOT depend on external APIs or database availability.
 *    - Returns HTTP 200 OK.
 * 2. Readiness (?type=readiness):
 *    - Verifies dependencies genuinely required for application operation (SQLite persistence).
 *    - If database connectivity fails: safely returns HTTP 503 without leaking paths or credentials.
 *    - External API configurations (OpenWeather, Gemini) are reported as operational dependencies;
 *      missing API keys trigger "degraded" mode with HTTP 200 because deterministic fallback algorithms
 *      ensure the application remains operational.
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const checkType = (searchParams.get("type") || "liveness").toLowerCase();
  const correlationId = getCorrelationId(request.headers);
  const uptimeSeconds = Math.round(process.uptime() * 10) / 10;
  const timestamp = new Date().toISOString();

  // 1. Liveness Check: Process execution confirmation
  if (checkType === "liveness") {
    return NextResponse.json(
      {
        status: "ok",
        check: "liveness",
        application: "BreatheWiseAI",
        version: "0.1.0-level11",
        uptimeSeconds,
        timestamp,
        correlationId,
      },
      {
        status: 200,
        headers: withCorrelationHeaders({ "Cache-Control": "no-store" }, correlationId),
      }
    );
  }

  // 2. Readiness Check: Mandatory operational dependencies
  const dbHealth = checkDatabaseReadiness();
  const isGeminiConfigured = Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0
  );
  const isAqiConfigured = Boolean(
    process.env.OPENWEATHER_API_KEY && process.env.OPENWEATHER_API_KEY.trim().length > 0
  );

  // Database failure is a critical readiness blocker -> HTTP 503
  if (!dbHealth.isReady) {
    return NextResponse.json(
      {
        status: "unhealthy",
        check: "readiness",
        application: "BreatheWiseAI",
        readiness: false,
        uptimeSeconds,
        dependencies: {
          database: {
            status: "unhealthy",
            message: "Database persistence layer unavailable",
          },
          externalProviders: {
            gemini: isGeminiConfigured ? "configured" : "unconfigured",
            openWeather: isAqiConfigured ? "configured" : "unconfigured",
          },
        },
        timestamp,
        correlationId,
      },
      {
        status: 503,
        headers: withCorrelationHeaders({ "Cache-Control": "no-store" }, correlationId),
      }
    );
  }

  // Degraded mode if external provider keys are absent, but application remains operational
  const isDegraded = !isGeminiConfigured || !isAqiConfigured;

  return NextResponse.json(
    {
      status: isDegraded ? "degraded" : "healthy",
      check: "readiness",
      application: "BreatheWiseAI",
      readiness: true,
      uptimeSeconds,
      dependencies: {
        database: {
          status: "healthy",
          schemaVersion: dbHealth.checks.schemaVersion,
          appliedMigrations: dbHealth.checks.appliedMigrationsCount,
          foreignKeysEnforced: dbHealth.checks.pragmaForeignKeys,
          busyTimeoutMs: dbHealth.checks.pragmaBusyTimeout,
        },
        externalProviders: {
          gemini: isGeminiConfigured ? "configured" : "unconfigured_fallback_available",
          openWeather: isAqiConfigured ? "configured" : "unconfigured_fallback_available",
        },
      },
      timestamp,
      correlationId,
    },
    {
      status: 200,
      headers: withCorrelationHeaders({ "Cache-Control": "no-store" }, correlationId),
    }
  );
}
