import { NextRequest, NextResponse } from "next/server";
import { QueryBacktestSchema } from "@/lib/validation/predictive-schema";
import { predictiveRepository } from "@/lib/predictive/predictive-repository";
import { HistoricalBacktestingEngine } from "@/lib/predictive/backtesting-engine";
import { COMMUNITY_MONITORING_LOCATIONS } from "@/lib/community/location-registry";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const clientIp = extractClientIp(request.headers);
  const rate = campaignRateLimiter.check(clientIp);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many backtest requests. Please try again shortly.", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

  const url = new URL(request.url);
  const rawParams = {
    locationId: url.searchParams.get("locationId") || "",
    pollutant: url.searchParams.get("pollutant") || "PM2.5",
    horizon: url.searchParams.get("horizon") || "6h",
    limit: url.searchParams.get("limit") || "48",
    stepHours: url.searchParams.get("stepHours") || "1",
    minPaired: url.searchParams.get("minPaired") || "3",
    targetToleranceMinutes: url.searchParams.get("targetToleranceMinutes") || undefined,
  };

  const parsed = QueryBacktestSchema.safeParse(rawParams);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query parameters for backtest", details: parsed.error.format(), code: "INVALID_QUERY_PARAMS" },
      { status: 400 }
    );
  }

  const { locationId, pollutant, horizon, limit, stepHours, minPaired, targetToleranceMinutes } = parsed.data;

  const locMeta = COMMUNITY_MONITORING_LOCATIONS.find((l) => l.id === locationId);
  const geographicReference = locMeta ? `${locMeta.name} (${locMeta.neighborhood})` : locationId;

  const observations = predictiveRepository.getObservationsForLocation(locationId, {
    pollutant,
    limit,
  });

  const report = HistoricalBacktestingEngine.runBacktest({
    locationId,
    geographicReference,
    pollutant,
    horizon,
    observations,
    options: {
      stepHours,
      minPairedSamplesForMetrics: minPaired,
      targetToleranceMinutes,
    },
  });

  return NextResponse.json(report, {
    status: 200,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
