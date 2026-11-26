import { NextRequest, NextResponse } from "next/server";
import { observationRepository } from "@/lib/community/observation-repository";
import { CorrectObservationSchema } from "@/lib/validation/community-intervention-schema";
import { getSessionFromRequest, verifyCommunityAccess } from "@/lib/auth/session-manager";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";
import { validateCsrfOrigin } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_PAYLOAD_BYTES = 32 * 1024;

export async function PATCH(
  request: NextRequest,
  { params }: { params: { observationId: string } }
) {
  try {
    const clientIp = extractClientIp(request.headers);
    const rate = campaignRateLimiter.check(clientIp);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded.", code: "RATE_LIMITED" }, { status: 429 });
    }

    if (!validateCsrfOrigin(request)) {
      return NextResponse.json(
        { error: "Cross-Site Request Forgery validation failed.", code: "CSRF_FAILED" },
        { status: 403 }
      );
    }

    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json(
        { error: "Authentication required to correct an observation.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { observationId } = params;
    const existing = observationRepository.getById(observationId);
    if (!existing) {
      return NextResponse.json(
        { error: `Observation with ID '${observationId}' not found.`, code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    let membership;
    try {
      membership = verifyCommunityAccess(sessionContext.user.id, existing.communityId);
    } catch {
      return NextResponse.json(
        { error: "Access denied to cross-community observation.", code: "CROSS_COMMUNITY_DENIED" },
        { status: 403 }
      );
    }

    // Role & Ownership Guard:
    // Either the original contributor (recordedBy === user.id) OR an organizer/owner can issue a correction
    const isOwnerOrOrganizer = membership.role === "owner" || membership.role === "organizer";
    const isOriginalRecorder = existing.recordedBy === sessionContext.user.id;

    if (!isOwnerOrOrganizer && !isOriginalRecorder) {
      return NextResponse.json(
        {
          error: "You can only correct observations that you personally recorded, unless you are an organizer or owner.",
          code: "INSUFFICIENT_PERMISSIONS",
        },
        { status: 403 }
      );
    }

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_PAYLOAD_BYTES) {
      return NextResponse.json({ error: "Payload exceeds 32KB limit.", code: "PAYLOAD_TOO_LARGE" }, { status: 413 });
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Malformed JSON payload.", code: "INVALID_JSON" }, { status: 400 });
    }

    const parseResult = CorrectObservationSchema.safeParse(parsedJson);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Invalid observation correction parameters.",
          code: "VALIDATION_ERROR",
          details: parseResult.error.flatten(),
        },
        { status: 400 }
      );
    }

    const corrected = observationRepository.correct(
      observationId,
      parseResult.data,
      sessionContext.user.id
    );

    return NextResponse.json(
      {
        success: true,
        observation: corrected,
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Observation Correction PATCH] Error:", error);
    const message = error instanceof Error ? error.message : "Failed to record observation correction.";
    return NextResponse.json({ error: message, code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
