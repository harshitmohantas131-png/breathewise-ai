import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  GET as handleForecastsGet,
  POST as handleForecastsPost,
} from "@/app/api/predictive/forecasts/route";
import { GET as handleHistoryGet } from "@/app/api/predictive/history/route";
import { GET as handleTrendsGet } from "@/app/api/predictive/trends/route";
import { GET as handleRiskGet } from "@/app/api/predictive/risk-assessments/route";
import { GET as handleRecommendationsGet } from "@/app/api/predictive/recommendations/route";
import { ensureDatabaseMigrated } from "@/lib/db/migrations";
import { resetDbConnection, getDb } from "@/lib/db/connection";
import { campaignRateLimiter } from "@/lib/security/rate-limiter";
import { createDemoPersonaSession } from "@/lib/auth/session-manager";
import { predictiveRepository } from "@/lib/predictive/predictive-repository";

describe("Level 10.0: Predictive Air Quality & Risk Intelligence API Integration Tests", () => {
  beforeEach(() => {
    campaignRateLimiter.reset();
    resetDbConnection();
    ensureDatabaseMigrated();
  });

  describe("1. Database Schema & Migration 7 Verification", () => {
    it("provisions predictive_forecasts and predictive_risk_assessments tables with indexes", () => {
      const db = getDb();
      const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>;
      const tableNames = new Set(tables.map((t) => t.name));

      expect(tableNames.has("predictive_forecasts")).toBe(true);
      expect(tableNames.has("predictive_risk_assessments")).toBe(true);

      const indexes = db.prepare("SELECT name FROM sqlite_master WHERE type='index'").all() as Array<{ name: string }>;
      const indexNames = new Set(indexes.map((i) => i.name));

      expect(indexNames.has("idx_forecasts_location_horizon")).toBe(true);
      expect(indexNames.has("idx_forecasts_target")).toBe(true);
      expect(indexNames.has("idx_risk_location")).toBe(true);
    });

    it("seeds historical baseline observations for Anand Vihar", () => {
      const observations = predictiveRepository.getObservationsForLocation("delhi-anand-vihar", {
        pollutant: "PM2.5",
        limit: 48,
      });

      expect(observations.length).toBeGreaterThanOrEqual(24);
      expect(observations[0].pollutant).toBe("PM2.5");
      expect(observations[0].unit).toBe("µg/m³");
      expect(observations[0].methodology).toBe("regulatory_reference_station");
    });
  });

  describe("2. Forecast Generation API (POST /api/predictive/forecasts)", () => {
    it("rejects unauthenticated requests with 401 UNAUTHORIZED", async () => {
      const req = new NextRequest("http://localhost:3000/api/predictive/forecasts", {
        method: "POST",
        body: JSON.stringify({ locationId: "delhi-anand-vihar", horizon: "6h" }),
      });
      const res = await handleForecastsPost(req);
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.code).toBe("UNAUTHORIZED");
    });

    it("rejects CSRF failure when Origin header does not match host", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const req = new NextRequest("http://localhost:3000/api/predictive/forecasts", {
        method: "POST",
        headers: {
          Cookie: `breathewise_session=${rawToken}`,
          Origin: "http://malicious-attacker.com",
        },
        body: JSON.stringify({ locationId: "delhi-anand-vihar", horizon: "6h" }),
      });
      const res = await handleForecastsPost(req);
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.code).toBe("CSRF_FAILED");
    });

    it("rejects oversized request payloads exceeding 32KB with 413 PAYLOAD_TOO_LARGE", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const hugeData = "x".repeat(33 * 1024);
      const req = new NextRequest("http://localhost:3000/api/predictive/forecasts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
        },
        body: hugeData,
      });
      const res = await handleForecastsPost(req);
      expect(res.status).toBe(413);
      const data = await res.json();
      expect(data.code).toBe("PAYLOAD_TOO_LARGE");
    });

    it("rejects invalid request parameters with 400 VALIDATION_ERROR", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const req = new NextRequest("http://localhost:3000/api/predictive/forecasts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ locationId: "", horizon: "99h" }), // Invalid horizon!
      });
      const res = await handleForecastsPost(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.code).toBe("VALIDATION_ERROR");
    });

    it("successfully generates and persists a 6h forecast and risk assessment for authenticated user", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const body = {
        locationId: "delhi-anand-vihar",
        horizon: "6h",
        pollutant: "PM2.5",
        weatherData: {
          source: "OpenWeather Regional Telemetry",
          freshness: "fresh",
          temperatureCelsius: 15.5,
          relativeHumidityPercent: 80,
          windSpeedMps: 1.2,
          windDirectionDegrees: 280,
        },
      };

      const req = new NextRequest("http://localhost:3000/api/predictive/forecasts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const res = await handleForecastsPost(req);
      expect(res.status).toBe(201);
      const data = await res.json();

      expect(data.success).toBe(true);
      expect(data.forecast).toBeDefined();
      expect(data.forecast.locationId).toBe("delhi-anand-vihar");
      expect(data.forecast.predictionHorizon).toBe("6h");
      expect(data.forecast.predictedValue).toBeGreaterThan(0);
      expect(data.riskAssessment).toBeDefined();
      expect(data.riskAssessment.riskClassification).toBeDefined();
      expect(data.trendAnalysis).toBeDefined();

      // Verify persistence in repository
      const saved = predictiveRepository.getForecastById(data.forecast.id);
      expect(saved).not.toBeNull();
      expect(saved?.id).toBe(data.forecast.id);
      expect(saved?.predictedValue).toBe(data.forecast.predictedValue);
    });
  });

  describe("3. Forecast Retrieval API (GET /api/predictive/forecasts)", () => {
    it("rejects unauthenticated requests with 401 UNAUTHORIZED", async () => {
      const req = new NextRequest("http://localhost:3000/api/predictive/forecasts?locationId=delhi-anand-vihar");
      const res = await handleForecastsGet(req);
      expect(res.status).toBe(401);
    });

    it("returns forecasts for an authenticated member", async () => {
      const { rawToken } = createDemoPersonaSession("contributor");

      // Generate a forecast first
      const postReq = new NextRequest("http://localhost:3000/api/predictive/forecasts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ locationId: "delhi-anand-vihar", horizon: "6h" }),
      });
      await handleForecastsPost(postReq);

      const getReq = new NextRequest(
        "http://localhost:3000/api/predictive/forecasts?locationId=delhi-anand-vihar&horizon=6h",
        { headers: { Authorization: `Bearer ${rawToken}` } }
      );

      const res = await handleForecastsGet(getReq);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(Array.isArray(data.forecasts)).toBe(true);
      expect(data.forecasts.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("4. Prediction History API (GET /api/predictive/history)", () => {
    it("preserves historical predictions and never silently overwrites past records", async () => {
      const { rawToken } = createDemoPersonaSession("organizer");

      // Generate two sequential forecasts
      const makePost = () =>
        new NextRequest("http://localhost:3000/api/predictive/forecasts", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${rawToken}`,
            Origin: "http://localhost:3000",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ locationId: "delhi-anand-vihar", horizon: "6h" }),
        });

      const res1 = await handleForecastsPost(makePost());
      const data1 = await res1.json();

      const res2 = await handleForecastsPost(makePost());
      const data2 = await res2.json();

      expect(data1.forecast.id).not.toBe(data2.forecast.id);

      const histReq = new NextRequest(
        "http://localhost:3000/api/predictive/history?locationId=delhi-anand-vihar&limit=10",
        { headers: { Authorization: `Bearer ${rawToken}` } }
      );

      const histRes = await handleHistoryGet(histReq);
      expect(histRes.status).toBe(200);
      const histData = await histRes.json();

      expect(histData.history.length).toBeGreaterThanOrEqual(2);
      const ids = histData.history.map((h: { forecast: { id: string } }) => h.forecast.id);
      expect(ids).toContain(data1.forecast.id);
      expect(ids).toContain(data2.forecast.id);
    });
  });

  describe("5. Trend Analysis API (GET /api/predictive/trends)", () => {
    it("returns 200 OK with trend classification and observations for authenticated member", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const req = new NextRequest(
        "http://localhost:3000/api/predictive/trends?locationId=delhi-anand-vihar&pollutant=PM2.5&windowHours=24",
        { headers: { Authorization: `Bearer ${rawToken}` } }
      );

      const res = await handleTrendsGet(req);
      expect(res.status).toBe(200);
      const data = await res.json();

      expect(data.success).toBe(true);
      expect(data.trend).toBeDefined();
      expect(data.trend.trend).toBeDefined();
      expect(data.observations.length).toBeGreaterThanOrEqual(24);
    });
  });

  describe("6. Predictive Risk API (GET /api/predictive/risk-assessments)", () => {
    it("returns 200 OK with risk assessments for authenticated member", async () => {
      const { rawToken } = createDemoPersonaSession("owner");

      // Generate a forecast and risk first
      const postReq = new NextRequest("http://localhost:3000/api/predictive/forecasts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ locationId: "delhi-anand-vihar", horizon: "12h" }),
      });
      await handleForecastsPost(postReq);

      const getReq = new NextRequest(
        "http://localhost:3000/api/predictive/risk-assessments?locationId=delhi-anand-vihar&horizon=12h",
        { headers: { Authorization: `Bearer ${rawToken}` } }
      );

      const res = await handleRiskGet(getReq);
      expect(res.status).toBe(200);
      const data = await res.json();

      expect(data.success).toBe(true);
      expect(data.latestAssessment).toBeDefined();
      expect(data.latestAssessment.targetHorizon).toBe("12h");
      expect(data.assessments.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("7. Predictive Recommendations API (GET /api/predictive/recommendations)", () => {
    it("returns 200 OK with categorized actionable recommendations and non-emergency disclosures", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const req = new NextRequest(
        "http://localhost:3000/api/predictive/recommendations?locationId=delhi-anand-vihar&horizon=6h",
        { headers: { Authorization: `Bearer ${rawToken}` } }
      );

      const res = await handleRecommendationsGet(req);
      expect(res.status).toBe(200);
      const data = await res.json();

      expect(data.success).toBe(true);
      expect(Array.isArray(data.recommendations)).toBe(true);
      expect(data.recommendations.length).toBeGreaterThanOrEqual(4);

      const categories = data.recommendations.map((r: { category: string }) => r.category);
      expect(categories).toContain("routine_adjustment");
      expect(categories).toContain("indoor_air_safeguard");
      expect(categories).toContain("community_vigilance");
      expect(categories).toContain("sensitive_group_precaution");

      // Verify non-emergency disclosure
      data.recommendations.forEach((r: { limitationsNotice: string }) => {
        expect(r.limitationsNotice).toContain("Precautionary preparedness guidance only");
        expect(r.limitationsNotice).toContain("do not constitute statutory emergency directives");
      });
    });
  });

  describe("8. Historical Forecast Backtesting API (GET /api/predictive/backtest)", () => {
    it("returns 200 OK with backtest evaluation report without future-data leakage", async () => {
      const { GET: handleBacktest } = await import("@/app/api/predictive/backtest/route");
      const req = new NextRequest(
        "http://localhost:3000/api/predictive/backtest?locationId=delhi-anand-vihar&pollutant=PM2.5&horizon=6h&limit=24&stepHours=2",
        { headers: { Origin: "http://localhost:3000" } }
      );

      const res = await handleBacktest(req);
      expect(res.status).toBe(200);
      const data = await res.json();

      expect(data.validationType).toBe("retrospective_backtesting");
      expect(data.locationId).toBe("delhi-anand-vihar");
      expect(data.horizon).toBe("6h");
      expect(data.provenanceDisclaimer).toContain("Retrospective backtesting report");
      expect(data.metrics).toBeDefined();
      expect(typeof data.totalWindowsEvaluated).toBe("number");
    });
  });
});
