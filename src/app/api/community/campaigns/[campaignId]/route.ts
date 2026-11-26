import { NextRequest, NextResponse } from "next/server";
import { campaignRepository, PERSISTENCE_DISCLOSURE } from "@/lib/community/campaign-repository";
import { getSessionFromRequest, verifyCommunityAccess } from "@/lib/auth/session-manager";
import { UpdatePersistentCampaignSchema } from "@/lib/validation/community-persistence-schema";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";
import { getStorageMode } from "@/lib/db/connection";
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
      return NextResponse.json(
        { error: `Campaign with ID '${campaignId}' not found.`, code: "NOT_FOUND" },
        { status: 404, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const sessionContext = getSessionFromRequest(request);

    // Private Campaign Authorization Guard:
    // If a campaign is designated private, only authenticated members of that community may access it.
    if (campaign.isPublic === false) {
      if (!sessionContext) {
        return NextResponse.json(
          { error: "Authentication required to view private community campaign.", code: "UNAUTHORIZED" },
          { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
      try {
        verifyCommunityAccess(sessionContext.user.id, campaign.communityId);
      } catch {
        return NextResponse.json(
          { error: "Access denied to cross-community private campaign.", code: "CROSS_COMMUNITY_DENIED" },
          { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
    }

    return NextResponse.json(
      {
        success: true,
        campaign,
        storageMode: getStorageMode(),
        persistenceDisclosure: PERSISTENCE_DISCLOSURE,
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Campaign Detail GET] Error:", error);
    return NextResponse.json({ error: "Failed to retrieve campaign.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function PATCH(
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
    const existing = campaignRepository.getById(campaignId);
    if (!existing) {
      return NextResponse.json({ error: `Campaign '${campaignId}' not found.`, code: "NOT_FOUND" }, { status: 404 });
    }

    // RBAC: Requires at least ORGANIZER role in the campaign's community
    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json(
        { error: "Authentication required to update campaign.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    try {
      verifyCommunityAccess(sessionContext.user.id, existing.communityId, "organizer");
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
      if ((b.id && b.id !== campaignId) || (b.campaignId && b.campaignId !== campaignId)) {
        return NextResponse.json(
          { error: "Resource-ID substitution detected: body ID does not match route parameter.", code: "RESOURCE_ID_MISMATCH" },
          { status: 400, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
    }

    const validation = UpdatePersistentCampaignSchema.safeParse(parsedBody);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed.", code: "VALIDATION_ERROR", issues: validation.error.issues },
        { status: 400 }
      );
    }

    try {
      const updated = campaignRepository.updateStatus(
        campaignId,
        validation.data.status,
        validation.data.notes,
        actingUserId
      );

      return NextResponse.json(
        {
          success: true,
          campaign: updated,
          persistenceDisclosure: PERSISTENCE_DISCLOSURE,
          storageMode: getStorageMode(),
        },
        { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    } catch (transitionErr: unknown) {
      const msg = transitionErr instanceof Error ? transitionErr.message : "Invalid transition.";
      return NextResponse.json({ error: msg, code: "INVALID_STATUS_TRANSITION" }, { status: 400 });
    }
  } catch (error) {
    console.error("[Campaign Detail PATCH] Error:", error);
    return NextResponse.json({ error: "Failed to update campaign.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function DELETE(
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
    const existing = campaignRepository.getById(campaignId);
    if (!existing) {
      return NextResponse.json({ error: `Campaign '${campaignId}' not found.`, code: "NOT_FOUND" }, { status: 404 });
    }

    // RBAC: Only OWNER can delete a campaign
    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json(
        { error: "Authentication required to delete a campaign.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    try {
      verifyCommunityAccess(sessionContext.user.id, existing.communityId, "owner");
    } catch (authErr: unknown) {
      const msg = authErr instanceof Error ? authErr.message : "Forbidden";
      return NextResponse.json(
        { error: msg, code: "FORBIDDEN" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const actingUserId = sessionContext.user.id;

    try {
      const deleted = campaignRepository.delete(campaignId, actingUserId);
      if (!deleted) {
        return NextResponse.json({ error: "Failed to delete campaign.", code: "DELETE_FAILED" }, { status: 400 });
      }

      return NextResponse.json(
        { success: true, message: "Campaign deleted successfully.", campaignId },
        { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    } catch (delErr: unknown) {
      const msg = delErr instanceof Error ? delErr.message : "Deletion forbidden.";
      return NextResponse.json({ error: msg, code: "DELETION_FORBIDDEN" }, { status: 400 });
    }
  } catch (error) {
    console.error("[Campaign Detail DELETE] Error:", error);
    return NextResponse.json({ error: "Failed to delete campaign.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
