import { NextRequest, NextResponse } from "next/server";
import { predictiveRepository } from "@/lib/predictive/predictive-repository";
import { PredictiveRecommendationsEngine } from "@/lib/predictive/predictive-recommendations";
import { TrendAnalysisEngine } from "@/lib/predictive/trend-analysis-engine";
import { PredictiveIntelligenceEngine } from "@/lib/predictive/predictive-intelligence-engine";
import { PredictiveRiskEngine } from "@/lib/predictive/predictive-risk-engine";
import { PredictionHorizonSchema } from "@/lib/validation/predictive-schema";
import { getSessionFromRequest } from "@/lib/auth/session-manager";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";
import { PredictionHorizon } from "@/types/predictive";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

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
        { error: "Authentication required to retrieve predictive recommendations.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const { searchParams } = new URL(request.url);
    const locationId = searchParams.get("locationId") || "delhi-anand-vihar";
    const rawHorizon = searchParams.get("horizon") || "6h";

    const horizonParse = PredictionHorizonSchema.safeParse(rawHorizon);
    const horizon: PredictionHorizon = horizonParse.success ? horizonParse.data : "6h";

    // 1. Fetch latest forecast and risk assessment from repository
    let forecast = predictiveRepository.getLatestForecast(locationId, horizon);
    let risk = predictiveRepository.getLatestRiskAssessment(locationId, horizon);

    // 2. Fetch observations
    const observations = predictiveRepository.getObservationsForLocation(locationId, {
      limit: 24,
    });
    const latestValue = observations.length > 0 ? observations[observations.length - 1].value : null;

    // 3. If no forecast exists in DB yet, compute an on-the-fly evaluation
    if (!forecast && observations.length >= 4) {
      forecast = PredictiveIntelligenceEngine.generateForecast({
        locationId,
        geographicReference: observations[0].geographicReference,
        horizon,
        observations,
        createdBy: sessionContext.user.id,
      });

      const trend = TrendAnalysisEngine.analyzeTrend(observations);
      risk = PredictiveRiskEngine.assessRisk({
        forecast,
        trend,
        currentObservedValue: latestValue,
        locationId,
        geographicReference: observations[0].geographicReference,
        assessedBy: sessionContext.user.id,
      });
    }

    // 4. Generate recommendations
    const recommendations = PredictiveRecommendationsEngine.generateRecommendations({
      forecast,
      risk,
      currentValue: latestValue,
    });

    return NextResponse.json(
      {
        success: true,
        locationId,
        horizon,
        currentValue: latestValue,
        forecast,
        risk,
        recommendations,
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Predictive Recommendations GET] Error:", error);
    return NextResponse.json(
      { error: "Failed to retrieve predictive recommendations.", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
