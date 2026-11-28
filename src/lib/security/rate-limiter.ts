/**
 * In-Memory Request Rate Limiter & Client IP Resolver
 *
 * ARCHITECTURAL NOTICE & DEPLOYMENT ASSUMPTIONS:
 * 1. Scope: This rate limiter tracks request counts within an in-memory Map scoped
 *    exclusively to the active Node.js runtime process.
 * 2. Serverless & Horizontal Scaling Limitations:
 *    - In multi-instance or serverless environments (e.g. AWS Lambda, Vercel Serverless,
 *      Kubernetes pods), each container maintains its own separate memory space.
 *    - In-memory rate limiting is NOT globally distributed and cannot guarantee synchronized
 *      quota enforcement across multiple concurrent instances.
 *    - Production Recommendation: For multi-region distributed deployments, replace this
 *      in-memory store with an atomic distributed store such as Redis / Upstash with sliding-window scripts.
 * 3. Reverse Proxy Trust Assumption:
 *    - Client IP extraction relies on standard reverse proxy headers (`CF-Connecting-IP`, `X-Real-IP`,
 *      or `X-Forwarded-For`).
 *    - Security Requirement: The upstream reverse proxy / edge perimeter (Cloudflare, AWS ALB, Nginx)
 *      MUST be configured to strip untrusted incoming client-provided `X-Forwarded-For` headers from
 *      the public internet before forwarding requests to the application.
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

/**
 * Validates IPv4 and IPv6 string formatting to reject spoofed/malformed header values.
 */
export function isValidIp(ip: string): boolean {
  if (!ip || typeof ip !== "string") return false;
  const trimmed = ip.trim();

  // IPv4 regex (0.0.0.0 to 255.255.255.255)
  const ipv4Regex =
    /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

  // IPv6 regex supporting standard and compressed notation (e.g. ::1, 2001:db8::1, fe80::1)
  const ipv6Regex =
    /^(?:(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|(?:[0-9a-fA-F]{1,4}:){1,7}:|(?:[0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|(?:[0-9a-fA-F]{1,4}:){1,5}(?::[0-9a-fA-F]{1,4}){1,2}|(?:[0-9a-fA-F]{1,4}:){1,4}(?::[0-9a-fA-F]{1,4}){1,3}|(?:[0-9a-fA-F]{1,4}:){1,3}(?::[0-9a-fA-F]{1,4}){1,4}|(?:[0-9a-fA-F]{1,4}:){1,2}(?::[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:(?:(?::[0-9a-fA-F]{1,4}){1,6})|:(?:(?::[0-9a-fA-F]{1,4}){1,7}|:)|::1|::)$/i;

  return ipv4Regex.test(trimmed) || ipv6Regex.test(trimmed);
}

/**
 * Extracts and sanitizes the client IP address from incoming request headers.
 * Protects against basic header spoofing by prioritizing authoritative single-IP headers
 * and validating format before accepting.
 */
export function extractClientIp(headers: Headers): string {
  // 1. Authoritative single-IP proxy headers (e.g. Cloudflare, AWS ALB)
  const cfConnectingIp = headers.get("cf-connecting-ip");
  if (cfConnectingIp && isValidIp(cfConnectingIp)) {
    return cfConnectingIp.trim();
  }

  const xRealIp = headers.get("x-real-ip");
  if (xRealIp && isValidIp(xRealIp)) {
    return xRealIp.trim();
  }

  // 2. X-Forwarded-For header processing
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const rawIps = forwardedFor.split(",").map((s) => s.trim()).filter(Boolean);

    // In a multi-proxy chain (e.g., client, proxy1, proxy2),
    // we inspect candidates for valid IP formatting.
    // Under standard trusted perimeter reverse proxy configurations,
    // the last valid entry appended by the perimeter or the first valid client IP is checked.
    for (let i = rawIps.length - 1; i >= 0; i--) {
      if (isValidIp(rawIps[i])) {
        return rawIps[i];
      }
    }
  }

  // 3. Fallback identifier when no valid IP header is provided
  return "anonymous-client";
}

// Global default singleton instance for assistant chat: 20 requests per 60 seconds per IP
export const assistantRateLimiter = new InMemoryRateLimiter({
  maxRequests: 20,
  windowMs: 60_000,
});

// Dedicated singleton instance for daily routine planner: 15 requests per 60 seconds per IP
export const routineRateLimiter = new InMemoryRateLimiter({
  maxRequests: 15,
  windowMs: 60_000,
});

// Dedicated singleton instance for indoor air advisor: 15 requests per 60 seconds per IP
export const indoorAirRateLimiter = new InMemoryRateLimiter({
  maxRequests: 15,
  windowMs: 60_000,
});

// Dedicated singleton instance for sustainable impact analyzer: 15 requests per 60 seconds per IP
export const impactRateLimiter = new InMemoryRateLimiter({
  maxRequests: 15,
  windowMs: 60_000,
});

// Dedicated singleton instance for community air quality intelligence: 30 requests per 60 seconds per IP
export const communityRateLimiter = new InMemoryRateLimiter({
  maxRequests: 30,
  windowMs: 60_000,
});

// Dedicated singleton instance for community action plan advisor: 20 requests per 60 seconds per IP
export const communityActionRateLimiter = new InMemoryRateLimiter({
  maxRequests: 20,
  windowMs: 60_000,
});

// Dedicated singleton instance for community campaign manager: 30 requests per 60 seconds per IP
export const campaignRateLimiter = new InMemoryRateLimiter({
  maxRequests: 30,
  windowMs: 60_000,
});

// Dedicated singleton instance for authentication endpoints: 10 requests per 60 seconds per IP (brute-force defense)
export const authRateLimiter = new InMemoryRateLimiter({
  maxRequests: 10,
  windowMs: 60_000,
});
