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
    const hoursParam = searchParams.get("hours") || "24";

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
      hours: hoursParam,
    });

    if (!validationResult.success) {
      return NextResponse.json(
        {
          error: "Invalid query parameters.",
          details: validationResult.error.issues.map((i) => i.message),
          code: "INVALID_PARAMETERS",
          correlationId,
        },
        {
          status: 400,
          headers: withCorrelationHeaders(undefined, correlationId),
        }
      );
    }

    const { lat, lon, hours } = validationResult.data;
    const forecast = await openWeatherProvider.getHourlyForecast(
      { latitude: lat, longitude: lon },
      hours
    );

    return NextResponse.json(
      {
        success: true,
        count: forecast.length,
        isForecast: true,
        data: forecast,
        correlationId,
      },
      {
        status: 200,
        headers: withCorrelationHeaders(
          { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=300" },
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
          error: "Upstream air quality forecast request timed out. Please retry shortly.",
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

    return NextResponse.json(
      {
        error: "Failed to retrieve air quality forecast from provider.",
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

