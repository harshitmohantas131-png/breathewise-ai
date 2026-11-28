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
  /^(?:password|token|secret|authorization|cookie|apikey|api_key|gemini_api_key|openweather_api_key|session|credential|salt|password_hash|token_hash|email|coordinates|latitude|longitude|lat|lon)$/i;

// String values matching known secret formats are redacted
const BEARER_PATTERN = /^Bearer\s+[A-Za-z0-9_\-\.=]+/i;
const JWT_PATTERN = /^eyJ[A-Za-z0-9_\-]+\.eyJ[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+/;
const HEX_SECRET_PATTERN = /^[a-fA-F0-9]{32,}$/;

/**
 * Recursively redacts sensitive keys and secret value patterns in data structures.
 */
export function redactSensitiveData<T>(input: T, depth = 0): T {
  if (depth > 8 || input === null || input === undefined) {
    return input;
  }

  if (typeof input === "string") {
    if (BEARER_PATTERN.test(input) || JWT_PATTERN.test(input) || HEX_SECRET_PATTERN.test(input)) {
      return "[REDACTED]" as unknown as T;
    }
    return input;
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
        message: err.message,
        code: (err as { code?: string }).code,
      };
    } else if (err && typeof err === "object") {
      errorDetails = {
        name: "UnknownError",
        message: String((err as { message?: unknown }).message || "An error occurred"),
      };
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: "error",
      service: this.serviceName,
      correlationId: meta?.correlationId,
      message,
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
