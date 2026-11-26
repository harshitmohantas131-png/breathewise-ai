import { NextRequest, NextResponse } from "next/server";
import { participationRepository } from "@/lib/community/participation-repository";
import { campaignRepository } from "@/lib/community/campaign-repository";
import { getSessionFromRequest, verifyCommunityAccess, hasMinimumRole } from "@/lib/auth/session-manager";
import { CorrectParticipationSchema } from "@/lib/validation/community-persistence-schema";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";
import { validateCsrfOrigin } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_PAYLOAD_BYTES = 32 * 1024;

export async function PATCH(
  request: NextRequest,
  { params }: { params: { recordId: string } }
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

    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json(
        { error: "Authentication required to submit corrections.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const { recordId } = params;
    const existing = participationRepository.getById(recordId);
    if (!existing) {
      return NextResponse.json({ error: `Participation record '${recordId}' not found.`, code: "NOT_FOUND" }, { status: 404 });
    }

    const campaign = campaignRepository.getById(existing.campaignId);
    if (!campaign) {
      return NextResponse.json({ error: "Associated campaign not found.", code: "NOT_FOUND" }, { status: 404 });
    }
    const communityId = campaign.communityId;

    // Cross-community check
    try {
      verifyCommunityAccess(sessionContext.user.id, communityId);
    } catch {
      return NextResponse.json(
        { error: "Access denied to cross-community participation.", code: "CROSS_COMMUNITY_DENIED" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    // Authorization: User must either be the original contributor, or an organizer/owner of this community
    const isOwnerOrOrg = hasMinimumRole(sessionContext.role, "organizer");
    const isOriginalContributor = sessionContext.user.id === existing.userId;
    if (!isOwnerOrOrg && !isOriginalContributor) {
      return NextResponse.json(
        { error: "Only the original contributor or community organizers may submit a correction.", code: "FORBIDDEN" },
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
      if (
        (b.id && b.id !== recordId) ||
        (b.recordId && b.recordId !== recordId) ||
        (b.originalRecordId && b.originalRecordId !== recordId)
      ) {
        return NextResponse.json(
          {
            error: "Resource-ID substitution detected: body record ID does not match route parameter.",
            code: "RESOURCE_ID_MISMATCH",
          },
          { status: 400, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }
    }

    const validation = CorrectParticipationSchema.safeParse(parsedBody);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed.", code: "VALIDATION_ERROR", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const correction = participationRepository.correct({
      originalRecordId: recordId,
      quantity: validation.data.quantity,
      unit: validation.data.unit,
      correctionReason: validation.data.correctionReason,
      actingUserId,
      communityId,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Correction recorded in auditable ledger.",
        correction,
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Participation Correction PATCH] Error:", error);
    return NextResponse.json({ error: "Failed to correct participation record.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { recordId: string } }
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

    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json(
        { error: "Authentication required to withdraw contributions.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const { recordId } = params;
    const existing = participationRepository.getById(recordId);
    if (!existing) {
      return NextResponse.json({ error: `Participation record '${recordId}' not found.`, code: "NOT_FOUND" }, { status: 404 });
    }

    const campaign = campaignRepository.getById(existing.campaignId);
    if (!campaign) {
      return NextResponse.json({ error: "Associated campaign not found.", code: "NOT_FOUND" }, { status: 404 });
    }
    const communityId = campaign.communityId;

    try {
      verifyCommunityAccess(sessionContext.user.id, communityId);
    } catch {
      return NextResponse.json(
        { error: "Access denied to cross-community participation.", code: "CROSS_COMMUNITY_DENIED" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const isOwnerOrOrg = hasMinimumRole(sessionContext.role, "organizer");
    const isOriginalContributor = sessionContext.user.id === existing.userId;
    if (!isOwnerOrOrg && !isOriginalContributor) {
      return NextResponse.json(
        { error: "Only the original contributor or community organizers may withdraw a contribution.", code: "FORBIDDEN" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const actingUserId = sessionContext.user.id;
    const withdrawn = participationRepository.withdraw(recordId, actingUserId, communityId);
    return NextResponse.json(
      { success: withdrawn, message: "Record withdrawn in accordance with privacy rules.", recordId },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Participation DELETE] Error:", error);
    return NextResponse.json({ error: "Failed to withdraw participation record.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
