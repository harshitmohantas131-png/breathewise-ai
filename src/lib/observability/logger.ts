/**
 * Structured Server-Side Logger with Sensitive Data Redaction
 *
 * Implements Level 11 Observability:
 * 1. Consistent JSON-compatible log structure.
 * 2. Correlation ID tracking per request.
 * 3. Deep recursive redaction of sensitive credentials, tokens, PII, and raw coordinates.
 * 4. Never exposes internal stack traces or connection strings to client transport layers.
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  service: string;
  correlationId?: string;
  message: string;
  context?: Record<string, unknown>;
  durationMs?: number;
  error?: {
    name: string;
    message: string;
    code?: string;
  };
}

// Keys matching these patterns (case-insensitive) are strictly redacted
const SENSITIVE_KEY_PATTERN =
  /^(?:password|token|secret|authorization|cookie|apikey|api_key|gemini_api_key|openweather_api_key|session|session_token|sessiontoken|auth_token|authtoken|access_token|accesstoken|refresh_token|refreshtoken|credential|salt|password_hash|token_hash|email|user_email|useremail|coordinates|latitude|longitude|lat|lon|postal_code|postalcode|address|prompt|raw_prompt|rawprompt|user_prompt|userprompt|user_message|usermessage)$/i;

// String values matching known secret formats are redacted
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9_\-\.=]+/gi;
const JWT_PATTERN = /eyJ[A-Za-z0-9_\-]+\.eyJ[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+/g;
const GEMINI_KEY_PATTERN = /AIza[0-9A-Za-z\-_]{35}/g;
const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
const HEX_SECRET_PATTERN = /^[a-fA-F0-9]{32,}$/;

/**
 * Scrubs known secret patterns from string values.
 */
export function sanitizeStringValues(str: string): string {
  if (!str || typeof str !== "string") return str;

  if (HEX_SECRET_PATTERN.test(str.trim())) {
    return "[REDACTED]";
  }

  return str
    .replace(BEARER_PATTERN, "Bearer [REDACTED]")
    .replace(JWT_PATTERN, "[REDACTED_JWT]")
    .replace(GEMINI_KEY_PATTERN, "[REDACTED_API_KEY]")
    .replace(EMAIL_PATTERN, "[REDACTED_EMAIL]");
}

/**
 * Recursively redacts sensitive keys and secret value patterns in data structures.
 */
export function redactSensitiveData<T>(input: T, depth = 0): T {
  if (depth > 8 || input === null || input === undefined) {
    return input;
  }

  if (typeof input === "string") {
    return sanitizeStringValues(input) as unknown as T;
  }

  if (Array.isArray(input)) {
    return input.map((item) => redactSensitiveData(item, depth + 1)) as unknown as T;
  }

  if (typeof input === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        output[key] = "[REDACTED]";
      } else {
        output[key] = redactSensitiveData(val, depth + 1);
      }
    }
    return output as T;
  }

  return input;
}

export class StructuredLogger {
  private readonly serviceName: string;

  constructor(serviceName = "breathewise-ai") {
    this.serviceName = serviceName;
  }

  private emit(entry: LogEntry): void {
    const jsonString = JSON.stringify(entry);
    if (entry.level === "error") {
      console.error(jsonString);
    } else if (entry.level === "warn") {
      console.warn(jsonString);
    } else {
      console.log(jsonString);
    }
  }

  public info(
    message: string,
    meta?: { correlationId?: string; context?: Record<string, unknown>; durationMs?: number }
  ): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: "info",
      service: this.serviceName,
      correlationId: meta?.correlationId,
      message,
      context: meta?.context ? redactSensitiveData(meta.context) : undefined,
      durationMs: meta?.durationMs,
    };
    this.emit(entry);
    return entry;
  }

  public warn(
    message: string,
    meta?: { correlationId?: string; context?: Record<string, unknown>; durationMs?: number }
  ): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: "warn",
      service: this.serviceName,
      correlationId: meta?.correlationId,
      message,
      context: meta?.context ? redactSensitiveData(meta.context) : undefined,
      durationMs: meta?.durationMs,
    };
    this.emit(entry);
    return entry;
  }

  public error(
    message: string,
    err?: unknown,
    meta?: { correlationId?: string; context?: Record<string, unknown>; durationMs?: number }
  ): LogEntry {
    let errorDetails: LogEntry["error"];
    if (err instanceof Error) {
      errorDetails = {
        name: err.name,
        message: sanitizeStringValues(err.message),
        code: (err as { code?: string }).code,
      };
    } else if (err && typeof err === "object") {
      errorDetails = {
        name: "UnknownError",
        message: sanitizeStringValues(String((err as { message?: unknown }).message || "An error occurred")),
      };
    }

    const safeCorrelationId = meta?.correlationId ? sanitizeStringValues(meta.correlationId).replace(/[\r\n]/g, "") : undefined;

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: "error",
      service: this.serviceName,
      correlationId: safeCorrelationId,
      message: sanitizeStringValues(message),
      context: meta?.context ? redactSensitiveData(meta.context) : undefined,
      durationMs: meta?.durationMs,
      error: errorDetails,
    };
    this.emit(entry);
    return entry;
  }

  public debug(
    message: string,
    meta?: { correlationId?: string; context?: Record<string, unknown>; durationMs?: number }
  ): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: "debug",
      service: this.serviceName,
      correlationId: meta?.correlationId,
      message,
      context: meta?.context ? redactSensitiveData(meta.context) : undefined,
      durationMs: meta?.durationMs,
    };
    if (process.env.NODE_ENV !== "production") {
      this.emit(entry);
    }
    return entry;
  }
}

export const logger = new StructuredLogger("breathewise-ai");
