import { NextRequest, NextResponse } from "next/server";
import { SustainableImpactRequestSchema } from "@/lib/validation/impact-schema";
import { calculateTotalActionImpact } from "@/lib/impact/impact-calculator";
import { getAllActions } from "@/lib/impact/action-library";
import { generatePersonalizedSustainabilityPlan } from "@/lib/ai/sustainability-planner";
import {
  extractClientIp,
  impactRateLimiter,
} from "@/lib/security/rate-limiter";
import { SustainableImpactResponse } from "@/types/sustainable-impact";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Maximum allowable request payload size: 32 KB
const MAX_PAYLOAD_BYTES = 32 * 1024;

export async function POST(request: NextRequest) {
  try {
    // 1. Enforce payload size limit via Content-Length header if present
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

    // 3. Enforce per-client IP rate limiting (15 req/min per IP)
    const clientIp = extractClientIp(request.headers);
    const rateResult = impactRateLimiter.check(clientIp);
    if (!rateResult.allowed) {
      return NextResponse.json(
        {
          error:
            "Rate limit exceeded. Please wait before requesting another sustainability analysis.",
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

    // 4. Parse JSON payload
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

    // 5. Validate input with strict Zod schema
    const validation = SustainableImpactRequestSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid sustainable impact request payload.",
          code: "VALIDATION_FAILED",
          details: validation.error.format(),
        },
        { status: 400 }
      );
    }

    const {
      selectedActionIds,
      customTransportation,
      customElectricity,
      customWaste,
      userPreferences,
      trackedActions,
    } = validation.data;

    // 6. Deterministic server-side recalculation
    // CRITICAL: Any client-provided calculated carbon figures are rejected.
    // The server recalculates all metrics from raw inputs and the verified factor registry.
    const deterministicImpact = calculateTotalActionImpact({
      selectedActionIds,
      customTransportation,
      customElectricity,
      customWaste,
      trackedActions,
    });

    // 7. Generate personalized AI plan with fallback
    const { plan: personalizedPlan, isAiGenerated } =
      await generatePersonalizedSustainabilityPlan({
        selectedActionIds,
        deterministicImpact,
        userPreferences,
      });

    const actionLibrary = getAllActions();

    const responsePayload: SustainableImpactResponse = {
      deterministicImpact,
      actionLibrary,
      personalizedPlan,
      isAiGenerated,
      generatedAt: new Date().toISOString(),
    };

    return NextResponse.json(responsePayload, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        Pragma: "no-cache",
      },
    });
  } catch (error: unknown) {
    const errorMsg =
      error instanceof Error ? error.message : "An unexpected server error occurred.";
    console.error("[API /api/sustainable-impact Error]:", errorMsg);

    return NextResponse.json(
      {
        error: "Internal server error during sustainable impact evaluation.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}
