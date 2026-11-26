import { NextRequest, NextResponse } from "next/server";
import {
  extractClientIp,
  campaignRateLimiter,
} from "@/lib/security/rate-limiter";
import {
  CreateCampaignRequestSchema,
  UpdateCampaignStatusSchema,
} from "@/lib/validation/community-action-schema";
import {
  campaignStore,
  IN_MEMORY_PERSISTENCE_DISCLOSURE,
} from "@/lib/community/campaign-manager";
import { campaignRepository, PERSISTENCE_DISCLOSURE } from "@/lib/community/campaign-repository";
import { getStorageMode } from "@/lib/db/connection";
import { getSessionFromRequest, verifyCommunityAccess } from "@/lib/auth/session-manager";
import { validateCsrfOrigin } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_PAYLOAD_BYTES = 32 * 1024;

export async function GET(request: NextRequest) {
  try {
    const clientIp = extractClientIp(request.headers);
    const rateResult = campaignRateLimiter.check(clientIp);
    if (!rateResult.allowed) {
      const retryAfterSec = Math.ceil(rateResult.resetMs / 1000);
      return NextResponse.json(
        {
          error: "Too many campaign requests. Please try again shortly.",
          code: "RATE_LIMITED",
        },
        {
          status: 429,
          headers: {
            "Retry-After": retryAfterSec.toString(),
            "Cache-Control": "no-store, no-cache, must-revalidate",
          },
        }
      );
    }

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get("status");
    const groupFilter = searchParams.get("targetGroup");
    const communityFilter = searchParams.get("communityId");

    const sessionContext = getSessionFromRequest(request);
    const targetCommunityId = communityFilter || sessionContext?.activeCommunity.id;

    let isMemberOfTarget = false;
    if (sessionContext && targetCommunityId) {
      try {
        verifyCommunityAccess(sessionContext.user.id, targetCommunityId);
        isMemberOfTarget = true;
      } catch {
        isMemberOfTarget = false;
        // If an authenticated user explicitly requests another community where they have no membership, deny access
        if (communityFilter && sessionContext.activeCommunity.id !== communityFilter) {
          return NextResponse.json(
            { error: "Access denied to cross-community campaigns.", code: "CROSS_COMMUNITY_DENIED" },
            { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
          );
        }
      }
    }

    let campaigns = targetCommunityId
      ? campaignRepository.getAllByCommunity(targetCommunityId, {
          status: statusFilter || undefined,
          targetGroup: groupFilter || undefined,
        })
      : campaignStore.getAll();

    // Privacy & Authorization Enforcement:
    // Unauthenticated callers or non-members can ONLY see public campaigns; private campaigns are strictly suppressed.
    if (!isMemberOfTarget && targetCommunityId) {
      campaigns = campaigns.filter((c) => ("isPublic" in c ? c.isPublic !== false : true));
    }

    if (!targetCommunityId) {
      if (statusFilter) {
        campaigns = campaigns.filter((c) => c.status === statusFilter);
      }
      if (groupFilter) {
        campaigns = campaigns.filter((c) => c.targetParticipantGroup === groupFilter);
      }
    }

    return NextResponse.json(
      {
        success: true,
        campaigns,
        total: campaigns.length,
        storageMode: getStorageMode(),
        persistenceDisclosure: PERSISTENCE_DISCLOSURE,
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error: unknown) {
    console.error("[Campaigns API GET] Unhandled error:", error);
    return NextResponse.json(
      {
        error: "Failed to retrieve community campaigns.",
        code: "INTERNAL_ERROR",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const contentLength = request.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        {
          error: "Request payload too large. Maximum permitted size is 32 KB.",
          code: "PAYLOAD_TOO_LARGE",
        },
        { status: 413 }
      );
    }

    let rawBody: string;
    try {
      rawBody = await request.text();
    } catch {
      return NextResponse.json(
        {
          error: "Failed to read request body stream.",
          code: "STREAM_READ_ERROR",
        },
        { status: 400 }
      );
    }

    const actualByteLength = Buffer.byteLength(rawBody, "utf8");
    if (actualByteLength > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        {
          error: "Request payload too large. Maximum permitted size is 32 KB.",
          code: "PAYLOAD_TOO_LARGE",
        },
        { status: 413 }
      );
    }

    const clientIp = extractClientIp(request.headers);
    const rateResult = campaignRateLimiter.check(clientIp);
    if (!rateResult.allowed) {
      const retryAfterSec = Math.ceil(rateResult.resetMs / 1000);
      return NextResponse.json(
        {
          error: "Rate limit exceeded for campaign creation. Please try again shortly.",
          code: "RATE_LIMITED",
        },
        {
          status: 429,
          headers: {
            "Retry-After": retryAfterSec.toString(),
            "Cache-Control": "no-store, no-cache, must-revalidate",
          },
        }
      );
    }

    let jsonBody: unknown;
    try {
      jsonBody = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        {
          error: "Invalid JSON in request body.",
          code: "MALFORMED_JSON",
        },
        { status: 400 }
      );
    }

    const parsed = CreateCampaignRequestSchema.safeParse(jsonBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Campaign validation failed.",
          code: "INVALID_REQUEST_SCHEMA",
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const csrfCheck = validateCsrfOrigin(request);
    if (!csrfCheck.valid) {
      return NextResponse.json(
        { error: csrfCheck.reason || "CSRF origin validation failed.", code: "CSRF_ORIGIN_MISMATCH" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const sessionContext = getSessionFromRequest(request);
    const communityId =
      (typeof jsonBody === "object" && jsonBody !== null && "communityId" in jsonBody
        ? String((jsonBody as { communityId: unknown }).communityId)
        : null) ||
      sessionContext?.activeCommunity.id ||
      "comm-anand-vihar";

    // RBAC: If authenticated, require at least organizer role
    if (sessionContext) {
      try {
        verifyCommunityAccess(sessionContext.user.id, communityId, "organizer");
      } catch (authErr: unknown) {
        const msg = authErr instanceof Error ? authErr.message : "Forbidden";
        return NextResponse.json(
          { error: msg, code: "FORBIDDEN" },
          { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
    }

    let createdPersistent = null;
    if (sessionContext) {
      createdPersistent = campaignRepository.create({
        ...parsed.data,
        communityId,
        createdBy: sessionContext.user.id,
      });
    }

    const createdStore = campaignStore.create(parsed.data);

    return NextResponse.json(
      {
        success: true,
        campaign: createdPersistent || createdStore,
        storageMode: sessionContext ? getStorageMode() : "in_memory_demo",
        persistenceDisclosure: sessionContext ? PERSISTENCE_DISCLOSURE : IN_MEMORY_PERSISTENCE_DISCLOSURE,
        timestamp: new Date().toISOString(),
      },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error: unknown) {
    console.error("[Campaigns API POST] Unhandled error:", error);
    return NextResponse.json(
      {
        error: "Failed to create community campaign.",
        code: "INTERNAL_ERROR",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const contentLength = request.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        {
          error: "Request payload too large. Maximum permitted size is 32 KB.",
          code: "PAYLOAD_TOO_LARGE",
        },
        { status: 413 }
      );
    }

    let rawBody: string;
    try {
      rawBody = await request.text();
    } catch {
      return NextResponse.json(
        {
          error: "Failed to read request body stream.",
          code: "STREAM_READ_ERROR",
        },
        { status: 400 }
      );
    }

    const actualByteLength = Buffer.byteLength(rawBody, "utf8");
    if (actualByteLength > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        {
          error: "Request payload too large. Maximum permitted size is 32 KB.",
          code: "PAYLOAD_TOO_LARGE",
        },
        { status: 413 }
      );
    }

    const clientIp = extractClientIp(request.headers);
    const rateResult = campaignRateLimiter.check(clientIp);
    if (!rateResult.allowed) {
      const retryAfterSec = Math.ceil(rateResult.resetMs / 1000);
      return NextResponse.json(
        {
          error: "Rate limit exceeded. Please try again shortly.",
          code: "RATE_LIMITED",
        },
        {
          status: 429,
          headers: {
            "Retry-After": retryAfterSec.toString(),
            "Cache-Control": "no-store, no-cache, must-revalidate",
          },
        }
      );
    }

    let jsonBody: unknown;
    try {
      jsonBody = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        {
          error: "Invalid JSON in request body.",
          code: "MALFORMED_JSON",
        },
        { status: 400 }
      );
    }

    const parsed = UpdateCampaignStatusSchema.safeParse(jsonBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Status update validation failed.",
          code: "INVALID_REQUEST_SCHEMA",
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const existingStore = campaignStore.getById(parsed.data.id);
    const existingRepo = campaignRepository.getById(parsed.data.id);
    const existing = existingRepo || existingStore;

    if (!existing) {
      return NextResponse.json(
        {
          error: `Campaign with ID '${parsed.data.id}' not found.`,
          code: "CAMPAIGN_NOT_FOUND",
        },
        { status: 404 }
      );
    }

    if (
      existing.status !== parsed.data.status &&
      !campaignStore.isValidTransition(existing.status, parsed.data.status)
    ) {
      return NextResponse.json(
        {
          error: `Cannot transition campaign from '${existing.status}' to '${parsed.data.status}'. Terminal states ('completed', 'cancelled') cannot be reopened.`,
          code: "INVALID_STATUS_TRANSITION",
        },
        { status: 400 }
      );
    }

    const csrfCheck = validateCsrfOrigin(request);
    if (!csrfCheck.valid) {
      return NextResponse.json(
        { error: csrfCheck.reason || "CSRF origin validation failed.", code: "CSRF_ORIGIN_MISMATCH" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const sessionContext = getSessionFromRequest(request);

    let updatedRepo = null;
    if (existingRepo && sessionContext) {
      try {
        verifyCommunityAccess(sessionContext.user.id, existingRepo.communityId, "organizer");
        updatedRepo = campaignRepository.updateStatus(parsed.data.id, parsed.data.status, parsed.data.notes, sessionContext.user.id);
      } catch (authErr: unknown) {
        const msg = authErr instanceof Error ? authErr.message : "Forbidden";
        return NextResponse.json(
          { error: msg, code: "FORBIDDEN" },
          { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
    }

    const updatedStore = campaignStore.updateStatus(
      parsed.data.id,
      parsed.data.status,
      parsed.data.notes
    );

    const updated = updatedRepo || updatedStore;

    if (!updated) {
      return NextResponse.json(
        {
          error: `Failed to update campaign status.`,
          code: "STATUS_UPDATE_FAILED",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        campaign: updated,
        storageMode: updatedRepo ? getStorageMode() : "in_memory_demo",
        persistenceDisclosure: updatedRepo ? PERSISTENCE_DISCLOSURE : IN_MEMORY_PERSISTENCE_DISCLOSURE,
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error: unknown) {
    console.error("[Campaigns API PATCH] Unhandled error:", error);
    return NextResponse.json(
      {
        error: "Failed to update campaign status.",
        code: "INTERNAL_ERROR",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  }
}
