import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db/connection";
import { ensureDatabaseMigrated } from "@/lib/db/migrations";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, createDemoPersonaSession, SESSION_COOKIE_NAME } from "@/lib/auth/session-manager";
import { DEMO_PERSONAS } from "@/lib/auth/demo-personas";
import { LoginRequestSchema } from "@/lib/validation/community-persistence-schema";
import { CommunityRole } from "@/types/community-persistence";

export const dynamic = "force-dynamic";
const MAX_PAYLOAD_BYTES = 32 * 1024;

export async function POST(request: NextRequest) {
  try {
    const contentLength = request.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: "Payload too large. Maximum size is 32 KB.", code: "PAYLOAD_TOO_LARGE" },
        { status: 413 }
      );
    }

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: "Payload exceeds 32 KB limit.", code: "PAYLOAD_TOO_LARGE" },
        { status: 413 }
      );
    }

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { error: "Malformed JSON payload.", code: "INVALID_JSON" },
        { status: 400 }
      );
    }

    // Handle 1-click Demo Persona Switching
    if (typeof parsedBody === "object" && parsedBody !== null && "demoPersona" in parsedBody) {
      const demoRole = (parsedBody as { demoPersona: string }).demoPersona as CommunityRole;
      if (!DEMO_PERSONAS[demoRole]) {
        return NextResponse.json(
          { error: `Invalid demo persona role '${demoRole}'.`, code: "INVALID_PERSONA" },
          { status: 400 }
        );
      }

      const { session, rawToken } = createDemoPersonaSession(demoRole);
      const persona = DEMO_PERSONAS[demoRole];

      const response = NextResponse.json(
        {
          success: true,
          message: `Switched to demo persona: ${persona.title}`,
          role: demoRole,
          user: {
            id: persona.userId,
            email: persona.email,
            displayName: persona.displayName,
          },
          expiresAt: session.expiresAt,
        },
        { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );

      response.cookies.set({
        name: SESSION_COOKIE_NAME,
        value: rawToken,
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 24 * 3600,
      });

      return response;
    }

    // Standard Credential Login
    const validationResult = LoginRequestSchema.safeParse(parsedBody);
    if (!validationResult.success) {
      return NextResponse.json(
        {
          error: "Validation failed.",
          code: "VALIDATION_ERROR",
          issues: validationResult.error.issues,
        },
        { status: 400 }
      );
    }

    ensureDatabaseMigrated();
    const db = getDb();
    const userRow = db.prepare(`
      SELECT id, email, display_name, password_hash, salt FROM users WHERE email = ?
    `).get(validationResult.data.email) as {
      id: string;
      email: string;
      display_name: string;
      password_hash: string;
      salt: string;
    } | undefined;

    if (!userRow || !verifyPassword(validationResult.data.password, userRow.password_hash, userRow.salt)) {
      return NextResponse.json(
        { error: "Invalid email or password.", code: "INVALID_CREDENTIALS" },
        { status: 401 }
      );
    }

    const { session, rawToken } = createSession(userRow.id);

    const response = NextResponse.json(
      {
        success: true,
        message: "Login successful.",
        user: {
          id: userRow.id,
          email: userRow.email,
          displayName: userRow.display_name,
        },
        expiresAt: session.expiresAt,
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: rawToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 24 * 3600,
    });

    return response;
  } catch (error) {
    console.error("[Auth API Login] Error:", error);
    return NextResponse.json(
      { error: "Login failed.", code: "INTERNAL_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  }
}
