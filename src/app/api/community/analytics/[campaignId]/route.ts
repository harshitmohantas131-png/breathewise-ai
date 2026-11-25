import { NextRequest, NextResponse } from "next/server";
import { computeCampaignAnalytics } from "@/lib/community/analytics-engine";
import { campaignRepository } from "@/lib/community/campaign-repository";
import { getSessionFromRequest, verifyCommunityAccess } from "@/lib/auth/session-manager";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    const clientIp = extractClientIp(request.headers);
    const rate = campaignRateLimiter.check(clientIp);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded.", code: "RATE_LIMITED" }, { status: 429 });
    }

    const { campaignId } = params;
    const campaign = campaignRepository.getById(campaignId);
    if (!campaign) {
      return NextResponse.json({ error: `Campaign '${campaignId}' not found.`, code: "NOT_FOUND" }, { status: 404 });
    }

    const sessionContext = getSessionFromRequest(request);

    // Private campaign protection:
    // If a campaign is designated private, only authenticated members of that community may access analytics.
    if (campaign.isPublic === false) {
      if (!sessionContext) {
        return NextResponse.json(
          { error: "Authentication required to access private community analytics.", code: "UNAUTHORIZED" },
          { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
      try {
        verifyCommunityAccess(sessionContext.user.id, campaign.communityId);
      } catch {
        return NextResponse.json(
          { error: "Access denied to private community campaign analytics.", code: "CROSS_COMMUNITY_DENIED" },
          { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
    } else if (sessionContext && sessionContext.activeCommunity.id !== campaign.communityId) {
      // Cross-community access check if authenticated
      try {
        verifyCommunityAccess(sessionContext.user.id, campaign.communityId);
      } catch {
        return NextResponse.json(
          { error: "Access denied to cross-community analytics.", code: "CROSS_COMMUNITY_DENIED" },
          { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
    }

    const analytics = computeCampaignAnalytics(campaignId);

    return NextResponse.json(
      { success: true, analytics },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Campaign Analytics GET] Error:", error);
    return NextResponse.json({ error: "Failed to compute campaign analytics.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
