import { NextRequest, NextResponse } from "next/server";
import { predictiveRepository } from "@/lib/predictive/predictive-repository";
import { PredictiveIntelligenceEngine } from "@/lib/predictive/predictive-intelligence-engine";
import { PredictiveRiskEngine } from "@/lib/predictive/predictive-risk-engine";
import { WeatherInfluenceAnalyzer } from "@/lib/predictive/weather-influence-analyzer";
import { TrendAnalysisEngine } from "@/lib/predictive/trend-analysis-engine";
import {
  GeneratePredictionSchema,
  QueryForecastsSchema,
} from "@/lib/validation/predictive-schema";
import { getSessionFromRequest } from "@/lib/auth/session-manager";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";
import { validateCsrfOrigin } from "@/lib/security/csrf";
import { COMMUNITY_MONITORING_LOCATIONS } from "@/lib/community/location-registry";
import { ObservationDataPoint } from "@/types/predictive";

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
        { error: "Authentication required to retrieve predictive air quality forecasts.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const { searchParams } = new URL(request.url);
    const queryInput = {
      locationId: searchParams.get("locationId") || undefined,
      pollutant: searchParams.get("pollutant") || undefined,
      horizon: searchParams.get("horizon") || undefined,
      limit: searchParams.get("limit") || 20,
    };

    const parsedQuery = QueryForecastsSchema.safeParse(queryInput);
    if (!parsedQuery.success) {
      return NextResponse.json(
        { error: "Invalid query parameters.", code: "VALIDATION_ERROR", details: parsedQuery.error.flatten() },
        { status: 400 }
      );
    }

    const { locationId, pollutant, horizon, limit } = parsedQuery.data;

    let forecasts;
    if (locationId) {
      forecasts = predictiveRepository.getForecastsByLocation(locationId, { horizon, pollutant, limit });
    } else {
      // Default location Anand Vihar
      forecasts = predictiveRepository.getForecastsByLocation("delhi-anand-vihar", { horizon, pollutant, limit });
    }

    const nowMs = Date.now();
    const enrichedForecasts = forecasts.map((fc) => {
      const targetMs = new Date(fc.targetTimestamp).getTime();
      const genMs = new Date(fc.generationTimestamp).getTime();
      const isElapsed = nowMs > targetMs;
      const isStale = (nowMs - genMs) > (24 * 3600 * 1000);
      return {
        ...fc,
        isStale: isStale || isElapsed,
        staleNotice: (isStale || isElapsed)
          ? "Target forecast horizon has elapsed or telemetry is >24h old; this record represents historical retrospective projection data."
          : null,
      };
    });

    return NextResponse.json(
      { success: true, forecasts: enrichedForecasts, count: enrichedForecasts.length },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Predictive Forecasts GET] Error:", error);
    return NextResponse.json(
      { error: "Failed to retrieve predictive forecasts.", code: "INTERNAL_ERROR" },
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

    const csrf = validateCsrfOrigin(request);
    if (!csrf.valid) {
      return NextResponse.json(
        { error: "Cross-Site Request Forgery validation failed.", code: "CSRF_FAILED" },
        { status: 403 }
      );
    }

    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json(
        { error: "Authentication required to generate predictive forecasts.", code: "UNAUTHORIZED" },
        { status: 401 }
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

    const parseResult = GeneratePredictionSchema.safeParse(parsedJson);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Invalid prediction request parameters.",
          code: "VALIDATION_ERROR",
          details: parseResult.error.flatten(),
        },
        { status: 400 }
      );
    }

    const {
      locationId,
      geographicReference: customGeo,
      pollutant,
      horizon,
      customObservations,
      weatherData: rawWeather,
    } = parseResult.data;

    // Resolve geographic reference
    const locationMeta = COMMUNITY_MONITORING_LOCATIONS.find((l) => l.id === locationId);
    const geographicReference = customGeo || locationMeta?.name || locationId;

    // Retrieve observations: custom if provided, otherwise query repository
    let observations: ObservationDataPoint[] = [];
    if (customObservations && customObservations.length > 0) {
      observations = customObservations.map((c, idx) => ({
        id: c.id || `custom-obs-${idx}`,
        timestamp: c.timestamp,
        value: c.value,
        unit: c.unit,
        pollutant: c.pollutant,
        scale: "raw_concentration",
        methodology: c.methodology,
        calibrationState: c.calibrationState || null,
        dataFreshness: c.dataFreshness,
        geographicReference: c.geographicReference,
      }));
    } else {
      observations = predictiveRepository.getObservationsForLocation(locationId, {
        pollutant,
        limit: 48,
      });
    }

    // Process weather influence
    const weatherInfluence = WeatherInfluenceAnalyzer.analyzeWeatherInfluence(rawWeather);

    // Generate forecast
    const forecast = PredictiveIntelligenceEngine.generateForecast({
      locationId,
      geographicReference,
      horizon,
      observations,
      weatherData: weatherInfluence,
      createdBy: sessionContext.user.id,
    });

    // Save forecast to repository
    const persistedForecast = predictiveRepository.saveForecast(forecast);

    // Run trend analysis and risk assessment
    const trend = TrendAnalysisEngine.analyzeTrend(observations);
    const latestValue = observations.length > 0 ? observations[observations.length - 1].value : null;

    const riskAssessment = PredictiveRiskEngine.assessRisk({
      forecast: persistedForecast,
      trend,
      currentObservedValue: latestValue,
      currentObservedUnit: persistedForecast.unit,
      locationId,
      geographicReference,
      assessedBy: sessionContext.user.id,
    });

    const persistedRisk = predictiveRepository.saveRiskAssessment(riskAssessment);

    return NextResponse.json(
      {
        success: true,
        forecast: persistedForecast,
        riskAssessment: persistedRisk,
        trendAnalysis: trend,
      },
      { status: 201, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Predictive Forecasts POST] Error:", error);
    return NextResponse.json(
      { error: "Failed to generate predictive forecast.", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
