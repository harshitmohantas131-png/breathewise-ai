import { NextRequest, NextResponse } from "next/server";
import { destroySession, SESSION_COOKIE_NAME } from "@/lib/auth/session-manager";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const cookie = request.cookies.get(SESSION_COOKIE_NAME);
    if (cookie?.value) {
      destroySession(cookie.value);
    }

    const response = NextResponse.json(
      { success: true, message: "Logged out successfully." },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );

    response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  } catch (error) {
    console.error("[Auth API Logout] Error:", error);
    return NextResponse.json(
      { error: "Logout failed.", code: "INTERNAL_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  }
}
