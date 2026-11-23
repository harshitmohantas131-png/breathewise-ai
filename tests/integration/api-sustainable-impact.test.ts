import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { POST as impactHandler } from "@/app/api/sustainable-impact/route";
import { impactRateLimiter } from "@/lib/security/rate-limiter";
import * as sustainabilityPlannerModule from "@/lib/ai/sustainability-planner";

describe("POST /api/sustainable-impact Integration Route", () => {
  beforeEach(() => {
    impactRateLimiter.reset();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    impactRateLimiter.reset();
    vi.restoreAllMocks();
  });

  const validPayload = {
    selectedActionIds: ["transit_metro_commute", "energy_ac_temperature_setpoint"],
    customTransportation: {
      distanceKm: 15,
      tripsPerWeek: 5,
      weeks: 1,
      baselineMode: "petrol_car",
      alternativeMode: "metro_transit",
    },
    customElectricity: {
      electricitySavedKwh: 45,
      periodDays: 30,
    },
    customWaste: {
      itemType: "reusable_water_bottle",
      countAvoided: 20,
    },
  };

  it("returns 200 with deterministic calculations and no-store headers on valid request", async () => {
    const request = new NextRequest("http://localhost:3000/api/sustainable-impact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "198.51.100.1",
      },
      body: JSON.stringify(validPayload),
    });

    const response = await impactHandler(request);
    expect(response.status).toBe(200);

    const headers = response.headers;
    expect(headers.get("Cache-Control")).toContain("no-store");

    const json = await response.json();
    expect(json.deterministicImpact).toBeDefined();
    expect(json.deterministicImpact.totalAvoidedKgCO2e).toBeGreaterThan(0);
    expect(json.deterministicImpact.transportationKgCO2e).toBeCloseTo(9.30, 1);
    expect(json.deterministicImpact.electricityKgCO2e).toBeCloseTo(30.38, 1);
    expect(json.deterministicImpact.wasteKgCO2e).toBeCloseTo(0.88, 1);
    expect(json.deterministicImpact.operationalTransportationKgCO2).toBeCloseTo(9.30, 1);
    expect(json.deterministicImpact.operationalElectricityKgCO2).toBeCloseTo(30.38, 1);
    expect(json.deterministicImpact.lifecycleWasteKgCO2e).toBeCloseTo(0.88, 1);
    expect(json.deterministicImpact.indicativeMixedBoundaryAggregateKg).toBeCloseTo(40.56, 1);
    expect(json.deterministicImpact.boundarySeparationNotice).toBeDefined();

    expect(Array.isArray(json.actionLibrary)).toBe(true);
    expect(json.actionLibrary.length).toBeGreaterThan(0);
    expect(json.personalizedPlan).toBeDefined();
  });

  it("server recalculates all metrics and never trusts client-supplied calculations", async () => {
    // Malicious payload attempting to claim 999999 kg saved
    const untrustedPayload = {
      ...validPayload,
      fakeTotalSaved: 999999,
      totalAvoidedKgCO2e: 999999,
    };

    const request = new NextRequest("http://localhost:3000/api/sustainable-impact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "198.51.100.2",
      },
      body: JSON.stringify(untrustedPayload),
    });

    const response = await impactHandler(request);
    expect(response.status).toBe(200);

    const json = await response.json();
    // Server recomputes accurately based on verified ARAI/CEA factors: ~40.56 kg, NOT 999999 kg!
    expect(json.deterministicImpact.totalAvoidedKgCO2e).toBeCloseTo(40.56, 1);
  });

  it("enforces 32 KB request body limit and returns 413 PAYLOAD_TOO_LARGE", async () => {
    const oversizedBody = JSON.stringify({
      selectedActionIds: [],
      userPreferences: {
        notes: "A".repeat(33 * 1024), // 33 KB
      },
    });

    const request = new NextRequest("http://localhost:3000/api/sustainable-impact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "content-length": Buffer.byteLength(oversizedBody, "utf8").toString(),
        "cf-connecting-ip": "198.51.100.3",
      },
      body: oversizedBody,
    });

    const response = await impactHandler(request);
    expect(response.status).toBe(413);

    const json = await response.json();
    expect(json.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("enforces 15 requests per minute rate limit and returns 429 RATE_LIMITED", async () => {
    const clientIp = "198.51.100.4";

    for (let i = 0; i < 15; i++) {
      const req = new NextRequest("http://localhost:3000/api/sustainable-impact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": clientIp,
        },
        body: JSON.stringify(validPayload),
      });
      const res = await impactHandler(req);
      expect(res.status).toBe(200);
    }

    // 16th request must be rejected with 429
    const limitedReq = new NextRequest("http://localhost:3000/api/sustainable-impact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": clientIp,
      },
      body: JSON.stringify(validPayload),
    });
    const limitedRes = await impactHandler(limitedReq);
    expect(limitedRes.status).toBe(429);

    const json = await limitedRes.json();
    expect(json.code).toBe("RATE_LIMITED");
    expect(limitedRes.headers.get("Retry-After")).toBeDefined();
  });

  it("returns 400 for malformed JSON payloads", async () => {
    const request = new NextRequest("http://localhost:3000/api/sustainable-impact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "198.51.100.5",
      },
      body: "invalid-json-body-{{{",
    });

    const response = await impactHandler(request);
    expect(response.status).toBe(400);

    const json = await response.json();
    expect(json.code).toBe("INVALID_JSON");
  });

  it("returns 400 VALIDATION_FAILED when inputs violate Zod schema", async () => {
    const invalidInputs = {
      customTransportation: {
        distanceKm: -50, // Negative distance is invalid
        tripsPerWeek: 5,
        baselineMode: "petrol_car",
        alternativeMode: "metro_transit",
      },
    };

    const request = new NextRequest("http://localhost:3000/api/sustainable-impact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "198.51.100.6",
      },
      body: JSON.stringify(invalidInputs),
    });

    const response = await impactHandler(request);
    expect(response.status).toBe(400);

    const json = await response.json();
    expect(json.code).toBe("VALIDATION_FAILED");
  });
});
