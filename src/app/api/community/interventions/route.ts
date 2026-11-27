import { NextRequest, NextResponse } from "next/server";
import { interventionRepository } from "@/lib/community/intervention-repository";
import { campaignRepository } from "@/lib/community/campaign-repository";
import { CreateInterventionSchema } from "@/lib/validation/community-intervention-schema";
import { getSessionFromRequest, verifyCommunityAccess } from "@/lib/auth/session-manager";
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

    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json(
        { error: "Authentication required to view community interventions.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const { searchParams } = new URL(request.url);
    const requestedCommunityId = searchParams.get("communityId");
    const targetCommunityId = requestedCommunityId || sessionContext.activeCommunity.id;

    try {
      verifyCommunityAccess(sessionContext.user.id, targetCommunityId);
    } catch {
      return NextResponse.json(
        { error: "Access denied to cross-community interventions.", code: "CROSS_COMMUNITY_DENIED" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const statusFilter = searchParams.get("status") || undefined;
    const categoryFilter = searchParams.get("category") || undefined;

    const interventions = interventionRepository.getAllByCommunity(targetCommunityId, {
      status: statusFilter,
      category: categoryFilter,
    });
    const overviewStats = interventionRepository.getOverviewStats(targetCommunityId);

    return NextResponse.json(
      {
        success: true,
        communityId: targetCommunityId,
        interventions,
        overviewStats,
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Interventions GET] Error:", error);
    return NextResponse.json(
      { error: "Failed to retrieve community interventions.", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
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
        { error: "Authentication required to create an intervention.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: "Payload exceeds 32KB limit.", code: "PAYLOAD_TOO_LARGE" },
        { status: 413 }
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { error: "Malformed JSON payload.", code: "INVALID_JSON" },
        { status: 400 }
      );
    }

    const parseResult = CreateInterventionSchema.safeParse(parsedJson);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Invalid intervention creation parameters.",
          code: "VALIDATION_ERROR",
          details: parseResult.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = parseResult.data;

    const targetCommunityId = data.communityId || sessionContext.activeCommunity.id;

    let membership;
    try {
      membership = verifyCommunityAccess(sessionContext.user.id, targetCommunityId);
    } catch {
      return NextResponse.json(
        { error: "Access denied to cross-community interventions.", code: "CROSS_COMMUNITY_DENIED" },
        { status: 403 }
      );
    }

    // Role Guard: Only organizers or owners may register community interventions
    if (membership.role !== "owner" && membership.role !== "organizer") {
      return NextResponse.json(
        { error: "Only community organizers or owners can register interventions.", code: "INSUFFICIENT_PERMISSIONS" },
        { status: 403 }
      );
    }

    // Resource ID Mismatch Defense: Verify that campaignId exists and belongs to targetCommunityId
    const campaign = campaignRepository.getById(data.campaignId);
    if (!campaign) {
      return NextResponse.json(
        { error: `Referenced campaign with ID '${data.campaignId}' not found.`, code: "NOT_FOUND" },
        { status: 404 }
      );
    }
    if (campaign.communityId !== targetCommunityId) {
      return NextResponse.json(
        {
          error: "Resource ID mismatch: Referenced campaign does not belong to the target community.",
          code: "RESOURCE_ID_MISMATCH",
        },
        { status: 400 }
      );
    }

    const intervention = interventionRepository.create({
      campaignId: data.campaignId,
      communityId: targetCommunityId,
      title: data.title,
      description: data.description,
      category: data.category,
      environmentalObjective: data.environmentalObjective,
      geographicScope: data.geographicScope,
      plannedStartDate: data.plannedStartDate,
      plannedEndDate: data.plannedEndDate,
      status: data.status,
      expectedOutcomeIndicators: data.expectedOutcomeIndicators,
      createdBy: sessionContext.user.id,
    });

    return NextResponse.json(
      {
        success: true,
        intervention,
      },
      { status: 201, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Interventions POST] Error:", error);
    const message = error instanceof Error ? error.message : "Failed to create intervention.";
    return NextResponse.json(
      { error: message, code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
