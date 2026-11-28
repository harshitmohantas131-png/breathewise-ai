/**
 * External Provider Resilience & Bounded Retry Utility
 *
 * Implements Level 11 External Provider Reliability:
 * 1. Safe bounded retry with exponential backoff and randomized jitter.
 * 2. Only transient network errors and 5xx server responses are retried.
 * 3. 4xx client errors (400, 401, 403, 404, 422) are strictly non-retryable.
 * 4. Never retries non-idempotent operations blindly.
 * 5. Strict bounds on maximum retry attempts and cumulative duration.
 * 6. Responsive cancellation via AbortSignal.
 * 7. Guarantees operations fail safely without inventing fallback sensor readings.
 */

export interface RetryOptions {
  /** Maximum number of retry attempts (default: 2, capped at 5 to prevent retry storms) */
  maxRetries?: number;
  /** Base delay in milliseconds before the first retry (default: 150ms) */
  baseDelayMs?: number;
  /** Maximum delay cap between retries in milliseconds (default: 2000ms) */
  maxDelayMs?: number;
  /** Maximum cumulative duration for all attempts combined in milliseconds (default: 8000ms) */
  maxCumulativeDurationMs?: number;
  /** Whether the operation is idempotent (default: true). Non-idempotent operations are never retried. */
  isIdempotent?: boolean;
  /** Name of the operation for logging and diagnosis */
  operationName?: string;
  /** Optional AbortSignal for early cancellation */
  signal?: AbortSignal;
  /** Custom predicate to determine whether an error should be retried */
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

    // Abort and timeouts (transient upstream timeout)
    if (name === "aborterror" || msg.includes("timed out") || msg.includes("timeout")) {
      return true;
    }

    // Network-level transport failures
    if (
      msg.includes("econnreset") ||
      msg.includes("etimedout") ||
      msg.includes("enotfound") ||
      msg.includes("econnrefused") ||
      msg.includes("network error") ||
      msg.includes("fetch failed")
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
      msg.includes("api_key_invalid") ||
      msg.includes("not configured")
    ) {
      return false;
    }
  }

  return false;
}

/**
 * Executes an async operation with bounded exponential backoff, full jitter, cumulative timeout,
 * and AbortSignal support.
 */
export async function withBoundedRetry<T>(
  fn: (attempt: number) => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    maxRetries: rawMaxRetries = 2,
    baseDelayMs = 150,
    maxDelayMs = 2000,
    maxCumulativeDurationMs = 8000,
    isIdempotent = true,
    operationName = "anonymous_op",
    signal,
    shouldRetry = isTransientError,
  } = options;

  // Enforce safety caps: maximum 5 retries to prevent retry storms
  const maxRetries = Math.min(Math.max(0, rawMaxRetries), 5);
  const startTime = Date.now();

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    // 1. Check for caller cancellation
    if (signal?.aborted) {
      const abortErr = new Error(`[${operationName}] Operation cancelled by AbortSignal`);
      abortErr.name = "AbortError";
      throw abortErr;
    }

    // 2. Check cumulative duration budget
    const elapsedMs = Date.now() - startTime;
    if (attempt > 0 && elapsedMs >= maxCumulativeDurationMs) {
      const timeoutErr = new Error(
        `[${operationName}] Cumulative retry duration exceeded limit (${maxCumulativeDurationMs}ms) after attempt ${attempt}`
      );
      timeoutErr.name = "TimeoutError";
      throw timeoutErr;
    }

    try {
      return await fn(attempt);
    } catch (err: unknown) {
      lastError = err;

      // Never retry non-idempotent operations
      if (!isIdempotent) {
        throw err;
      }

      // Check if maximum retries reached or error is non-retryable
      if (attempt === maxRetries || !shouldRetry(err, attempt)) {
        throw err;
      }

      // Check remaining cumulative time budget
      const currentElapsed = Date.now() - startTime;
      const remainingTime = maxCumulativeDurationMs - currentElapsed;
      if (remainingTime <= 0) {
        throw err;
      }

      // Calculate exponential backoff with full jitter (80% - 120%)
      const expDelay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
      const jitter = 0.8 + Math.random() * 0.4;
      const calculatedDelay = Math.round(expDelay * jitter);
      const actualDelay = Math.min(calculatedDelay, remainingTime);

      // Sleep with AbortSignal listening
      await new Promise<void>((resolve, reject) => {
        let timer: NodeJS.Timeout | undefined;

        const onAbort = () => {
          if (timer) clearTimeout(timer);
          signal?.removeEventListener("abort", onAbort);
          const abortErr = new Error(`[${operationName}] Operation cancelled during retry backoff`);
          abortErr.name = "AbortError";
          reject(abortErr);
        };

        if (signal?.aborted) {
          onAbort();
          return;
        }

        signal?.addEventListener("abort", onAbort);

        timer = setTimeout(() => {
          signal?.removeEventListener("abort", onAbort);
          resolve();
        }, actualDelay);
      });
    }
  }

  throw lastError;
}
