import { NextRequest, NextResponse } from "next/server";
import { AirQualityQuerySchema } from "@/lib/validation/aqi-schema";
import { openWeatherProvider } from "@/lib/aq/providers/openweather-provider";
import { getCorrelationId, withCorrelationHeaders } from "@/lib/observability/correlation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const correlationId = getCorrelationId(request.headers);

  try {
    const searchParams = request.nextUrl.searchParams;
    const latParam = searchParams.get("lat");
    const lonParam = searchParams.get("lon");

    if (!latParam || !lonParam) {
      return NextResponse.json(
        {
          error: "Missing required query parameters: 'lat' and 'lon' must be provided.",
          code: "MISSING_COORDINATES",
          correlationId,
        },
        {
          status: 400,
          headers: withCorrelationHeaders(undefined, correlationId),
        }
      );
    }

    const validationResult = AirQualityQuerySchema.safeParse({
      lat: latParam,
      lon: lonParam,
    });

    if (!validationResult.success) {
      return NextResponse.json(
        {
          error: "Invalid coordinate values.",
          details: validationResult.error.issues.map((i) => i.message),
          code: "INVALID_COORDINATES",
          correlationId,
        },
        {
          status: 400,
          headers: withCorrelationHeaders(undefined, correlationId),
        }
      );
    }

    const { lat, lon } = validationResult.data;
    const reading = await openWeatherProvider.getCurrentAirQuality({
      latitude: lat,
      longitude: lon,
    });

    return NextResponse.json(
      {
        success: true,
        data: reading,
        correlationId,
      },
      {
        status: 200,
        headers: withCorrelationHeaders(
          { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=120" },
          correlationId
        ),
      }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error occurred.";

    if (message.includes("OPENWEATHER_API_KEY is not configured")) {
      return NextResponse.json(
        {
          error: "Air quality provider is not configured. OPENWEATHER_API_KEY is missing in server environment.",
          code: "CONFIG_ERROR",
          correlationId,
        },
        {
          status: 500,
          headers: withCorrelationHeaders(undefined, correlationId),
        }
      );
    }

    if (message.includes("timed out")) {
      return NextResponse.json(
        {
          error: "Upstream air quality provider request timed out. Please retry shortly.",
          code: "UPSTREAM_TIMEOUT",
          correlationId,
        },
        {
          status: 504,
          headers: withCorrelationHeaders(undefined, correlationId),
        }
      );
    }

    if (message.includes("HTTP 401")) {
      return NextResponse.json(
        {
          error: "Upstream authentication failed. OpenWeather API key is invalid or pending activation.",
          code: "AUTH_ERROR",
          correlationId,
        },
        {
          status: 502,
          headers: withCorrelationHeaders(undefined, correlationId),
        }
      );
    }

    if (message.includes("HTTP 429")) {
      return NextResponse.json(
        {
          error: "Upstream rate limit reached. Please retry in a few moments.",
          code: "RATE_LIMITED",
          correlationId,
        },
        {
          status: 429,
          headers: withCorrelationHeaders(undefined, correlationId),
        }
      );
    }

    return NextResponse.json(
      {
        error: "Failed to retrieve air quality telemetry from provider.",
        details: message,
        code: "PROVIDER_ERROR",
        correlationId,
      },
      {
        status: 502,
        headers: withCorrelationHeaders(undefined, correlationId),
      }
    );
  }
}

