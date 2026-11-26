import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const isGeminiConfigured = Boolean(process.env.GEMINI_API_KEY);
  const isAqiConfigured = Boolean(process.env.OPENWEATHER_API_KEY);

  return NextResponse.json(
    {
      status: "ok",
      application: "BreatheWiseAI",
      version: "0.1.0-level0",
      architecture: "Next.js App Router (Level 0 Baseline)",
      environment: {
        geminiConfigured: isGeminiConfigured,
        aqiProviderConfigured: isAqiConfigured,
      },
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}

