import { NextRequest, NextResponse } from "next/server";
import { DailyRoutineRequestSchema } from "@/lib/validation/routine-schema";
import { getTrustedRoutineContext } from "@/lib/ai/routine-context";
import { generateDailyRoutine } from "@/lib/ai/routine-planner";
import { routineRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";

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
    // Prevents chunked or missing header bypasses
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

    // 3. Enforce per-client IP rate limiting with validated IP extractor
    const clientIp = extractClientIp(request.headers);
    const rateResult = routineRateLimiter.check(clientIp);
    if (!rateResult.allowed) {
      return NextResponse.json(
        {
          error: "Rate limit exceeded. Please wait before generating another daily routine.",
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

    const validation = DailyRoutineRequestSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid request parameters.",
          details: validation.error.issues.map(
            (i) => `${i.path.join(".")}: ${i.message}`
          ),
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const { location, preferences } = validation.data;

    // 5. Assemble trusted environmental context server-side
    // Client-submitted AQI values are strictly ignored and never accepted as telemetry
    const contextSnapshot = await getTrustedRoutineContext({
      latitude: location?.lat,
      longitude: location?.lon,
    });

    // 6. Invoke Gemini Routine Planner with strict prompt isolation and structured JSON schema
    const routineResult = await generateDailyRoutine({
      contextSnapshot,
      preferences,
    });

    // 7. Return consistent, validated daily routine response
    return NextResponse.json(
      {
        success: true,
        data: routineResult.routine,
        metadata: {
          model: routineResult.model,
          timestamp: routineResult.timestamp,
          dataAvailability: contextSnapshot.dataAvailability,
          locationLabel: contextSnapshot.locationLabel,
        },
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

    // Configuration Error: GEMINI_API_KEY missing
    if (message.includes("GEMINI_API_KEY is not configured")) {
      return NextResponse.json(
        {
          error:
            "Gemini Routine Planner is not configured. GEMINI_API_KEY is missing in server environment.",
          code: "CONFIG_ERROR",
        },
        { status: 500 }
      );
    }

    // Timeout Error
    if (message.includes("timed out")) {
      return NextResponse.json(
        {
          error:
            "Daily routine generation timed out. Please try again in a few moments.",
          code: "TIMEOUT",
        },
        { status: 504 }
      );
    }

    // Upstream Rate Limit from Gemini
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

    // Authentication failure
    if (
      message.includes("authentication failed") ||
      message.includes("API_KEY_INVALID")
    ) {
      return NextResponse.json(
        {
          error:
            "Upstream AI service authentication failed. Please verify server API credentials.",
          code: "AUTH_ERROR",
        },
        { status: 502 }
      );
    }

    // Unsupported numerical claim or contract error
    if (message.includes("unsupported quantitative emission claims")) {
      return NextResponse.json(
        {
          error:
            "AI generation failed verification due to unvalidated quantitative claims.",
          code: "VALIDATION_FAILED",
        },
        { status: 500 }
      );
    }

    // General fallback
    return NextResponse.json(
      {
        error:
          "An error occurred while generating the daily routine. Please try again.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}

