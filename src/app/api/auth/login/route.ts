import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db/connection";
import { ensureDatabaseMigrated } from "@/lib/db/migrations";
import { hashPassword, verifyPassword, needsRehash } from "@/lib/auth/password";
import {
  createSession,
  createDemoPersonaSession,
  destroySession,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session-manager";
import { DEMO_PERSONAS } from "@/lib/auth/demo-personas";
import { LoginRequestSchema } from "@/lib/validation/community-persistence-schema";
import { CommunityRole } from "@/types/community-persistence";
import { authRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";
import { validateCsrfOrigin } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_PAYLOAD_BYTES = 32 * 1024;

export async function POST(request: NextRequest) {
  try {
    const clientIp = extractClientIp(request.headers);
    const rateCheck = authRateLimiter.check(clientIp);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: "Too many login attempts. Please wait before trying again.",
          code: "RATE_LIMITED",
        },
        { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const csrfCheck = validateCsrfOrigin(request);
    if (!csrfCheck.valid) {
      return NextResponse.json(
        { error: csrfCheck.reason || "CSRF origin validation failed.", code: "CSRF_ORIGIN_MISMATCH" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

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

    const isProduction = process.env.NODE_ENV === "production";
    const allowDemoAuth = process.env.ALLOW_DEMO_AUTH === "true";

    // Handle 1-click Demo Persona Switching
    if (typeof parsedBody === "object" && parsedBody !== null && "demoPersona" in parsedBody) {
      // Production isolation: Disallow 1-click demo persona switcher in production
      if (isProduction && !allowDemoAuth) {
        return NextResponse.json(
          {
            error: "Demo persona switching is strictly disabled in production environments.",
            code: "DEMO_MODE_DISABLED",
          },
          { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
        );
      }

      const demoRole = (parsedBody as { demoPersona: string }).demoPersona as CommunityRole;
      if (!DEMO_PERSONAS[demoRole]) {
        return NextResponse.json(
          { error: `Invalid demo persona role '${demoRole}'.`, code: "INVALID_PERSONA" },
          { status: 400 }
        );
      }

      // Session Rotation: Invalidate any existing active session from client cookies or auth headers
      const priorToken =
        request.cookies.get(SESSION_COOKIE_NAME)?.value ||
        (request.headers.get("authorization")?.startsWith("Bearer ")
          ? request.headers.get("authorization")!.slice(7).trim()
          : null);
      if (priorToken) {
        try {
          destroySession(priorToken);
        } catch {
          // Ignore invalid/expired prior tokens during rotation
        }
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
        secure: isProduction,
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
      SELECT id, email, display_name, password_hash, salt, is_demo FROM users WHERE email = ?
    `).get(validationResult.data.email) as {
      id: string;
      email: string;
      display_name: string;
      password_hash: string;
      salt: string;
      is_demo?: number;
    } | undefined;

    // Account enumeration protection: perform constant-time dummy hash on non-existent user
    if (!userRow) {
      hashPassword("dummy_timing_mitigation_pad", "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef");
      return NextResponse.json(
        { error: "Invalid email or password.", code: "INVALID_CREDENTIALS" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    // Production isolation: Reject default demo credentials in production
    if (isProduction && !allowDemoAuth && (userRow.is_demo === 1 || userRow.email.endsWith("@breathewise.demo"))) {
      return NextResponse.json(
        {
          error: "Demo accounts and default demo credentials cannot be used in production.",
          code: "DEMO_CREDENTIALS_BLOCKED",
        },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    if (!verifyPassword(validationResult.data.password, userRow.password_hash, userRow.salt)) {
      return NextResponse.json(
        { error: "Invalid email or password.", code: "INVALID_CREDENTIALS" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    // Zero-Downtime Work-Factor Migration: Rehash on success if hash uses legacy format or lower work factor
    if (needsRehash(userRow.password_hash)) {
      try {
        const { hash: upgradedHash, salt: upgradedSalt } = hashPassword(validationResult.data.password);
        db.prepare(`
          UPDATE users SET password_hash = ?, salt = ?, updated_at = ? WHERE id = ?
        `).run(upgradedHash, upgradedSalt, new Date().toISOString(), userRow.id);
      } catch (rehashErr) {
        console.warn("[Auth API Login] Non-fatal rehash migration warning:", rehashErr);
      }
    }

    // Session Rotation: Invalidate any existing active session from client cookies or auth headers
    const priorToken =
      request.cookies.get(SESSION_COOKIE_NAME)?.value ||
      (request.headers.get("authorization")?.startsWith("Bearer ")
        ? request.headers.get("authorization")!.slice(7).trim()
        : null);
    if (priorToken) {
      try {
        destroySession(priorToken);
      } catch {
        // Ignore invalid/expired prior tokens during rotation
      }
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
      secure: isProduction,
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
