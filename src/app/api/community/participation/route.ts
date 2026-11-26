import { NextRequest, NextResponse } from "next/server";
import { participationRepository } from "@/lib/community/participation-repository";
import { campaignRepository } from "@/lib/community/campaign-repository";
import { activityRepository } from "@/lib/community/activity-repository";
import { getSessionFromRequest, verifyCommunityAccess, hasMinimumRole } from "@/lib/auth/session-manager";
import { RecordParticipationSchema } from "@/lib/validation/community-persistence-schema";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";
import { validateCsrfOrigin } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_PAYLOAD_BYTES = 32 * 1024;

export async function GET(request: NextRequest) {
  try {
    const clientIp = extractClientIp(request.headers);
    const rate = campaignRateLimiter.check(clientIp);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded.", code: "RATE_LIMITED" }, { status: 429 });
    }

    // PRIVACY AUDIT ENFORCEMENT:
    // Participation records contain personal contribution logs and MUST NEVER be exposed publicly.
    // Authentication and verified community membership are strictly required.
    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json(
        { error: "Authentication required to access participation records.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const { searchParams } = new URL(request.url);
    const campaignId = searchParams.get("campaignId");
    const activityId = searchParams.get("activityId");
    const userId = searchParams.get("userId");

    let records: ReturnType<typeof participationRepository.getByCampaignId> = [];

    if (activityId) {
      const activity = activityRepository.getById(activityId);
      if (!activity) {
        return NextResponse.json({ error: `Activity '${activityId}' not found.`, code: "NOT_FOUND" }, { status: 404 });
      }
      const campaign = campaignRepository.getById(activity.campaignId);
      if (!campaign) {
        return NextResponse.json({ error: `Associated campaign not found.`, code: "NOT_FOUND" }, { status: 404 });
      }
      try {
        verifyCommunityAccess(sessionContext.user.id, campaign.communityId);
      } catch (authErr: unknown) {
        const msg = authErr instanceof Error ? authErr.message : "Access denied to cross-community participation.";
        return NextResponse.json({ error: msg, code: "CROSS_COMMUNITY_DENIED" }, { status: 403 });
      }
      records = participationRepository.getByActivityId(activityId);
    } else if (campaignId) {
      const campaign = campaignRepository.getById(campaignId);
      if (!campaign) {
        return NextResponse.json({ error: `Campaign '${campaignId}' not found.`, code: "NOT_FOUND" }, { status: 404 });
      }
      try {
        verifyCommunityAccess(sessionContext.user.id, campaign.communityId);
      } catch (authErr: unknown) {
        const msg = authErr instanceof Error ? authErr.message : "Access denied to cross-community participation.";
        return NextResponse.json({ error: msg, code: "CROSS_COMMUNITY_DENIED" }, { status: 403 });
      }
      records = participationRepository.getByCampaignId(campaignId);
    } else if (userId) {
      // Individual privacy protection:
      // Regular contributors can only inspect their own personal contribution records.
      // Organizers/Owners may inspect records of members in their community.
      if (userId !== sessionContext.user.id && !hasMinimumRole(sessionContext.role, "organizer")) {
        return NextResponse.json(
          { error: "Insufficient permissions to inspect another member's contribution records.", code: "FORBIDDEN" },
          { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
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

    const csrfCheck = validateCsrfOrigin(request);
    if (!csrfCheck.valid) {
      return NextResponse.json(
        { error: csrfCheck.reason || "CSRF origin validation failed.", code: "CSRF_ORIGIN_MISMATCH" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json(
        { error: "Authentication required to record voluntary participation.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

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

    // Explicit check for forged independent verification
    if (
      typeof parsedBody === "object" &&
      parsedBody !== null &&
      "verificationStatus" in parsedBody &&
      (parsedBody as { verificationStatus: unknown }).verificationStatus === "independently_verified"
    ) {
      return NextResponse.json(
        {
          error: "Clients cannot assign 'independently_verified' status. Independent verification requires documented physical evidence and authorized third-party audit workflows.",
          code: "FORGED_VERIFICATION_STATUS",
        },
        { status: 400, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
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

    const activity = activityRepository.getById(validation.data.activityId);
    if (!activity) {
      return NextResponse.json({ error: "Activity not found.", code: "NOT_FOUND" }, { status: 404 });
    }

    // Resource-ID substitution defense: verify activity belongs to the specified campaign
    if (activity.campaignId !== campaign.id) {
      return NextResponse.json(
        {
          error: "Resource-ID substitution detected: activity does not belong to the specified campaign.",
          code: "RESOURCE_ID_MISMATCH",
        },
        { status: 400, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    // RBAC: Requires at least CONTRIBUTOR role in this campaign's community (Viewers get 403)
    try {
      verifyCommunityAccess(sessionContext.user.id, campaign.communityId, "contributor");
    } catch (authErr: unknown) {
      const msg = authErr instanceof Error ? authErr.message : "Forbidden";
      return NextResponse.json(
        { error: msg, code: "FORBIDDEN" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const userId = sessionContext.user.id;
    const contributorName = sessionContext.user.displayName;

    // Determine verification status:
    // Contributors can only record self_reported. Organizers/Owners can record organizer_recorded.
    let verificationStatus: "self_reported" | "organizer_recorded" = "self_reported";
    if (validation.data.verificationStatus === "organizer_recorded" && hasMinimumRole(sessionContext.role, "organizer")) {
      verificationStatus = "organizer_recorded";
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
