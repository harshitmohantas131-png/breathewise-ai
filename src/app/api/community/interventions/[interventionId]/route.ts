import { NextRequest, NextResponse } from "next/server";
import { interventionRepository } from "@/lib/community/intervention-repository";
import { UpdateInterventionSchema } from "@/lib/validation/community-intervention-schema";
import { getSessionFromRequest, verifyCommunityAccess } from "@/lib/auth/session-manager";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";
import { validateCsrfOrigin } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_PAYLOAD_BYTES = 32 * 1024;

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
        { error: "Authentication required to view intervention details.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    try {
      verifyCommunityAccess(sessionContext.user.id, intervention.communityId);
    } catch {
      return NextResponse.json(
        { error: "Access denied to cross-community intervention.", code: "CROSS_COMMUNITY_DENIED" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    return NextResponse.json(
      {
        success: true,
        intervention,
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Intervention Detail GET] Error:", error);
    return NextResponse.json(
      { error: "Failed to retrieve intervention.", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { interventionId: string } }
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
        { error: "Authentication required to update an intervention.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { interventionId } = params;
    const existing = interventionRepository.getById(interventionId);
    if (!existing) {
      return NextResponse.json(
        { error: `Intervention with ID '${interventionId}' not found.`, code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    let membership;
    try {
      membership = verifyCommunityAccess(sessionContext.user.id, existing.communityId);
    } catch {
      return NextResponse.json(
        { error: "Access denied to cross-community intervention.", code: "CROSS_COMMUNITY_DENIED" },
        { status: 403 }
      );
    }

    // Role Guard: Only organizers or owners may update interventions
    if (membership.role !== "owner" && membership.role !== "organizer") {
      return NextResponse.json(
        { error: "Only organizers or owners can update community interventions.", code: "INSUFFICIENT_PERMISSIONS" },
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

    const parseResult = UpdateInterventionSchema.safeParse(parsedJson);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Invalid intervention update parameters.",
          code: "VALIDATION_ERROR",
          details: parseResult.error.flatten(),
        },
        { status: 400 }
      );
    }

    const updated = interventionRepository.update(
      interventionId,
      parseResult.data,
      sessionContext.user.id
    );
    return NextResponse.json(
      {
        success: true,
        intervention: updated,
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Intervention Detail PATCH] Error:", error);
    const message = error instanceof Error ? error.message : "Failed to update intervention.";
    return NextResponse.json({ error: message, code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { interventionId: string } }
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
        { error: "Authentication required to delete an intervention.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { interventionId } = params;
    const existing = interventionRepository.getById(interventionId);
    if (!existing) {
      return NextResponse.json(
        { error: `Intervention with ID '${interventionId}' not found.`, code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    let membership;
    try {
      membership = verifyCommunityAccess(sessionContext.user.id, existing.communityId);
    } catch {
      return NextResponse.json(
        { error: "Access denied to cross-community intervention.", code: "CROSS_COMMUNITY_DENIED" },
        { status: 403 }
      );
    }

    // Role Guard: Strictly OWNER only can delete interventions
    if (membership.role !== "owner") {
      return NextResponse.json(
        { error: "Only community owners can delete interventions.", code: "INSUFFICIENT_PERMISSIONS" },
        { status: 403 }
      );
    }

    try {
      interventionRepository.delete(interventionId, sessionContext.user.id);
    } catch (deleteError) {
      const err = deleteError as Error & { code?: string };
      if (err.code === "INTERVENTION_DELETE_FORBIDDEN" || err.message.includes("INTERVENTION_DELETE_FORBIDDEN")) {
        return NextResponse.json(
          { error: err.message, code: "INTERVENTION_DELETE_FORBIDDEN" },
          { status: 400 }
        );
      }
      throw deleteError;
    }

    return NextResponse.json(
      {
        success: true,
        message: `Intervention '${interventionId}' deleted successfully.`,
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Intervention Detail DELETE] Error:", error);
    const message = error instanceof Error ? error.message : "Failed to delete intervention.";
    return NextResponse.json({ error: message, code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
