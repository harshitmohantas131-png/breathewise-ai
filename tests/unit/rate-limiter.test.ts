import { describe, it, expect, beforeEach } from "vitest";
import {
  InMemoryRateLimiter,
  isValidIp,
  extractClientIp,
} from "@/lib/security/rate-limiter";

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

describe("Client IP Extraction & Spoofing Defense", () => {
  it("validates legitimate IPv4 and IPv6 addresses", () => {
    expect(isValidIp("192.168.1.1")).toBe(true);
    expect(isValidIp("10.0.0.1")).toBe(true);
    expect(isValidIp("203.0.113.195")).toBe(true);
    expect(isValidIp("::1")).toBe(true);
    expect(isValidIp("2001:0db8:85a3:0000:0000:8a2e:0370:7334")).toBe(true);
  });

  it("rejects malformed or injection-laden IP strings", () => {
    expect(isValidIp("")).toBe(false);
    expect(isValidIp("not-an-ip")).toBe(false);
    expect(isValidIp("192.168.1.300")).toBe(false);
    expect(isValidIp("192.168.1.1; DROP TABLE")).toBe(false);
    expect(isValidIp("192.168.1.1/24")).toBe(false);
  });

  it("prioritizes authoritative cf-connecting-ip header if valid", () => {
    const headers = new Headers({
      "cf-connecting-ip": "203.0.113.5",
      "x-forwarded-for": "10.0.0.1, 10.0.0.2",
    });

    expect(extractClientIp(headers)).toBe("203.0.113.5");
  });

  it("prioritizes x-real-ip when cf-connecting-ip is absent", () => {
    const headers = new Headers({
      "x-real-ip": "198.51.100.22",
      "x-forwarded-for": "10.0.0.1",
    });

    expect(extractClientIp(headers)).toBe("198.51.100.22");
  });

  it("extracts valid IP from x-forwarded-for chain and ignores invalid parts", () => {
    const headers = new Headers({
      "x-forwarded-for": "forged-client-ip, 198.51.100.77",
    });

    expect(extractClientIp(headers)).toBe("198.51.100.77");
  });

  it("falls back to anonymous-client if headers are absent or completely malformed", () => {
    const emptyHeaders = new Headers();
    expect(extractClientIp(emptyHeaders)).toBe("anonymous-client");

    const forgedHeaders = new Headers({
      "x-forwarded-for": "attacker-spoofed-string",
    });
    expect(extractClientIp(forgedHeaders)).toBe("anonymous-client");
  });
});
