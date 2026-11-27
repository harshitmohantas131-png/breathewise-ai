import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  GET as handleInterventionsGet,
  POST as handleInterventionsPost,
} from "@/app/api/community/interventions/route";
import {
  GET as handleInterventionDetailGet,
  PATCH as handleInterventionDetailPatch,
  DELETE as handleInterventionDetailDelete,
} from "@/app/api/community/interventions/[interventionId]/route";
import {
  GET as handleObservationsGet,
  POST as handleObservationsPost,
} from "@/app/api/community/interventions/[interventionId]/observations/route";
import { PATCH as handleObservationCorrectionPatch } from "@/app/api/community/observations/[observationId]/route";
import { GET as handleOutcomesGet } from "@/app/api/community/interventions/[interventionId]/outcomes/route";
import { POST as handleEvaluatePost } from "@/app/api/community/interventions/[interventionId]/evaluate/route";
import { ensureDatabaseMigrated } from "@/lib/db/migrations";
import { resetDbConnection } from "@/lib/db/connection";
import { campaignRateLimiter } from "@/lib/security/rate-limiter";
import { createDemoPersonaSession } from "@/lib/auth/session-manager";
import { interventionRepository } from "@/lib/community/intervention-repository";
import { observationRepository } from "@/lib/community/observation-repository";

