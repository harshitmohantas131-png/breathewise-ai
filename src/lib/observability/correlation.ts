import crypto from "crypto";

export const CORRELATION_ID_HEADER = "x-correlation-id";
export const REQUEST_ID_HEADER = "x-request-id";

/**
 * Extracts correlation ID from incoming request headers or generates a random UUID.
 */
export function getCorrelationId(
  headers?: Headers | Record<string, string | string[] | undefined> | null
): string {
  if (!headers) {
    return crypto.randomUUID();
  }

  if (typeof (headers as Headers).get === "function") {
    const h = headers as Headers;
    const cid = h.get(CORRELATION_ID_HEADER) || h.get(REQUEST_ID_HEADER);
    if (cid && typeof cid === "string" && cid.trim().length > 0) {
      return cid.trim();
    }
  } else {
    const raw = headers as Record<string, string | string[] | undefined>;
    const val = raw[CORRELATION_ID_HEADER] || raw[REQUEST_ID_HEADER];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
    if (
      Array.isArray(val) &&
      val.length > 0 &&
      typeof val[0] === "string" &&
      val[0].trim().length > 0
    ) {
      return val[0].trim();
    }
  }

  return crypto.randomUUID();
}

/**
 * Appends standard request tracking headers (x-correlation-id and x-request-id) to response headers.
 */
export function withCorrelationHeaders(
  baseHeaders?: HeadersInit,
  correlationId?: string
): Headers {
  const cid = correlationId || crypto.randomUUID();
  const headers = new Headers(baseHeaders);
  headers.set(CORRELATION_ID_HEADER, cid);
  headers.set(REQUEST_ID_HEADER, cid);
  return headers;
}
