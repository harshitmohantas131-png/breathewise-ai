import { NextRequest, NextResponse } from "next/server";
import { interventionRepository } from "@/lib/community/intervention-repository";
import { observationRepository } from "@/lib/community/observation-repository";
import { RecordObservationSchema } from "@/lib/validation/community-intervention-schema";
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
        { error: "Authentication required to view environmental observations.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    try {
      verifyCommunityAccess(sessionContext.user.id, intervention.communityId);
    } catch {
      return NextResponse.json(
        { error: "Access denied to cross-community observations.", code: "CROSS_COMMUNITY_DENIED" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const { searchParams } = new URL(request.url);
    const periodType = searchParams.get("periodType") || undefined;
    const pollutant = searchParams.get("pollutant") || undefined;

    const observations = observationRepository.getByInterventionId(interventionId, {
      periodType,
      pollutant,
    });
    const periodStats = observationRepository.getPeriodStats(interventionId);

    return NextResponse.json(
      {
        success: true,
        interventionId,
        observations,
        periodStats,
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Intervention Observations GET] Error:", error);
    return NextResponse.json(
      { error: "Failed to retrieve environmental observations.", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}

export async function POST(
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
        { error: "Authentication required to record an observation.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { interventionId } = params;
    const intervention = interventionRepository.getById(interventionId);
    if (!intervention) {
      return NextResponse.json(
        { error: `Intervention with ID '${interventionId}' not found.`, code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    let membership;
    try {
      membership = verifyCommunityAccess(sessionContext.user.id, intervention.communityId);
    } catch {
      return NextResponse.json(
        { error: "Access denied to cross-community intervention.", code: "CROSS_COMMUNITY_DENIED" },
        { status: 403 }
      );
    }

    // Role Guard: Viewer is read-only; contributor, organizer, owner can record
    if (membership.role === "viewer") {
      return NextResponse.json(
        { error: "Viewer role is read-only. Cannot record environmental observations.", code: "INSUFFICIENT_PERMISSIONS" },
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

    const parseResult = RecordObservationSchema.safeParse(parsedJson);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Invalid observation data.",
          code: "VALIDATION_ERROR",
          details: parseResult.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = parseResult.data;

    // Resource ID Mismatch Defense: if body has interventionId, verify match
    if (data.interventionId && data.interventionId !== interventionId) {
      return NextResponse.json(
        { error: "Resource ID mismatch: interventionId in payload does not match route path.", code: "RESOURCE_ID_MISMATCH" },
        { status: 400 }
      );
    }

    // Client Verification Tampering Defense: Client cannot self-certify 'independently_verified'
    if (data.verificationStatus === "independently_verified") {
      return NextResponse.json(
        {
          error: "Clients cannot directly self-assign 'independently_verified' status. Observations must be verified via third-party audit or official telemetry ingestion.",
          code: "FORGED_VERIFICATION_STATUS",
        },
        { status: 400 }
      );
    }

    const observation = observationRepository.record({
      interventionId,
      communityId: intervention.communityId,
      periodType: data.periodType,
      observationTimestamp: data.observationTimestamp,
      geographicReference: data.geographicReference,
      providerName: data.providerName,
      providerMeasurementId: data.providerMeasurementId,
      pollutant: data.pollutant,
      originalValue: data.originalValue,
      originalUnit: data.originalUnit,
      originalScale: data.originalScale,
      methodology: data.methodology,
      averagingInterval: data.averagingInterval,
      dataFreshness: data.dataFreshness,
      sourceAttribution: data.sourceAttribution,
      verificationStatus: data.verificationStatus,
      recordedBy: sessionContext.user.id,
    });

    return NextResponse.json(
      {
        success: true,
        observation,
      },
      { status: 201, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Intervention Observation POST] Error:", error);
    const message = error instanceof Error ? error.message : "Failed to record observation.";
    return NextResponse.json({ error: message, code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