describe("Level 9.0: Community Intervention Outcome Intelligence API (Integration Tests)", () => {
  beforeEach(() => {
    campaignRateLimiter.reset();
    resetDbConnection();
    ensureDatabaseMigrated();
  });

  describe("1. Database Schema & Seed Verification", () => {
    it("migrates cleanly and contains seeded benchmark interventions and observations", () => {
      const seeded1 = interventionRepository.getById("intv-anand-vihar-anti-burning");
      expect(seeded1).not.toBeNull();
      expect(seeded1?.title).toContain("Anti-Open-Burning");
      expect(seeded1?.communityId).toBe("comm-anand-vihar");

      const seeded2 = interventionRepository.getById("intv-delhi-school-zero-idling");
      expect(seeded2).not.toBeNull();
      expect(seeded2?.title).toContain("Zero-Idling");
      expect(seeded2?.communityId).toBe("comm-delhi-central");

      const obsList = observationRepository.getByInterventionId("intv-anand-vihar-anti-burning");
      expect(obsList.length).toBeGreaterThanOrEqual(4);
      expect(obsList.some((o) => o.periodType === "baseline")).toBe(true);
      expect(obsList.some((o) => o.periodType === "post_intervention" || o.periodType === "during_intervention" || o.periodType === "follow_up")).toBe(true);
    });
  });

  describe("2. Community Interventions Collection API (/api/community/interventions)", () => {
    it("rejects unauthenticated requests with 401 UNAUTHORIZED", async () => {
      const req = new NextRequest("http://localhost:3000/api/community/interventions");
      const res = await handleInterventionsGet(req);
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.code).toBe("UNAUTHORIZED");
    });

    it("rejects cross-community access with 403 CROSS_COMMUNITY_DENIED", async () => {
      const { rawToken } = createDemoPersonaSession("owner"); // comm-anand-vihar
      const req = new NextRequest(
        "http://localhost:3000/api/community/interventions?communityId=comm-central-delhi",
        { headers: { Authorization: `Bearer ${rawToken}` } }
      );
      const res = await handleInterventionsGet(req);
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.code).toBe("CROSS_COMMUNITY_DENIED");
    });

    it("returns interventions and overview statistics for an authenticated member", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const req = new NextRequest(
        "http://localhost:3000/api/community/interventions?communityId=comm-anand-vihar",
        { headers: { Authorization: `Bearer ${rawToken}` } }
      );
      const res = await handleInterventionsGet(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(Array.isArray(data.interventions)).toBe(true);
      expect(data.interventions.length).toBeGreaterThanOrEqual(1);
      expect(data.overviewStats).toBeDefined();
      expect(data.overviewStats.totalInterventions).toBeGreaterThanOrEqual(1);
    });

    it("rejects creation from contributor or viewer with 403 INSUFFICIENT_PERMISSIONS", async () => {
      const { rawToken } = createDemoPersonaSession("contributor");
      const body = {
        campaignId: "camp-delhi-anti-burning-2026",
        communityId: "comm-anand-vihar",
        title: "Unauthorized Intervention Attempt",
        description: "Residents cannot register top-level interventions directly.",
        category: "waste_reduction_and_segregation",
        environmentalObjective: "Testing RBAC guardrails.",
        geographicScope: "Block C",
        plannedStartDate: "2026-11-27",
        plannedEndDate: "2026-12-10",
        expectedOutcomeIndicators: ["pm25_concentration"],
      };

      const req = new NextRequest("http://localhost:3000/api/community/interventions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify(body),
      });

      const res = await handleInterventionsPost(req);
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.code).toBe("INSUFFICIENT_PERMISSIONS");
    });

    it("allows organizer/owner to create a new intervention with 201 CREATED", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const body = {
        campaignId: "camp-delhi-anti-burning-2026",
        communityId: "comm-anand-vihar",
        title: "Residential Green Mist Suppression Corridor",
        description: "Deploying high-pressure atomized mist curtains along Anand Vihar perimeter road.",
        category: "green_space_and_vegetation",
        environmentalObjective: "Suppress re-suspended PM10 and coarse road dust.",
        geographicScope: "Anand Vihar Peripheral Road (800m)",
        plannedStartDate: "2026-12-01",
        plannedEndDate: "2026-12-31",
        expectedOutcomeIndicators: ["pm10_concentration", "pm25_concentration"],
      };

      const req = new NextRequest("http://localhost:3000/api/community/interventions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify(body),
      });

      const res = await handleInterventionsPost(req);
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.intervention.id).toBeDefined();
      expect(data.intervention.title).toBe("Residential Green Mist Suppression Corridor");
      expect(data.intervention.category).toBe("green_space_and_vegetation");
    });
  });

  describe("3. Intervention Detail API (/api/community/interventions/[interventionId])", () => {
    it("returns 404 for non-existent intervention", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const req = new NextRequest("http://localhost:3000/api/community/interventions/intv-non-existent", {
        headers: { Authorization: `Bearer ${rawToken}` },
      });
      const res = await handleInterventionDetailGet(req, { params: { interventionId: "intv-non-existent" } });
      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data.code).toBe("NOT_FOUND");
    });

    it("returns 200 with intervention details for community member", async () => {
      const { rawToken } = createDemoPersonaSession("contributor");
      const req = new NextRequest("http://localhost:3000/api/community/interventions/intv-anand-vihar-anti-burning", {
        headers: { Authorization: `Bearer ${rawToken}` },
      });
      const res = await handleInterventionDetailGet(req, { params: { interventionId: "intv-anand-vihar-anti-burning" } });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.intervention.id).toBe("intv-anand-vihar-anti-burning");
    });

    it("allows organizer/owner to PATCH status and actual dates", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const req = new NextRequest("http://localhost:3000/api/community/interventions/intv-anand-vihar-anti-burning", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          status: "active",
          actualStartDate: "2026-11-01",
        }),
      });

      const res = await handleInterventionDetailPatch(req, { params: { interventionId: "intv-anand-vihar-anti-burning" } });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.intervention.status).toBe("active");
    });

    it("prohibits deletion when environmental observations exist (safeguarding audit integrity)", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const req = new NextRequest("http://localhost:3000/api/community/interventions/intv-anand-vihar-anti-burning", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
        },
      });

      const res = await handleInterventionDetailDelete(req, { params: { interventionId: "intv-anand-vihar-anti-burning" } });
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.code).toBe("INTERVENTION_DELETE_FORBIDDEN");
    });

    it("allows owner to delete an intervention that has zero observations", async () => {
      // 1. Create temporary intervention without observations
      const created = interventionRepository.create({
        campaignId: "camp-delhi-anti-burning-2026",
        communityId: "comm-anand-vihar",
        title: "Disposable Clean Test Intervention",
        description: "To test clean deletion.",
        category: "green_space_and_vegetation",
        environmentalObjective: "Testing safe deletion.",
        geographicScope: "Sector 1",
        plannedStartDate: "2026-12-01",
        plannedEndDate: "2026-12-05",
        createdBy: "user-rwa-owner",
      });

      const { rawToken } = createDemoPersonaSession("owner");
      const req = new NextRequest(`http://localhost:3000/api/community/interventions/${created.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
        },
      });

      const res = await handleInterventionDetailDelete(req, { params: { interventionId: created.id } });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);

      // Verify deletion in repository
      expect(interventionRepository.getById(created.id)).toBeNull();
    });
  });

  describe("4. Environmental Observation Registry API (/api/community/interventions/[interventionId]/observations)", () => {
    it("rejects viewer recording attempt with 403 INSUFFICIENT_PERMISSIONS", async () => {
      const { rawToken } = createDemoPersonaSession("viewer");
      const body = {
        periodType: "post_intervention",
        observationTimestamp: "2026-11-26T12:00:00.000Z",
        geographicReference: "Anand Vihar Sector 4",
        providerName: "Citizen_Sensor_Node_1",
        pollutant: "PM2.5",
        originalValue: 145.2,
        originalUnit: "µg/m³",
        originalScale: "raw_concentration",
        methodology: "indicative_low_cost_sensor",
        dataFreshness: "fresh",
        sourceAttribution: "Community Indicative Node",
        verificationStatus: "self_reported",
      };

      const req = new NextRequest("http://localhost:3000/api/community/interventions/intv-anand-vihar-anti-burning/observations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify(body),
      });

      const res = await handleObservationsPost(req, { params: { interventionId: "intv-anand-vihar-anti-burning" } });
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.code).toBe("INSUFFICIENT_PERMISSIONS");
    });

    it("allows contributor to record a valid environmental observation with 201 CREATED", async () => {
      const { rawToken } = createDemoPersonaSession("contributor");
      const body = {
        periodType: "post_intervention",
        observationTimestamp: "2026-11-26T14:00:00.000Z",
        geographicReference: "Anand Vihar ISBT Perimeter",
        providerName: "CPCB_Continuous_Monitor",
        pollutant: "PM2.5",
        originalValue: 138.5,
        originalUnit: "µg/m³",
        originalScale: "raw_concentration",
        methodology: "regulatory_reference_station",
        averagingInterval: "1_hour",
        dataFreshness: "fresh",
        sourceAttribution: "CPCB Official CAAQMS Feed",
        verificationStatus: "official_feed",
      };

      const req = new NextRequest("http://localhost:3000/api/community/interventions/intv-anand-vihar-anti-burning/observations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify(body),
      });

      const res = await handleObservationsPost(req, { params: { interventionId: "intv-anand-vihar-anti-burning" } });
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.observation.id).toBeDefined();
      expect(data.observation.originalValue).toBe(138.5);
      expect(data.observation.recordedBy).toBe("user-resident-contributor");
    });
  });

  describe("5. Observation Correction API (/api/community/observations/[observationId])", () => {
    it("allows original contributor to issue an auditable correction", async () => {
      // 1. Record an initial observation as contributor
      const obs = observationRepository.record({
        interventionId: "intv-anand-vihar-anti-burning",
        communityId: "comm-anand-vihar",
        periodType: "post_intervention",
        observationTimestamp: "2026-11-26T15:00:00.000Z",
        geographicReference: "Anand Vihar Gate 2",
        providerName: "Local_Sensor_1",
        pollutant: "PM2.5",
        originalValue: 250,
        originalUnit: "µg/m³",
        originalScale: "raw_concentration",
        methodology: "indicative_low_cost_sensor",
        dataFreshness: "fresh",
        sourceAttribution: "Resident Sensor",
        verificationStatus: "self_reported",
        recordedBy: "user-resident-contributor",
      });

      // 2. Issue correction
      const { rawToken } = createDemoPersonaSession("contributor");
      const req = new NextRequest(`http://localhost:3000/api/community/observations/${obs.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          originalValue: 150, // Corrected from 250
          correctionReason: "Sensor zero-drift recalibrated after initial reading.",
        }),
      });

      const res = await handleObservationCorrectionPatch(req, { params: { observationId: obs.id } });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.observation.originalValue).toBe(150);
      expect(data.observation.isCorrection).toBe(true);
      expect(data.observation.originalRecordId).toBe(obs.id);
      expect(data.observation.correctionReason).toContain("recalibrated");
    });
  });

  describe("6. Outcome Evaluation & Recommendations API", () => {
    it("rejects non-organizer evaluation trigger with 403 INSUFFICIENT_PERMISSIONS", async () => {
      const { rawToken } = createDemoPersonaSession("contributor");
      const req = new NextRequest("http://localhost:3000/api/community/interventions/intv-anand-vihar-anti-burning/evaluate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({ comparisonMethodology: "direct_comparison" }),
      });

      const res = await handleEvaluatePost(req, { params: { interventionId: "intv-anand-vihar-anti-burning" } });
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.code).toBe("INSUFFICIENT_PERMISSIONS");
    });

    it("allows organizer/owner to execute deterministic outcome evaluation and returns recommendations", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const req = new NextRequest("http://localhost:3000/api/community/interventions/intv-anand-vihar-anti-burning/evaluate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({ comparisonMethodology: "period_averaging" }),
      });

      const res = await handleEvaluatePost(req, { params: { interventionId: "intv-anand-vihar-anti-burning" } });
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.assessment).toBeDefined();
      expect(data.assessment.isComparable).toBe(true);
      expect(data.assessment.causalityDisclaimer).toBeDefined();
      expect(data.recommendation).toBeDefined();
      expect(data.recommendation.actionItems.length).toBeGreaterThanOrEqual(1);

      // Verify outcomes GET retrieves the persisted assessment
      const getReq = new NextRequest("http://localhost:3000/api/community/interventions/intv-anand-vihar-anti-burning/outcomes", {
        headers: { Authorization: `Bearer ${rawToken}` },
      });
      const getRes = await handleOutcomesGet(getReq, { params: { interventionId: "intv-anand-vihar-anti-burning" } });
      expect(getRes.status).toBe(200);
      const getData = await getRes.json();
      expect(getData.assessments.length).toBeGreaterThanOrEqual(1);
      expect(getData.latestAssessment.id).toBe(data.assessment.id);
      expect(getData.recommendation).toBeDefined();
    });
  });

  describe("6. Level 9.0.1 Security Integrity & Provenance Audits (Audit H & F)", () => {
    it("rejects client submission of 'independently_verified' status with 400 FORGED_VERIFICATION_STATUS", async () => {
      const { rawToken } = createDemoPersonaSession("organizer"); // comm-central-delhi
      const body = {
        periodType: "baseline",
        observationTimestamp: new Date().toISOString(),
        geographicReference: "Campus Gate 1",
        providerName: "Central Delhi Sensor",
        pollutant: "PM2.5",
        originalValue: 92.5,
        originalUnit: "ug/m3",
        originalScale: "raw_concentration",
        methodology: "indicative_low_cost_sensor",
        sourceAttribution: "Self-Reported Station",
        verificationStatus: "independently_verified", // FORGERY ATTEMPT
      };

      const req = new NextRequest(
        "http://localhost:3000/api/community/interventions/intv-delhi-school-zero-idling/observations",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${rawToken}`,
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify(body),
        }
      );

      const res = await handleObservationsPost(req, { params: { interventionId: "intv-delhi-school-zero-idling" } });
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.code).toBe("FORGED_VERIFICATION_STATUS");
    });

    it("rejects intervention creation when campaignId belongs to a different community (RESOURCE_ID_MISMATCH)", async () => {
      const { rawToken } = createDemoPersonaSession("owner"); // comm-anand-vihar
      const body = {
        campaignId: "camp-school-zero-idling-2026", // Belongs to comm-delhi-central!
        communityId: "comm-anand-vihar",
        title: "Cross-Community Campaign Substitution Attack",
        description: "Attempting to link Anand Vihar intervention to Central Delhi campaign.",
        category: "low_emission_transportation",
        environmentalObjective: "Testing IDOR cross-link defense.",
        geographicScope: "Sector 4",
        plannedStartDate: "2026-11-27",
        plannedEndDate: "2026-12-10",
        expectedOutcomeIndicators: ["pm25"],
      };

      const req = new NextRequest("http://localhost:3000/api/community/interventions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify(body),
      });

      const res = await handleInterventionsPost(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.code).toBe("RESOURCE_ID_MISMATCH");
    });

    it("rejects observation recording when body interventionId mismatches path parameter (RESOURCE_ID_MISMATCH)", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const body = {
        interventionId: "intv-delhi-school-zero-idling", // Mismatch with path parameter!
        periodType: "baseline",
        observationTimestamp: new Date().toISOString(),
        geographicReference: "Anand Vihar Sector 4",
        providerName: "DPCC_CAAQMS",
        pollutant: "PM2.5",
        originalValue: 180.0,
        originalUnit: "ug/m3",
        originalScale: "raw_concentration",
        methodology: "regulatory_reference_station",
        sourceAttribution: "DPCC Feed",
      };

      const req = new NextRequest(
        "http://localhost:3000/api/community/interventions/intv-anand-vihar-anti-burning/observations",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${rawToken}`,
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify(body),
        }
      );

      const res = await handleObservationsPost(req, { params: { interventionId: "intv-anand-vihar-anti-burning" } });
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.code).toBe("RESOURCE_ID_MISMATCH");
    });
  });
});
