import { NextRequest, NextResponse } from "next/server";
import { predictiveRepository } from "@/lib/predictive/predictive-repository";
import { TrendAnalysisEngine } from "@/lib/predictive/trend-analysis-engine";
import { QueryTrendsSchema } from "@/lib/validation/predictive-schema";
import { getSessionFromRequest } from "@/lib/auth/session-manager";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const clientIp = extractClientIp(request.headers);
    const rate = campaignRateLimiter.check(clientIp);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded.", code: "RATE_LIMITED" }, { status: 429 });
    }

    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json(
        { error: "Authentication required to retrieve air quality trends.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const { searchParams } = new URL(request.url);
    const parsed = QueryTrendsSchema.safeParse({
      locationId: searchParams.get("locationId") || "delhi-anand-vihar",
      pollutant: searchParams.get("pollutant") || "PM2.5",
      windowHours: searchParams.get("windowHours") || 24,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid query parameters.", code: "VALIDATION_ERROR", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { locationId, pollutant, windowHours } = parsed.data;

    const observations = predictiveRepository.getObservationsForLocation(locationId, {
      pollutant,
      limit: windowHours,
    });

    const trend = TrendAnalysisEngine.analyzeTrend(observations);

    return NextResponse.json(
      {
        success: true,
        locationId,
        pollutant,
        trend,
        observations,
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Predictive Trends GET] Error:", error);
    return NextResponse.json(
      { error: "Failed to retrieve trend analysis.", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
