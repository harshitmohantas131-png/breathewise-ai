import { NextRequest, NextResponse } from "next/server";
import { interventionRepository } from "@/lib/community/intervention-repository";
import { outcomeAssessmentRepository } from "@/lib/community/outcome-assessment-repository";
import { InterventionRecommendationEngine } from "@/lib/community/intervention-recommendations";
import { getSessionFromRequest, verifyCommunityAccess } from "@/lib/auth/session-manager";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: { interventionId: string } }
) {
  try {
    const clientIp = extractClientIp(request.headers);
    const rate = campaignRateLimiter.check(clientIp);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded.", code: "RATE_LIMITED" }, { status: 429 });
    }

    const { interventionId } = params;
    const intervention = interventionRepository.getById(interventionId);
    if (!intervention) {
      return NextResponse.json(
        { error: `Intervention with ID '${interventionId}' not found.`, code: "NOT_FOUND" },
        { status: 404, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json(
        { error: "Authentication required to view intervention outcome assessments.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    try {
      verifyCommunityAccess(sessionContext.user.id, intervention.communityId);
    } catch {
      return NextResponse.json(
        { error: "Access denied to cross-community outcome assessments.", code: "CROSS_COMMUNITY_DENIED" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const assessments = outcomeAssessmentRepository.getByInterventionId(interventionId);
    const latestAssessment = assessments.length > 0 ? assessments[0] : null;

    const recommendation = latestAssessment
      ? InterventionRecommendationEngine.generateRecommendation(intervention, latestAssessment)
      : null;

    return NextResponse.json(
      {
        success: true,
        interventionId,
        assessments,
        latestAssessment,
        recommendation,
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Intervention Outcomes GET] Error:", error);
    return NextResponse.json(
      { error: "Failed to retrieve outcome assessments.", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
