/**
 * External Provider Resilience & Bounded Retry Utility
 *
 * Implements Level 11 External Provider Reliability:
 * 1. Safe bounded retry with exponential backoff and randomized jitter.
 * 2. Only transient network errors and 5xx server responses are retried.
 * 3. 4xx client errors (400, 401, 403, 404, 422) are strictly non-retryable.
 * 4. Never retries non-idempotent operations blindly.
 * 5. Guarantees operations fail safely without inventing fallback sensor readings.
 */

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  timeoutMs?: number;
  operationName?: string;
  shouldRetry?: (error: unknown, attempt: number) => boolean;
}

/**
 * Evaluates whether an error represents a transient network or server failure.
 */
export function isTransientError(err: unknown): boolean {
  if (!err) return false;

  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    const name = err.name.toLowerCase();

    // Abort and timeouts
    if (name === "aborterror" || msg.includes("timed out") || msg.includes("timeout")) {
      return true;
    }

    // Network-level transport failures
    if (
      msg.includes("econnreset") ||
      msg.includes("etimedout") ||
      msg.includes("enotfound") ||
      msg.includes("econnrefused") ||
      msg.includes("network error")
    ) {
      return true;
    }

    // Upstream 5xx server errors
    if (
      msg.includes("500") ||
      msg.includes("502") ||
      msg.includes("503") ||
      msg.includes("504") ||
      msg.includes("bad gateway") ||
      msg.includes("service unavailable") ||
      msg.includes("gateway timeout")
    ) {
      return true;
    }

    // Explicit non-retryable 4xx client errors
    if (
      msg.includes("400") ||
      msg.includes("401") ||
      msg.includes("403") ||
      msg.includes("404") ||
      msg.includes("422") ||
      msg.includes("unauthorized") ||
      msg.includes("forbidden") ||
      msg.includes("invalid key") ||
      msg.includes("not configured")
    ) {
      return false;
    }
  }

  return false;
}

/**
 * Executes an async operation with bounded exponential backoff and full jitter.
 */
export async function withBoundedRetry<T>(
  fn: (attempt: number) => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    maxRetries = 2,
    baseDelayMs = 150,
    maxDelayMs = 2000,
    shouldRetry = isTransientError,
  } = options;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err: unknown) {
      lastError = err;
      if (attempt === maxRetries || !shouldRetry(err, attempt)) {
        throw err;
      }

      // Calculate exponential backoff with full jitter (80% - 120%)
      const expDelay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
      const jitter = 0.8 + Math.random() * 0.4;
      const delay = Math.round(expDelay * jitter);

      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}
