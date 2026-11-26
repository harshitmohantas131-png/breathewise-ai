import { NextRequest, NextResponse } from "next/server";
import { IndoorAirRequestSchema } from "@/lib/validation/indoor-air-schema";
import { getTrustedAirQualityContext } from "@/lib/ai/air-quality-context";
import { evaluateVentilationDecision } from "@/lib/indoor/ventilation-engine";
import {
  ROOM_PROTECTION_GUIDES,
  AIR_PURIFIER_EDUCATION,
  SCIENTIFIC_ATTRIBUTIONS,
} from "@/lib/indoor/knowledge-base";
import { generatePersonalizedIndoorPlan } from "@/lib/ai/indoor-air-planner";
import {
  indoorAirRateLimiter,
  extractClientIp,
} from "@/lib/security/rate-limiter";
import { IndoorAirResponse } from "@/types/indoor-air";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Maximum allowable request payload size: 32 KB
const MAX_PAYLOAD_BYTES = 32 * 1024;

export async function POST(request: NextRequest) {
  try {
    // 1. Enforce payload size limit via Content-Length header (if present)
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

    // 2. Read raw request text and verify actual byte length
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

    // 3. Enforce per-client IP rate limiting
    const clientIp = extractClientIp(request.headers);
    const rateResult = indoorAirRateLimiter.check(clientIp);
    if (!rateResult.allowed) {
      return NextResponse.json(
        {
          error:
            "Rate limit exceeded. Please wait before requesting another indoor air guide.",
          code: "RATE_LIMITED",
          resetMs: rateResult.resetMs,
        },
        {
          status: 429,
          headers: {
            "Retry-After": Math.ceil(rateResult.resetMs / 1000).toString(),
          },
        }
      );
    }

    // 4. Parse and validate JSON input with Zod
    let body: unknown = {};
    if (rawBody.trim()) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        return NextResponse.json(
          {
            error: "Malformed JSON payload in request body.",
            code: "INVALID_JSON",
          },
          { status: 400 }
        );
      }
    }

    const validation = IndoorAirRequestSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid indoor air request payload.",
          code: "VALIDATION_FAILED",
          details: validation.error.format(),
        },
        { status: 400 }
      );
    }

    const { latitude, longitude, preferences, locationLabel: requestedLabel } =
      validation.data;

    // 5. Ingest trusted environmental telemetry independently server-side
    // Client-provided AQI readings are never accepted
    const contextSnapshot = await getTrustedAirQualityContext({
      latitude,
      longitude,
    });

    const locationLabel =
      requestedLabel || contextSnapshot.locationLabel || "Unknown Location";

    // 6. Evaluate deterministic ventilation decision
    const ventilationRecommendation = evaluateVentilationDecision({
      contextSnapshot,
      ventilationType: preferences?.ventilationType,
    });

    // 7. Generate personalized indoor plan using Gemini
    let personalizedPlan;
    try {
      const planResult = await generatePersonalizedIndoorPlan({
        contextSnapshot,
        preferences,
        ventilationRecommendation,
      });
      personalizedPlan = planResult.plan;
    } catch (aiErr: unknown) {
      const message =
        aiErr instanceof Error ? aiErr.message : "AI generation failed";

      // If Gemini API is unconfigured, return 500
      if (message.includes("GEMINI_API_KEY is not configured")) {
        return NextResponse.json(
          {
            error:
              "Indoor Air Quality Advisor is not configured. GEMINI_API_KEY is missing on server.",
            code: "CONFIG_ERROR",
          },
          { status: 500 }
        );
      }

      // If timed out, return 504
      if (message.includes("timed out")) {
        return NextResponse.json(
          {
            error:
              "Indoor plan generation timed out. Please try again in a few moments.",
            code: "TIMEOUT",
          },
          { status: 504 }
        );
      }

      // If rate limited, return 429
      if (message.includes("rate limit exceeded") || message.includes("429")) {
        return NextResponse.json(
          {
            error:
              "Upstream AI service is currently experiencing high load. Please try again shortly.",
            code: "UPSTREAM_RATE_LIMITED",
          },
          { status: 429 }
        );
      }

      // If model not found, return 502
      if (message.includes("not found") || message.includes("unsupported")) {
        return NextResponse.json(
          {
            error:
              "Configured AI model is currently unavailable or unsupported by the upstream API.",
            code: "MODEL_NOT_FOUND",
          },
          { status: 502 }
        );
      }

      // For other AI errors, rethrow or return 500
      throw aiErr;
    }

    // 8. Assemble full IndoorAirResponse contract
    const responsePayload: IndoorAirResponse = {
      locationLabel,
      telemetryAvailable: contextSnapshot.isAvailable,
      contextSnapshot,
      ventilationRecommendation,
      roomGuides: ROOM_PROTECTION_GUIDES,
      purifierEducation: AIR_PURIFIER_EDUCATION,
      scientificAttributions: SCIENTIFIC_ATTRIBUTIONS,
      personalizedPlan,
    };

    return NextResponse.json(
      {
        success: true,
        data: responsePayload,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Internal server error";

    return NextResponse.json(
      {
        error: message,
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}

