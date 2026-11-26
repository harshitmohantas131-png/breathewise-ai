import { NextRequest, NextResponse } from "next/server";
import { interventionRepository } from "@/lib/community/intervention-repository";
import { observationRepository } from "@/lib/community/observation-repository";
import { outcomeAssessmentRepository } from "@/lib/community/outcome-assessment-repository";
import { OutcomeEvaluationEngine } from "@/lib/community/outcome-evaluation-engine";
import { InterventionRecommendationEngine } from "@/lib/community/intervention-recommendations";
import { RunEvaluationSchema } from "@/lib/validation/community-intervention-schema";
import { getSessionFromRequest, verifyCommunityAccess } from "@/lib/auth/session-manager";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";
import { validateCsrfOrigin } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_PAYLOAD_BYTES = 32 * 1024;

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
        { error: "Authentication required to evaluate an intervention.", code: "UNAUTHORIZED" },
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

    // Role Guard: Only organizers or owners can run outcome evaluations
    if (membership.role !== "owner" && membership.role !== "organizer") {
      return NextResponse.json(
        { error: "Only organizers or owners can execute outcome evaluations.", code: "INSUFFICIENT_PERMISSIONS" },
        { status: 403 }
      );
    }

    const rawBody = await request.text();
    let parsedJson: unknown = {};
    if (rawBody.trim().length > 0) {
      if (Buffer.byteLength(rawBody, "utf8") > MAX_PAYLOAD_BYTES) {
        return NextResponse.json({ error: "Payload exceeds 32KB limit.", code: "PAYLOAD_TOO_LARGE" }, { status: 413 });
      }
      try {
        parsedJson = JSON.parse(rawBody);
      } catch {
        return NextResponse.json({ error: "Malformed JSON payload.", code: "INVALID_JSON" }, { status: 400 });
      }
    }

    const parseResult = RunEvaluationSchema.safeParse(parsedJson);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Invalid evaluation parameters.",
          code: "VALIDATION_ERROR",
          details: parseResult.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = parseResult.data;

    // Fetch candidate observations
    const allObservations = observationRepository.getByInterventionId(interventionId);

    // Filter baseline observations
    let baselineObs = allObservations.filter((o) => o.periodType === "baseline");
    if (data.baselineObservationIds && data.baselineObservationIds.length > 0) {
      const idSet = new Set(data.baselineObservationIds);
      baselineObs = allObservations.filter((o) => idSet.has(o.id));
    }

    // Filter follow-up observations
    let followUpObs = allObservations.filter((o) =>
      o.periodType === "post_intervention" ||
      o.periodType === "follow_up" ||
      o.periodType === "during_intervention"
    );
    if (data.followUpObservationIds && data.followUpObservationIds.length > 0) {
      const idSet = new Set(data.followUpObservationIds);
      followUpObs = allObservations.filter((o) => idSet.has(o.id));
    }

    // Run deterministic outcome evaluation
    const assessment = OutcomeEvaluationEngine.evaluate({
      intervention,
      baselineObservations: baselineObs,
      followUpObservations: followUpObs,
      comparisonMethodology: data.comparisonMethodology,
      evaluatedBy: sessionContext.user.id,
    });

    // Persist assessment
    outcomeAssessmentRepository.create(assessment);

    // Generate recommendation
    const recommendation = InterventionRecommendationEngine.generateRecommendation(
      intervention,
      assessment
    );

    return NextResponse.json(
      {
        success: true,
        assessment,
        recommendation,
      },
      { status: 201, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Outcome Evaluation POST] Error:", error);
    const message = error instanceof Error ? error.message : "Failed to execute outcome evaluation.";
    return NextResponse.json({ error: message, code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
