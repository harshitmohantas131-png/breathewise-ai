import { NextResponse } from "next/server";
import crypto from "crypto";
import { withCorrelationHeaders } from "./correlation";

export interface StandardApiSuccess<T> {
  success: true;
  data: T;
  correlationId: string;
  timestamp: string;
}

export interface StandardApiError {
  success: false;
  error: {
    code: string;
    message: string;
    correlationId: string;
    details?: unknown;
  };
  timestamp: string;
}

/**
 * Creates a standardized API success response with correlation headers.
 */
export function createSuccessResponse<T>(
  data: T,
  options: {
    status?: number;
    correlationId?: string;
    headers?: HeadersInit;
  } = {}
): NextResponse<StandardApiSuccess<T>> {
  const { status = 200, correlationId, headers } = options;
  const cid = correlationId || crypto.randomUUID();
  const resHeaders = withCorrelationHeaders(headers, cid);

  return NextResponse.json(
    {
      success: true,
      data,
      correlationId: cid,
      timestamp: new Date().toISOString(),
    },
    { status, headers: resHeaders }
  );
}

/**
 * Creates a standardized API error response with correlation headers.
 */
export function createErrorResponse(options: {
  code: string;
  message: string;
  status: number;
  correlationId?: string;
  details?: unknown;
  headers?: HeadersInit;
}): NextResponse<StandardApiError> {
  const { code, message, status, correlationId, details, headers } = options;
  const cid = correlationId || crypto.randomUUID();
  const resHeaders = withCorrelationHeaders(headers, cid);

  return NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        correlationId: cid,
        ...(details !== undefined ? { details } : {}),
      },
      timestamp: new Date().toISOString(),
    },
    { status, headers: resHeaders }
  );
}

/**
 * Safely parses request JSON, catching syntax errors and returning a standard 400 response.
 */
export async function safeParseJson<T>(
  request: Request,
  correlationId?: string
): Promise<
  | { success: true; data: T }
  | { success: false; response: NextResponse<StandardApiError> }
> {
  const cid = correlationId || crypto.randomUUID();
  try {
    const raw = await request.json();
    return { success: true, data: raw as T };
  } catch {
    return {
      success: false,
      response: createErrorResponse({
        code: "INVALID_JSON",
        message: "Malformed JSON payload in request body",
        status: 400,
        correlationId: cid,
      }),
    };
  }
}
