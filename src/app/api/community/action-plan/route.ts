import { NextRequest, NextResponse } from "next/server";
import { openWeatherProvider } from "@/lib/aq/providers/openweather-provider";
import {
  getCommunityLocationById,
  evaluateDataFreshness,
} from "@/lib/community/location-registry";
import {
  extractClientIp,
  communityActionRateLimiter,
} from "@/lib/security/rate-limiter";
import { CommunityActionPlanRequestSchema } from "@/lib/validation/community-action-schema";
import { generateCommunityActionPlan } from "@/lib/ai/community-advisor";
import { CommunityObservation } from "@/types/community";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_PAYLOAD_BYTES = 32 * 1024;

export async function POST(request: NextRequest) {
  try {
    // 1. Content-Length check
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

    // 2. Read raw request text and verify byte length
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

    // 3. Rate limiting (20 req/min)
    const clientIp = extractClientIp(request.headers);
    const rateResult = communityActionRateLimiter.check(clientIp);
    if (!rateResult.allowed) {
      const retryAfterSec = Math.ceil(rateResult.resetMs / 1000);
      return NextResponse.json(
        {
          error: "Rate limit exceeded for community action planning. Please wait before trying again.",
          code: "RATE_LIMITED",
          resetMs: rateResult.resetMs,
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

    // 4. Parse and validate JSON payload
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

    const parsed = CommunityActionPlanRequestSchema.safeParse(jsonBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Request validation failed.",
          code: "INVALID_REQUEST_SCHEMA",
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const { locationId, participantGroup, preferredCategory, customContext } =
      parsed.data;

    // 5. Resolve location from registry
    const location = getCommunityLocationById(locationId);
    if (!location) {
      return NextResponse.json(
        {
          error: `Location '${locationId}' not found in community registry.`,
          code: "LOCATION_NOT_FOUND",
        },
        { status: 404 }
      );
    }

    // 6. Query environmental telemetry server-side
    const nowIso = new Date().toISOString();
    let observation: CommunityObservation | null = null;

    try {
      const reading = await openWeatherProvider.getCurrentAirQuality({
        latitude: location.latitude,
        longitude: location.longitude,
      });

      const observedAtIso = reading.timestamp
        ? new Date(reading.timestamp).toISOString()
        : nowIso;

      const freshness = evaluateDataFreshness(observedAtIso);

      observation = {
        locationId: location.id,
        location,
        status: "available",
        observedAt: observedAtIso,
        fetchedAt: nowIso,
        freshnessStatus: freshness.status,
        freshnessAgeMinutes: freshness.ageMinutes,
        reading,
        dataQualityNotes: [
          `Provider: ${location.provider}`,
          `Classification: ${location.classification}`,
        ],
      };
    } catch (err: unknown) {
      observation = {
        locationId: location.id,
        location,
        status: "unavailable",
        observedAt: nowIso,
        fetchedAt: nowIso,
        freshnessStatus: "unknown",
        freshnessAgeMinutes: -1,
        reading: null,
        errorMessage:
          err instanceof Error
            ? err.message
            : "Upstream telemetry temporarily unavailable.",
        dataQualityNotes: ["Telemetry unavailable from upstream provider."],
      };
    }

    // 7. Synthesize Action Plan via Gemini Advisor (or deterministic fallback)
    const actionPlan = await generateCommunityActionPlan({
      observation,
      participantGroup,
      preferredCategory,
      customContext,
    });

    return NextResponse.json(
      {
        success: true,
        actionPlan,
        timestamp: nowIso,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error: unknown) {
    console.error("[Community Action Plan API] Unhandled error:", error);
    return NextResponse.json(
      {
        error: "An unexpected error occurred while generating the community action plan.",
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
