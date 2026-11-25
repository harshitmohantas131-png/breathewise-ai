import { NextRequest, NextResponse } from "next/server";
import { openWeatherProvider } from "@/lib/aq/providers/openweather-provider";
import {
  getAllCommunityLocations,
  getCommunityLocationById,
  evaluateDataFreshness,
} from "@/lib/community/location-registry";
import {
  extractClientIp,
  communityRateLimiter,
} from "@/lib/security/rate-limiter";
import { CommunityAirQualityRequestSchema } from "@/lib/validation/community-schema";
import {
  CommunityAirQualityResponse,
  CommunityObservation,
} from "@/types/community";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Maximum allowable request payload size: 32 KB
const MAX_PAYLOAD_BYTES = 32 * 1024;

const COMMUNITY_API_DISCLAIMER =
  "Community Air Quality Intelligence is provided for public awareness and comparative exposure analysis. Observations classified as 'modelled_coordinate' represent provider-reported numerical atmospheric model estimates for application-selected reference points and are not physical ground monitoring stations. Disparate neighborhood observations must not be averaged to construct an official citywide AQI.";

/**
 * Handles fetching observations for a list of location IDs with partial-failure tolerance.
 */
async function fetchCommunityObservations(
  locationIds?: string[]
): Promise<CommunityObservation[]> {
  const locationsToFetch = locationIds && locationIds.length > 0
    ? locationIds
        .map((id) => getCommunityLocationById(id))
        .filter((loc): loc is NonNullable<typeof loc> => loc !== null)
    : getAllCommunityLocations();

  const results = await Promise.all(
    locationsToFetch.map(async (loc): Promise<CommunityObservation> => {
      const nowIso = new Date().toISOString();
      try {
        const reading = await openWeatherProvider.getCurrentAirQuality({
          latitude: loc.latitude,
          longitude: loc.longitude,
        });

        const observedAtIso = reading.timestamp
          ? new Date(reading.timestamp).toISOString()
          : nowIso;

        const freshness = evaluateDataFreshness(observedAtIso);

        return {
          locationId: loc.id,
          location: loc,
          status: "available",
          observedAt: observedAtIso,
          fetchedAt: nowIso,
          freshnessStatus: freshness.status,
          freshnessAgeMinutes: freshness.ageMinutes,
          reading,
          dataQualityNotes: [
            `Provider: ${loc.provider}`,
            `Classification: ${
              loc.classification === "modelled_coordinate"
                ? "Modelled Coordinate Estimate (Provider-reported model; exact grid resolution and sources undisclosed)"
                : "Continuous Ambient Air Quality Monitoring Station (Physical)"
            }`,
            `Spatial Resolution: ${loc.provenance.spatialResolution || "Undisclosed by provider"}`,
            "Curated coordinates represent application-selected reference points, not verified environmental monitoring installations or entire neighborhoods.",
          ],
        };
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : "Upstream telemetry temporarily unavailable.";

        return {
          locationId: loc.id,
          location: loc,
          status: "unavailable",
          observedAt: nowIso,
          fetchedAt: nowIso,
          freshnessStatus: "unknown",
          freshnessAgeMinutes: -1,
          reading: null,
          errorMessage: msg,
          dataQualityNotes: [
            "Telemetry unavailable from upstream provider.",
            "Missing readings are never populated with fabricated or interpolated numbers.",
          ],
        };
      }
    })
  );

  return results;
}

