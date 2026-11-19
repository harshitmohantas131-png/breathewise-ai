import { describe, it, expect, beforeEach, vi } from "vitest";
import { InMemoryRateLimiter } from "@/lib/security/rate-limiter";

describe("InMemoryRateLimiter", () => {
  let limiter: InMemoryRateLimiter;

  beforeEach(() => {
    limiter = new InMemoryRateLimiter({
      maxRequests: 3,
      windowMs: 1000,
    });
  });

  it("permits requests within configured threshold", () => {
    const res1 = limiter.check("ip-1");
    expect(res1.allowed).toBe(true);
    expect(res1.remaining).toBe(2);

    const res2 = limiter.check("ip-1");
    expect(res2.allowed).toBe(true);
    expect(res2.remaining).toBe(1);

    const res3 = limiter.check("ip-1");
    expect(res3.allowed).toBe(true);
    expect(res3.remaining).toBe(0);
  });

  it("blocks requests that exceed configured limit", () => {
    limiter.check("ip-1");
    limiter.check("ip-1");
    limiter.check("ip-1");

    const blocked = limiter.check("ip-1");
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.resetMs).toBeGreaterThan(0);
  });

  it("isolates client keys independently", () => {
    limiter.check("client-a");
    limiter.check("client-a");
    limiter.check("client-a");
    expect(limiter.check("client-a").allowed).toBe(false);

    // client-b should still be allowed
    const resB = limiter.check("client-b");
    expect(resB.allowed).toBe(true);
    expect(resB.remaining).toBe(2);
  });

  it("resets limits when explicitly requested", () => {
    limiter.check("client-a");
    limiter.check("client-a");
    limiter.check("client-a");
    expect(limiter.check("client-a").allowed).toBe(false);

    limiter.reset();

    const allowedAfterReset = limiter.check("client-a");
    expect(allowedAfterReset.allowed).toBe(true);
    expect(allowedAfterReset.remaining).toBe(2);
  });
});
