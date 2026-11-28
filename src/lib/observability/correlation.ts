import crypto from "crypto";

export const CORRELATION_ID_HEADER = "x-correlation-id";
export const REQUEST_ID_HEADER = "x-request-id";

/**
 * Strict regex for safe correlation IDs:
 * - Only ASCII alphanumeric characters, hyphens, and underscores.
 * - Maximum length of 64 characters (sufficient for standard UUIDv4, ULID, or NanoID).
 * - Rejects whitespace, control characters (CR/LF), semicolons, quotes, and HTML tags.
 */
export const SAFE_CORRELATION_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

/**
 * Validates whether an untrusted value is a safe correlation ID.
 */
export function isValidCorrelationId(val: unknown): val is string {
  if (typeof val !== "string") return false;
  const trimmed = val.trim();
  return trimmed.length > 0 && trimmed.length <= 64 && SAFE_CORRELATION_ID_REGEX.test(trimmed);
}

/**
 * Extracts correlation ID from incoming request headers or generates a fresh cryptographically random UUID.
 * Rejects and safely replaces malformed, oversized, or header-injection payloads.
 */
export function getCorrelationId(
  headers?: Headers | Record<string, string | string[] | undefined> | null
): string {
  if (!headers) {
    return crypto.randomUUID();
  }

  let rawValue: string | undefined;

  if (typeof (headers as Headers).get === "function") {
    const h = headers as Headers;
    rawValue = (h.get(CORRELATION_ID_HEADER) || h.get(REQUEST_ID_HEADER)) ?? undefined;
  } else {
    const raw = headers as Record<string, string | string[] | undefined>;
    const val = raw[CORRELATION_ID_HEADER] || raw[REQUEST_ID_HEADER];
    if (typeof val === "string") {
      rawValue = val;
    } else if (Array.isArray(val) && val.length > 0 && typeof val[0] === "string") {
      rawValue = val[0];
    }
  }

  if (rawValue && isValidCorrelationId(rawValue)) {
    return rawValue.trim();
  }

  return crypto.randomUUID();
}

/**
 * Appends standard request correlation headers (x-correlation-id and x-request-id) to response headers.
 * Untrusted correlation IDs are sanitized: if invalid or containing control characters, a fresh UUID is used.
 */
export function withCorrelationHeaders(
  baseHeaders?: HeadersInit,
  correlationId?: string
): Headers {
  const cid = correlationId && isValidCorrelationId(correlationId)
    ? correlationId.trim()
    : crypto.randomUUID();

  const headers = new Headers(baseHeaders);
  headers.set(CORRELATION_ID_HEADER, cid);
  headers.set(REQUEST_ID_HEADER, cid);
  return headers;
}
