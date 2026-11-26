import { NextRequest, NextResponse } from "next/server";
import { activityRepository } from "@/lib/community/activity-repository";
import { campaignRepository } from "@/lib/community/campaign-repository";
import { getSessionFromRequest, verifyCommunityAccess } from "@/lib/auth/session-manager";
import { CreateActivitySchema } from "@/lib/validation/community-persistence-schema";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";
import { validateCsrfOrigin } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const MAX_PAYLOAD_BYTES = 32 * 1024;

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

    // Private Campaign Authorization Guard:
    if (campaign.isPublic === false) {
      if (!sessionContext) {
        return NextResponse.json(
          { error: "Authentication required to view private campaign activities.", code: "UNAUTHORIZED" },
          { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
      try {
        verifyCommunityAccess(sessionContext.user.id, campaign.communityId);
      } catch {
        return NextResponse.json(
          { error: "Access denied to cross-community private campaign activities.", code: "CROSS_COMMUNITY_DENIED" },
          { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
    }

    const activities = activityRepository.getByCampaignId(campaignId);

    return NextResponse.json(
      { success: true, campaignId, activities, total: activities.length },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Campaign Activities GET] Error:", error);
    return NextResponse.json({ error: "Failed to list activities.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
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

    const { campaignId } = params;
    const campaign = campaignRepository.getById(campaignId);
    if (!campaign) {
      return NextResponse.json({ error: `Campaign '${campaignId}' not found.`, code: "NOT_FOUND" }, { status: 404 });
    }

    // RBAC: Requires at least ORGANIZER role
    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json(
        { error: "Authentication required to create a campaign activity.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    try {
      verifyCommunityAccess(sessionContext.user.id, campaign.communityId, "organizer");
    } catch (authErr: unknown) {
      const msg = authErr instanceof Error ? authErr.message : "Forbidden";
      return NextResponse.json(
        { error: msg, code: "FORBIDDEN" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const createdBy = sessionContext.user.id;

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

    // Resource-ID substitution defense
    if (typeof parsedBody === "object" && parsedBody !== null && "campaignId" in parsedBody) {
      const b = parsedBody as Record<string, unknown>;
      if (b.campaignId && b.campaignId !== campaignId) {
        return NextResponse.json(
          { error: "Resource-ID substitution detected: body campaignId does not match route parameter.", code: "RESOURCE_ID_MISMATCH" },
          { status: 400, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
    }

    // Inject campaignId from route parameter if not supplied in body
    if (typeof parsedBody === "object" && parsedBody !== null && !("campaignId" in parsedBody)) {
      (parsedBody as Record<string, unknown>).campaignId = campaignId;
    }

    const validation = CreateActivitySchema.safeParse(parsedBody);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed.", code: "VALIDATION_ERROR", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const created = activityRepository.create({
      ...validation.data,
      campaignId,
      createdBy,
      communityId: campaign.communityId,
    });

    return NextResponse.json(
      { success: true, activity: created },
      { status: 201, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Campaign Activities POST] Error:", error);
    return NextResponse.json({ error: "Failed to create activity.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
