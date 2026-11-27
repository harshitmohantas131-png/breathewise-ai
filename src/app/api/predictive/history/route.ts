import { NextRequest, NextResponse } from "next/server";
import { predictiveRepository } from "@/lib/predictive/predictive-repository";
import { getSessionFromRequest } from "@/lib/auth/session-manager";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const QueryHistorySchema = z.object({
  locationId: z.string().trim().min(1, "locationId is required").max(100),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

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
        { error: "Authentication required to retrieve prediction history.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const { searchParams } = new URL(request.url);
    const parsed = QueryHistorySchema.safeParse({
      locationId: searchParams.get("locationId") || "delhi-anand-vihar",
      limit: searchParams.get("limit") || 20,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid query parameters.", code: "VALIDATION_ERROR", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { locationId, limit } = parsed.data;
    const history = predictiveRepository.getPredictionHistory(locationId, limit);

    return NextResponse.json(
      {
        success: true,
        locationId,
        history,
        count: history.length,
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Predictive History GET] Error:", error);
    return NextResponse.json(
      { error: "Failed to retrieve prediction history.", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
