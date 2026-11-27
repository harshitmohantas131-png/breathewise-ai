import { NextRequest, NextResponse } from "next/server";
import { predictiveRepository } from "@/lib/predictive/predictive-repository";
import { QueryRiskSchema } from "@/lib/validation/predictive-schema";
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
        { error: "Authentication required to retrieve predictive risk assessments.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const { searchParams } = new URL(request.url);
    const parsed = QueryRiskSchema.safeParse({
      locationId: searchParams.get("locationId") || "delhi-anand-vihar",
      horizon: searchParams.get("horizon") || undefined,
      limit: searchParams.get("limit") || 20,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid query parameters.", code: "VALIDATION_ERROR", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { locationId, horizon, limit } = parsed.data;

    const assessments = predictiveRepository.getRiskAssessmentsByLocation(locationId, {
      horizon,
      limit,
    });
    const latest = predictiveRepository.getLatestRiskAssessment(locationId, horizon);

    return NextResponse.json(
      {
        success: true,
        locationId,
        latestAssessment: latest,
        assessments,
        count: assessments.length,
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Predictive Risk GET] Error:", error);
    return NextResponse.json(
      { error: "Failed to retrieve predictive risk assessments.", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
