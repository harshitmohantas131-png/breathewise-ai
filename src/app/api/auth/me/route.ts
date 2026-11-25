import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session-manager";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const sessionContext = getSessionFromRequest(request);

    if (!sessionContext) {
      return NextResponse.json(
        {
          authenticated: false,
          user: null,
          activeCommunity: null,
          role: null,
          memberships: [],
        },
        {
          status: 200,
          headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
        }
      );
    }

    return NextResponse.json(
      {
        authenticated: true,
        user: sessionContext.user,
        activeCommunity: sessionContext.activeCommunity,
        role: sessionContext.role,
        memberships: sessionContext.memberships,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
      }
    );
  } catch (error) {
    console.error("[Auth API ME] Error:", error);
    return NextResponse.json(
      { error: "Failed to resolve session.", code: "INTERNAL_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  }
}