export async function GET(request: NextRequest) {
  try {
    // 1. Rate limiting
    const clientIp = extractClientIp(request.headers);
    const rateResult = communityRateLimiter.check(clientIp);
    if (!rateResult.allowed) {
      const retryAfterSec = Math.ceil(rateResult.resetMs / 1000);
      return NextResponse.json(
        {
          error: "Too many community air quality requests. Please try again shortly.",
          code: "RATE_LIMITED",
          retryAfter: retryAfterSec,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfterSec),
            "Cache-Control": "no-store",
          },
        }
      );
    }

    // 2. Parse query parameters
    const searchParams = request.nextUrl.searchParams;
    const locationsParam = searchParams.get("locationIds") || searchParams.get("locations");
    let requestedIds: string[] | undefined;

    if (locationsParam) {
      requestedIds = locationsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }

    // Validate request query parameters if provided
    if (requestedIds && requestedIds.length > 0) {
      const validation = CommunityAirQualityRequestSchema.safeParse({
        locationIds: requestedIds,
      });

      if (!validation.success) {
        return NextResponse.json(
          {
            error: "Invalid location request parameters.",
            details: validation.error.issues.map((i) => i.message),
            code: "INVALID_COMMUNITY_REQUEST",
          },
          { status: 400, headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    // Check for unsupported location IDs
    if (requestedIds && requestedIds.length > 0) {
      const invalidIds = requestedIds.filter((id) => !getCommunityLocationById(id));
      if (invalidIds.length > 0) {
        return NextResponse.json(
          {
            error: `Unsupported community monitoring location(s): ${invalidIds.join(", ")}.`,
            code: "UNSUPPORTED_LOCATIONS",
            supportedLocationIds: getAllCommunityLocations().map((l) => l.id),
          },
          { status: 400, headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    const observations = await fetchCommunityObservations(requestedIds);
    const availableCount = observations.filter((o) => o.status === "available").length;

    const responseData: CommunityAirQualityResponse = {
      success: true,
      timestamp: new Date().toISOString(),
      totalLocations: observations.length,
      availableCount,
      unavailableCount: observations.length - availableCount,
      observations,
      disclaimer: COMMUNITY_API_DISCLAIMER,
    };

    return NextResponse.json(responseData, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "An unexpected server error occurred.";

    return NextResponse.json(
      {
        error: "Internal server error occurred while retrieving community observations.",
        details: message,
        code: "COMMUNITY_INTERNAL_ERROR",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // 1. Enforce payload size limit
    const contentLength = request.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        {
          error: "Request payload too large. Maximum permitted size is 32 KB.",
          code: "PAYLOAD_TOO_LARGE",
        },
        { status: 413, headers: { "Cache-Control": "no-store" } }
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
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (Buffer.byteLength(rawBody, "utf8") > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        {
          error: "Request payload too large. Maximum permitted size is 32 KB.",
          code: "PAYLOAD_TOO_LARGE",
        },
        { status: 413, headers: { "Cache-Control": "no-store" } }
      );
    }

    // 2. Rate limiting
    const clientIp = extractClientIp(request.headers);
    const rateResult = communityRateLimiter.check(clientIp);
    if (!rateResult.allowed) {
      const retryAfterSec = Math.ceil(rateResult.resetMs / 1000);
      return NextResponse.json(
        {
          error: "Too many community air quality requests. Please try again shortly.",
          code: "RATE_LIMITED",
          retryAfter: retryAfterSec,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfterSec),
            "Cache-Control": "no-store",
          },
        }
      );
    }

    // 3. Parse and validate JSON payload
    let jsonBody: unknown = {};
    if (rawBody.trim().length > 0) {
      try {
        jsonBody = JSON.parse(rawBody);
      } catch {
        return NextResponse.json(
          {
            error: "Malformed JSON payload.",
            code: "INVALID_JSON",
          },
          { status: 400, headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    const validation = CommunityAirQualityRequestSchema.safeParse(jsonBody);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid request payload schema.",
          details: validation.error.issues.map((i) => i.message),
          code: "SCHEMA_VALIDATION_ERROR",
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const { locationIds } = validation.data;

    // Check for unsupported location IDs
    if (locationIds && locationIds.length > 0) {
      const invalidIds = locationIds.filter((id) => !getCommunityLocationById(id));
      if (invalidIds.length > 0) {
        return NextResponse.json(
          {
            error: `Unsupported community monitoring location(s): ${invalidIds.join(", ")}.`,
            code: "UNSUPPORTED_LOCATIONS",
            supportedLocationIds: getAllCommunityLocations().map((l) => l.id),
          },
          { status: 400, headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    const observations = await fetchCommunityObservations(locationIds);
    const availableCount = observations.filter((o) => o.status === "available").length;

    const responseData: CommunityAirQualityResponse = {
      success: true,
      timestamp: new Date().toISOString(),
      totalLocations: observations.length,
      availableCount,
      unavailableCount: observations.length - availableCount,
      observations,
      disclaimer: COMMUNITY_API_DISCLAIMER,
    };

    return NextResponse.json(responseData, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "An unexpected server error occurred.";

    return NextResponse.json(
      {
        error: "Internal server error occurred while retrieving community observations.",
        details: message,
        code: "COMMUNITY_INTERNAL_ERROR",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
