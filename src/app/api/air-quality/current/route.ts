import { NextRequest, NextResponse } from "next/server";
import { AirQualityQuerySchema } from "@/lib/validation/aqi-schema";
import { openWeatherProvider } from "@/lib/aq/providers/openweather-provider";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const latParam = searchParams.get("lat");
    const lonParam = searchParams.get("lon");

    if (!latParam || !lonParam) {
      return NextResponse.json(
        {
          error: "Missing required query parameters: 'lat' and 'lon' must be provided.",
          code: "MISSING_COORDINATES",
        },
        { status: 400 }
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
        },
        { status: 400 }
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
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=600, stale-while-revalidate=120",
        },
      }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error occurred.";

    if (message.includes("OPENWEATHER_API_KEY is not configured")) {
      return NextResponse.json(
        {
          error: "Air quality provider is not configured. OPENWEATHER_API_KEY is missing in server environment.",
          code: "CONFIG_ERROR",
        },
        { status: 500 }
      );
    }

    if (message.includes("timed out")) {
      return NextResponse.json(
        {
          error: "Upstream air quality provider request timed out. Please retry shortly.",
          code: "UPSTREAM_TIMEOUT",
        },
        { status: 504 }
      );
    }

    if (message.includes("HTTP 401")) {
      return NextResponse.json(
        {
          error: "Upstream authentication failed. OpenWeather API key is invalid or pending activation.",
          code: "AUTH_ERROR",
        },
        { status: 502 }
      );
    }

    if (message.includes("HTTP 429")) {
      return NextResponse.json(
        {
          error: "Upstream rate limit reached. Please retry in a few moments.",
          code: "RATE_LIMITED",
        },
        { status: 429 }
      );
    }

    return NextResponse.json(
      {
        error: "Failed to retrieve air quality telemetry from provider.",
        details: message,
        code: "PROVIDER_ERROR",
      },
      { status: 502 }
    );
  }
}

