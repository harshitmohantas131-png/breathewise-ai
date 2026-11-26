import { NextRequest, NextResponse } from "next/server";
import { activityRepository } from "@/lib/community/activity-repository";
import { campaignRepository } from "@/lib/community/campaign-repository";
import { getSessionFromRequest, verifyCommunityAccess } from "@/lib/auth/session-manager";
import { UpdateActivitySchema } from "@/lib/validation/community-persistence-schema";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";
import { validateCsrfOrigin } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const MAX_PAYLOAD_BYTES = 32 * 1024;

export async function GET(
  request: NextRequest,
  { params }: { params: { activityId: string } }
) {
  try {
    const clientIp = extractClientIp(request.headers);
    const rate = campaignRateLimiter.check(clientIp);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded.", code: "RATE_LIMITED" }, { status: 429 });
    }

    const { activityId } = params;
    const activity = activityRepository.getById(activityId);

    if (!activity) {
      return NextResponse.json({ error: `Activity '${activityId}' not found.`, code: "NOT_FOUND" }, { status: 404 });
    }

    const campaign = campaignRepository.getById(activity.campaignId);
    if (!campaign) {
      return NextResponse.json({ error: "Associated campaign not found.", code: "NOT_FOUND" }, { status: 404 });
    }

    const sessionContext = getSessionFromRequest(request);

    // Private Campaign / Activity Authorization Guard:
    if (campaign.isPublic === false) {
      if (!sessionContext) {
        return NextResponse.json(
          { error: "Authentication required to view private activity.", code: "UNAUTHORIZED" },
          { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
      try {
        verifyCommunityAccess(sessionContext.user.id, campaign.communityId);
      } catch {
        return NextResponse.json(
          { error: "Access denied to cross-community private activity.", code: "CROSS_COMMUNITY_DENIED" },
          { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
    }

    return NextResponse.json(
      { success: true, activity },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Activity GET] Error:", error);
    return NextResponse.json({ error: "Failed to retrieve activity.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { activityId: string } }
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

    const { activityId } = params;
    const existing = activityRepository.getById(activityId);
    if (!existing) {
      return NextResponse.json({ error: `Activity '${activityId}' not found.`, code: "NOT_FOUND" }, { status: 404 });
    }

    const campaign = campaignRepository.getById(existing.campaignId);
    if (!campaign) {
      return NextResponse.json({ error: "Associated campaign not found.", code: "NOT_FOUND" }, { status: 404 });
    }
    const communityId = campaign.communityId;

    // RBAC: Requires at least ORGANIZER role
    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json(
        { error: "Authentication required to update an activity.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    try {
      verifyCommunityAccess(sessionContext.user.id, communityId, "organizer");
    } catch (authErr: unknown) {
      const msg = authErr instanceof Error ? authErr.message : "Forbidden";
      return NextResponse.json(
        { error: msg, code: "FORBIDDEN" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const actingUserId = sessionContext.user.id;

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
    if (typeof parsedBody === "object" && parsedBody !== null) {
      const b = parsedBody as Record<string, unknown>;
      if ((b.id && b.id !== activityId) || (b.activityId && b.activityId !== activityId)) {
        return NextResponse.json(
          { error: "Resource-ID substitution detected: body ID does not match route parameter.", code: "RESOURCE_ID_MISMATCH" },
          { status: 400, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
      if (b.campaignId && b.campaignId !== existing.campaignId) {
        return NextResponse.json(
          { error: "Resource-ID substitution detected: cannot reassign activity to a different campaign.", code: "RESOURCE_ID_MISMATCH" },
          { status: 400, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
    }

    const validation = UpdateActivitySchema.safeParse(parsedBody);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed.", code: "VALIDATION_ERROR", issues: validation.error.issues },
        { status: 400 }
      );
    }

    try {
      const updated = activityRepository.update(activityId, validation.data, actingUserId, communityId);
      return NextResponse.json(
        { success: true, activity: updated },
        { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    } catch (transitionErr: unknown) {
      const msg = transitionErr instanceof Error ? transitionErr.message : "Invalid transition.";
      return NextResponse.json({ error: msg, code: "INVALID_STATUS_TRANSITION" }, { status: 400 });
    }
  } catch (error) {
    console.error("[Activity PATCH] Error:", error);
    return NextResponse.json({ error: "Failed to update activity.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { activityId: string } }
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

    const { activityId } = params;
    const existing = activityRepository.getById(activityId);
    if (!existing) {
      return NextResponse.json({ error: `Activity '${activityId}' not found.`, code: "NOT_FOUND" }, { status: 404 });
    }

    const campaign = campaignRepository.getById(existing.campaignId);
    if (!campaign) {
      return NextResponse.json({ error: "Associated campaign not found.", code: "NOT_FOUND" }, { status: 404 });
    }
    const communityId = campaign.communityId;

    // RBAC: Requires OWNER role
    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json(
        { error: "Authentication required to delete an activity.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    try {
      verifyCommunityAccess(sessionContext.user.id, communityId, "owner");
    } catch (authErr: unknown) {
      const msg = authErr instanceof Error ? authErr.message : "Forbidden";
      return NextResponse.json(
        { error: msg, code: "FORBIDDEN" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const actingUserId = sessionContext.user.id;

    try {
      const deleted = activityRepository.delete(activityId, actingUserId, communityId);
      return NextResponse.json(
        { success: deleted, message: "Activity deleted successfully.", activityId },
        { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    } catch (delErr: unknown) {
      const msg = delErr instanceof Error ? delErr.message : "Deletion forbidden.";
      return NextResponse.json({ error: msg, code: "ACTIVITY_DELETE_FORBIDDEN" }, { status: 400 });
    }
  } catch (error) {
    console.error("[Activity DELETE] Error:", error);
    return NextResponse.json({ error: "Failed to delete activity.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
