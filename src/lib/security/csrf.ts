import { NextRequest } from "next/server";

/**
 * Validates the Origin and Referer headers on state-changing HTTP requests
 * to guard against Cross-Site Request Forgery (CSRF) and Host Header Poisoning.
 *
 * Security Policies:
 * 1. Token-Based Auth Exemption: Requests authenticated via Authorization: Bearer <token>
 *    are immune to browser ambient cookie CSRF and are therefore exempt.
 * 2. Trusted Host Resolution: Does not trust arbitrary `X-Forwarded-Host` headers from
 *    untrusted external clients unless `TRUST_PROXY === "true"` or host matches `ALLOWED_HOSTS`.
 * 3. Absent Origin & Referer Behavior:
 *    - In browser environments, state-changing requests carry Origin or Referer.
 *    - In production, when an ambient browser session cookie is present and both Origin
 *      and Referer are absent, the request is rejected to prevent header-stripping CSRF attacks.
 *    - Non-cookie requests (e.g. unauthenticated API calls or test harnesses) are allowed.
 */
export function validateCsrfOrigin(request: NextRequest): { valid: boolean; reason?: string } {
  const method = request.method.toUpperCase();
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    return { valid: true };
  }

  // Token-based authorization headers are immune to browser ambient cookie CSRF
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return { valid: true };
  }

  const trustedHost = resolveTrustedHost(request);
  if (!trustedHost) {
    return { valid: false, reason: "CSRF: Untrusted or invalid request Host." };
  }

  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const hasSessionCookie = request.cookies.has("breathewise_session");
  const isProduction = process.env.NODE_ENV === "production";

  // Check for absent Origin and Referer
  if (!origin && !referer) {
    // If a browser session cookie is present in production (or STRICT_CSRF is requested), reject absent headers
    if ((isProduction && hasSessionCookie) || process.env.STRICT_CSRF === "true") {
      return {
        valid: false,
        reason: "CSRF: Browser state-changing request missing both Origin and Referer headers.",
      };
    }
    // Programmatic API calls / test environments without cookies are permitted
    return { valid: true };
  }

  // Validate Origin header if present
  if (origin) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.host !== trustedHost) {
        return {
          valid: false,
          reason: `CSRF: Origin host '${originUrl.host}' does not match trusted host '${trustedHost}'.`,
        };
      }
      return { valid: true };
    } catch {
      return { valid: false, reason: "CSRF: Malformed Origin header." };
    }
  }

  // Validate Referer header if Origin is absent
  if (referer) {
    try {
      const refererUrl = new URL(referer);
      if (refererUrl.host !== trustedHost) {
        return {
          valid: false,
          reason: `CSRF: Referer host '${refererUrl.host}' does not match trusted host '${trustedHost}'.`,
        };
      }
      return { valid: true };
    } catch {
      return { valid: false, reason: "CSRF: Malformed Referer header." };
    }
  }

  return { valid: true };
}

/**
 * Resolves the authoritative host for CSRF verification.
 * Prevents Host Header Poisoning by validating against ALLOWED_HOSTS if defined,
 * and only honoring X-Forwarded-Host when TRUST_PROXY is explicitly enabled.
 */
function resolveTrustedHost(request: NextRequest): string | null {
  const allowForwarded = process.env.TRUST_PROXY === "true";
  const rawForwarded = request.headers.get("x-forwarded-host");
  const rawHost = request.headers.get("host");

  const candidateHost = (allowForwarded && rawForwarded ? rawForwarded : rawHost) || request.nextUrl.host;
  if (!candidateHost) {
    return null;
  }

  // Normalize host (strip port for whitelist comparison)
  const hostNameOnly = candidateHost.split(":")[0].toLowerCase();

  const allowedConfig = process.env.ALLOWED_HOSTS;
  if (allowedConfig) {
    const allowedList = allowedConfig
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);

    if (allowedList.length > 0 && !allowedList.includes(hostNameOnly)) {
      return null;
    }
  }

  return candidateHost;
}
