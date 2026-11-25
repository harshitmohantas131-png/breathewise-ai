import { NextRequest, NextResponse } from "next/server";
import {
  extractClientIp,
  campaignRateLimiter,
} from "@/lib/security/rate-limiter";
import {
  CreateCampaignRequestSchema,
  UpdateCampaignStatusSchema,
} from "@/lib/validation/community-action-schema";
import {
  campaignStore,
  IN_MEMORY_PERSISTENCE_DISCLOSURE,
} from "@/lib/community/campaign-manager";

export const dynamic = "force-dynamic";

const MAX_PAYLOAD_BYTES = 32 * 1024;

export async function GET(request: NextRequest) {
  try {
    const clientIp = extractClientIp(request.headers);
    const rateResult = campaignRateLimiter.check(clientIp);
    if (!rateResult.allowed) {
      const retryAfterSec = Math.ceil(rateResult.resetMs / 1000);
      return NextResponse.json(
        {
          error: "Too many campaign requests. Please try again shortly.",
          code: "RATE_LIMITED",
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

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get("status");
    const groupFilter = searchParams.get("targetGroup");

    let campaigns = campaignStore.getAll();

    if (statusFilter) {
      campaigns = campaigns.filter((c) => c.status === statusFilter);
    }
    if (groupFilter) {
      campaigns = campaigns.filter((c) => c.targetParticipantGroup === groupFilter);
    }

    return NextResponse.json(
      {
        success: true,
        campaigns,
        total: campaigns.length,
        persistenceDisclosure: IN_MEMORY_PERSISTENCE_DISCLOSURE,
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error: unknown) {
    console.error("[Campaigns API GET] Unhandled error:", error);
    return NextResponse.json(
      {
        error: "Failed to retrieve community campaigns.",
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

export async function POST(request: NextRequest) {
  try {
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

    const clientIp = extractClientIp(request.headers);
    const rateResult = campaignRateLimiter.check(clientIp);
    if (!rateResult.allowed) {
      const retryAfterSec = Math.ceil(rateResult.resetMs / 1000);
      return NextResponse.json(
        {
          error: "Rate limit exceeded for campaign creation. Please try again shortly.",
          code: "RATE_LIMITED",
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

    const parsed = CreateCampaignRequestSchema.safeParse(jsonBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Campaign validation failed.",
          code: "INVALID_REQUEST_SCHEMA",
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const created = campaignStore.create(parsed.data);

    return NextResponse.json(
      {
        success: true,
        campaign: created,
        persistenceDisclosure: IN_MEMORY_PERSISTENCE_DISCLOSURE,
        timestamp: new Date().toISOString(),
      },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error: unknown) {
    console.error("[Campaigns API POST] Unhandled error:", error);
    return NextResponse.json(
      {
        error: "Failed to create community campaign.",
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

export async function PATCH(request: NextRequest) {
  try {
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

    const clientIp = extractClientIp(request.headers);
    const rateResult = campaignRateLimiter.check(clientIp);
    if (!rateResult.allowed) {
      const retryAfterSec = Math.ceil(rateResult.resetMs / 1000);
      return NextResponse.json(
        {
          error: "Rate limit exceeded. Please try again shortly.",
          code: "RATE_LIMITED",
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

    const parsed = UpdateCampaignStatusSchema.safeParse(jsonBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Status update validation failed.",
          code: "INVALID_REQUEST_SCHEMA",
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const existing = campaignStore.getById(parsed.data.id);
    if (!existing) {
      return NextResponse.json(
        {
          error: `Campaign with ID '${parsed.data.id}' not found.`,
          code: "CAMPAIGN_NOT_FOUND",
        },
        { status: 404 }
      );
    }

    if (
      existing.status !== parsed.data.status &&
      !campaignStore.isValidTransition(existing.status, parsed.data.status)
    ) {
      return NextResponse.json(
        {
          error: `Cannot transition campaign from '${existing.status}' to '${parsed.data.status}'. Terminal states ('completed', 'cancelled') cannot be reopened.`,
          code: "INVALID_STATUS_TRANSITION",
        },
        { status: 400 }
      );
    }

    const updated = campaignStore.updateStatus(
      parsed.data.id,
      parsed.data.status,
      parsed.data.notes
    );

    if (!updated) {
      return NextResponse.json(
        {
          error: `Failed to update campaign status.`,
          code: "STATUS_UPDATE_FAILED",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        campaign: updated,
        persistenceDisclosure: IN_MEMORY_PERSISTENCE_DISCLOSURE,
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error: unknown) {
    console.error("[Campaigns API PATCH] Unhandled error:", error);
    return NextResponse.json(
      {
        error: "Failed to update campaign status.",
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
