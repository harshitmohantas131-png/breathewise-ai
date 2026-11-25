import { NextRequest } from "next/server";

/**
 * Validates the Origin and Referer headers on state-changing HTTP requests
 * to guard against Cross-Site Request Forgery (CSRF).
 *
 * Exemption: Requests authenticated via Authorization: Bearer <token>
 * are not susceptible to ambient cookie CSRF and are therefore exempt.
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

  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");

  if (!origin) {
    const referer = request.headers.get("referer");
    if (!referer) {
      // In programmatic / test environments without origin/referer headers, allow
      return { valid: true };
    }
    try {
      const refererUrl = new URL(referer);
      if (host && refererUrl.host !== host) {
        return { valid: false, reason: `CSRF: Referer host '${refererUrl.host}' does not match request host '${host}'.` };
      }
    } catch {
      return { valid: false, reason: "CSRF: Malformed Referer header." };
    }
    return { valid: true };
  }

  try {
    const originUrl = new URL(origin);
    if (host && originUrl.host !== host) {
      return { valid: false, reason: `CSRF: Origin host '${originUrl.host}' does not match request host '${host}'.` };
    }
  } catch {
    return { valid: false, reason: "CSRF: Malformed Origin header." };
  }

  return { valid: true };
}
