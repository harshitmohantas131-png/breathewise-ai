import { NextRequest, NextResponse } from "next/server";
import { participationRepository } from "@/lib/community/participation-repository";
import { campaignRepository } from "@/lib/community/campaign-repository";
import { getSessionFromRequest, verifyCommunityAccess } from "@/lib/auth/session-manager";
import { RecordParticipationSchema } from "@/lib/validation/community-persistence-schema";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";

export const dynamic = "force-dynamic";
const MAX_PAYLOAD_BYTES = 32 * 1024;

export async function GET(request: NextRequest) {
  try {
    const clientIp = extractClientIp(request.headers);
    const rate = campaignRateLimiter.check(clientIp);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded.", code: "RATE_LIMITED" }, { status: 429 });
    }

    const { searchParams } = new URL(request.url);
    const campaignId = searchParams.get("campaignId");
    const activityId = searchParams.get("activityId");
    const userId = searchParams.get("userId");

    let records: ReturnType<typeof participationRepository.getByCampaignId> = [];

    if (activityId) {
      records = participationRepository.getByActivityId(activityId);
    } else if (campaignId) {
      records = participationRepository.getByCampaignId(campaignId);
    } else if (userId) {
      records = participationRepository.getByUserId(userId);
    } else {
      return NextResponse.json(
        { error: "Must provide 'campaignId', 'activityId', or 'userId'.", code: "MISSING_PARAM" },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: true, records, total: records.length },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Participation GET] Error:", error);
    return NextResponse.json({ error: "Failed to retrieve participation records.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const clientIp = extractClientIp(request.headers);
    const rate = campaignRateLimiter.check(clientIp);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded.", code: "RATE_LIMITED" }, { status: 429 });
    }

    const sessionContext = getSessionFromRequest(request);
    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_PAYLOAD_BYTES) {
      return NextResponse.json({ error: "Payload exceeds 32 KB limit.", code: "PAYLOAD_TOO_LARGE" }, { status: 413 });
    }

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Malformed JSON.", code: "INVALID_JSON" }, { status: 400 });
    }

    const validation = RecordParticipationSchema.safeParse(parsedBody);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed.", code: "VALIDATION_ERROR", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const campaign = campaignRepository.getById(validation.data.campaignId);
    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found.", code: "NOT_FOUND" }, { status: 404 });
    }

    const userId = sessionContext?.user.id || "user-resident-contributor";
    const contributorName = sessionContext?.user.displayName || validation.data.contributorName;

    // RBAC: Requires at least CONTRIBUTOR role
    if (sessionContext) {
      try {
        verifyCommunityAccess(sessionContext.user.id, campaign.communityId, "contributor");
      } catch (authErr: unknown) {
        const msg = authErr instanceof Error ? authErr.message : "Forbidden";
        return NextResponse.json({ error: msg, code: "FORBIDDEN" }, { status: 403 });
      }
    }

    // Determine verification status:
    // Contributors can only self-report. Only organizers or owners can record organizer_recorded.
    let verificationStatus = validation.data.verificationStatus;
    if (sessionContext?.role === "contributor" || !sessionContext) {
      verificationStatus = "self_reported";
    }

    try {
      const record = participationRepository.record({
        activityId: validation.data.activityId,
        campaignId: validation.data.campaignId,
        userId,
        contributorName,
        contributionType: validation.data.contributionType,
        quantity: validation.data.quantity,
        unit: validation.data.unit,
        verificationStatus,
        notes: validation.data.notes,
        recordedBy: userId,
        communityId: campaign.communityId,
      });

      return NextResponse.json(
        {
          success: true,
          message: "Voluntary participation recorded successfully.",
          record,
          nonVerificationNotice:
            "Self-reported participation is not independently verified environmental impact.",
        },
        { status: 201, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    } catch (dupErr: unknown) {
      const msg = dupErr instanceof Error ? dupErr.message : "Duplicate submission.";
      return NextResponse.json({ error: msg, code: "DUPLICATE_SUBMISSION" }, { status: 409 });
    }
  } catch (error) {
    console.error("[Participation POST] Error:", error);
    return NextResponse.json({ error: "Failed to record participation.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
