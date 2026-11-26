import { NextRequest, NextResponse } from "next/server";
import { AssistantChatRequestSchema } from "@/lib/validation/assistant-schema";
import { getTrustedAirQualityContext } from "@/lib/ai/air-quality-context";
import { generateAssistantResponse } from "@/lib/ai/gemini-client";
import { assistantRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";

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
    // Prevents chunked or misleading header bypasses where Content-Length is missing or forged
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
    const rateResult = assistantRateLimiter.check(clientIp);
    if (!rateResult.allowed) {
      return NextResponse.json(
        {
          error: "Rate limit exceeded. Please wait before sending another inquiry.",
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
    let body: unknown;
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

    const validation = AssistantChatRequestSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid request parameters.",
          details: validation.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const { message, history, location, preferences } = validation.data;

    // 5. Assemble trusted environmental context server-side
    // Client-submitted AQI values are never accepted; context is retrieved verified server-side
    const contextSnapshot = await getTrustedAirQualityContext({
      latitude: location?.lat,
      longitude: location?.lon,
    });

    // 6. Invoke Gemini with strict prompt isolation and structured JSON schema
    const assistantResult = await generateAssistantResponse({
      userMessage: message,
      history,
      contextSnapshot,
      preferences,
    });

    // 7. Return consistent, validated assistant response
    const uniqueMessageId = `asst_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    return NextResponse.json(
      {
        success: true,
        data: {
          messageId: uniqueMessageId,
          timestamp: assistantResult.timestamp,
          model: assistantResult.model,
          structuredResponse: assistantResult.structuredResponse,
          contextSnapshot,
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
    const message = err instanceof Error ? err.message : "Internal server error";

    // Configuration Error: GEMINI_API_KEY missing
    if (message.includes("GEMINI_API_KEY is not configured")) {
      return NextResponse.json(
        {
          error: "Gemini AI Assistant is not configured. GEMINI_API_KEY is missing in server environment.",
          code: "CONFIG_ERROR",
        },
        { status: 500 }
      );
    }

    // Timeout Error
    if (message.includes("timed out")) {
      return NextResponse.json(
        {
          error: "AI Assistant request timed out. Upstream services are experiencing latency.",
          code: "TIMEOUT_ERROR",
        },
        { status: 504 }
      );
    }

    // Upstream Authentication Error
    if (message.includes("authentication failed") || message.includes("API_KEY_INVALID")) {
      return NextResponse.json(
        {
          error: "Gemini API authentication failed. Verify server GEMINI_API_KEY.",
          code: "AUTH_ERROR",
        },
        { status: 502 }
      );
    }

    // Upstream Rate Limit
    if (message.includes("rate limit") || message.includes("RESOURCE_EXHAUSTED")) {
      return NextResponse.json(
        {
          error: "Gemini API upstream rate limit reached. Please retry in a few moments.",
          code: "UPSTREAM_RATE_LIMITED",
        },
        { status: 429 }
      );
    }

    // Model Not Found / Unsupported Model Error
    if (
      message.includes("not found") ||
      message.includes("is not supported") ||
      message.includes("MODEL_NOT_FOUND")
    ) {
      return NextResponse.json(
        {
          error: "Configured Gemini model is not found or unsupported by the API.",
          code: "MODEL_NOT_FOUND",
        },
        { status: 502 }
      );
    }

    // Model Validation / Parse Error
    if (message.includes("validation failed") || message.includes("JSON")) {
      return NextResponse.json(
        {
          error: "Assistant generated an invalid structured response. Please retry.",
          code: "MODEL_PARSE_ERROR",
        },
        { status: 502 }
      );
    }

    // Generic Sanitized Internal Error
    return NextResponse.json(
      {
        error: "An unexpected error occurred while processing the assistant request.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}
