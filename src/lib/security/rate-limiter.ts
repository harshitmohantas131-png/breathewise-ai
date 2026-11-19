/**
 * In-Memory Request Rate Limiter
 *
 * ARCHITECTURAL NOTICE:
 * This rate limiter tracks request counts within an in-memory Map scoped to the active
 * Node.js runtime process.
 *
 * SERVERLESS DEPLOYMENT LIMITATIONS:
 * 1. Single-Instance Scope: In serverless environments (e.g., AWS Lambda, Vercel Serverless),
 *    each cold start or concurrent execution container maintains its own separate memory space.
 * 2. Not Globally Distributed: Rate counters are not synchronized across multi-region serverless
 *    replicas.
 * 3. Production Recommendation: For distributed multi-region rate enforcement across horizontal
 *    serverless instances, replace this in-memory implementation with a distributed datastore
 *    such as Redis (e.g., Upstash Redis with sliding window algorithm).
 */

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

interface ClientRecord {
  timestamps: number[];
}

export class InMemoryRateLimiter {
  private readonly store = new Map<string, ClientRecord>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private lastCleanupTime = Date.now();

  constructor(config: RateLimitConfig = { maxRequests: 20, windowMs: 60_000 }) {
    this.maxRequests = config.maxRequests;
    this.windowMs = config.windowMs;
  }

  /**
   * Evaluates if a request from the given client key is permitted.
   */
  public check(clientKey: string): {
    allowed: boolean;
    remaining: number;
    resetMs: number;
  } {
    const now = Date.now();
    this.maybeCleanup(now);

    let record = this.store.get(clientKey);
    if (!record) {
      record = { timestamps: [] };
      this.store.set(clientKey, record);
    }

    // Filter out timestamps outside the active sliding window
    const windowStart = now - this.windowMs;
    record.timestamps = record.timestamps.filter((ts) => ts > windowStart);

    if (record.timestamps.length >= this.maxRequests) {
      const oldestInWindow = record.timestamps[0];
      const resetMs = Math.max(0, oldestInWindow + this.windowMs - now);
      return {
        allowed: false,
        remaining: 0,
        resetMs,
      };
    }

    record.timestamps.push(now);
    const remaining = this.maxRequests - record.timestamps.length;
    const resetMs = this.windowMs;

    return {
      allowed: true,
      remaining,
      resetMs,
    };
  }

  /**
   * Resets rate limit records (useful for unit testing).
   */
  public reset(): void {
    this.store.clear();
  }

  /**
   * Periodic eviction of stale client keys to prevent unbounded memory growth.
   */
  private maybeCleanup(now: number): void {
    // Run cleanup at most once every 60 seconds
    if (now - this.lastCleanupTime < 60_000) {
      return;
    }
    this.lastCleanupTime = now;
    const windowStart = now - this.windowMs;

    for (const [key, record] of this.store.entries()) {
      record.timestamps = record.timestamps.filter((ts) => ts > windowStart);
      if (record.timestamps.length === 0) {
        this.store.delete(key);
      }
    }
  }
}

// Global default singleton instance for assistant chat: 20 requests per 60 seconds per IP
export const assistantRateLimiter = new InMemoryRateLimiter({
  maxRequests: 20,
  windowMs: 60_000,
});
