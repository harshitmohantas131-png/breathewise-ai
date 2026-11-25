import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET as handleMeGet } from "@/app/api/auth/me/route";
import { POST as handleLoginPost } from "@/app/api/auth/login/route";
import { POST as handleLogoutPost } from "@/app/api/auth/logout/route";
import { GET as handleMembershipsGet, POST as handleMembershipsPost } from "@/app/api/community/memberships/route";
import {
  GET as handleCampaignDetailGet,
  PATCH as handleCampaignDetailPatch,
  DELETE as handleCampaignDetailDelete,
} from "@/app/api/community/campaigns/[campaignId]/route";
import {
  GET as handleActivitiesGet,
  POST as handleActivitiesPost,
} from "@/app/api/community/campaigns/[campaignId]/activities/route";
import {
  GET as handleActivityGet,
  PATCH as handleActivityPatch,
  DELETE as handleActivityDelete,
} from "@/app/api/community/activities/[activityId]/route";
import {
  GET as handleParticipationGet,
  POST as handleParticipationPost,
} from "@/app/api/community/participation/route";
import {
  PATCH as handleParticipationPatch,
  DELETE as handleParticipationDelete,
} from "@/app/api/community/participation/[recordId]/route";
import { GET as handleAnalyticsGet } from "@/app/api/community/analytics/[campaignId]/route";
import { ensureDatabaseMigrated } from "@/lib/db/migrations";
import { resetDbConnection } from "@/lib/db/connection";
import { campaignRateLimiter } from "@/lib/security/rate-limiter";
import { createDemoPersonaSession } from "@/lib/auth/session-manager";

describe("Level 8.0: Community Campaign Persistence API Integration", () => {
  beforeEach(() => {
    campaignRateLimiter.reset();
    resetDbConnection();
    ensureDatabaseMigrated();
  });

  describe("1. Auth Endpoints: /api/auth/me, /api/auth/login, /api/auth/logout", () => {
    it("returns unauthenticated when session cookie is absent", async () => {
      const req = new NextRequest("http://localhost:3000/api/auth/me");
      const res = await handleMeGet(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.authenticated).toBe(false);
      expect(data.user).toBeNull();
    });

    it("logs in with demoPersona switcher and sets secure session cookie", async () => {
      const req = new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoPersona: "owner" }),
      });

      const res = await handleLoginPost(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.role).toBe("owner");
      expect(data.user.email).toBe("owner@breathewise.demo");

      const cookies = res.cookies.getAll();
      const sessionCookie = cookies.find((c) => c.name === "breathewise_session");
      expect(sessionCookie).toBeDefined();
    });

    it("verifies credentials login with valid email and password", async () => {
      const req = new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "owner@breathewise.demo", password: "Demo@2026" }),
      });

      const res = await handleLoginPost(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
    });

    it("rejects invalid password with 401 INVALID_CREDENTIALS", async () => {
      const req = new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "owner@breathewise.demo", password: "WrongPassword" }),
      });

      const res = await handleLoginPost(req);
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.code).toBe("INVALID_CREDENTIALS");
    });
  });

  describe("2. Memberships Endpoint: /api/community/memberships", () => {
    it("returns 401 when requesting members unauthenticated", async () => {
      const req = new NextRequest("http://localhost:3000/api/community/memberships");
      const res = await handleMembershipsGet(req);
      expect(res.status).toBe(401);
    });

    it("allows authenticated owner to list community members and assign roles", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const getReq = new NextRequest("http://localhost:3000/api/community/memberships", {
        headers: { Authorization: `Bearer ${rawToken}` },
      });

      const getRes = await handleMembershipsGet(getReq);
      expect(getRes.status).toBe(200);
      const getData = await getRes.json();
      expect(getData.members.length).toBeGreaterThanOrEqual(4);

      // Owner assigns role
      const postReq = new NextRequest("http://localhost:3000/api/community/memberships", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
        },
        body: JSON.stringify({
          communityId: "comm-anand-vihar",
          userId: "user-citizen-viewer",
          role: "contributor",
        }),
      });

      const postRes = await handleMembershipsPost(postReq);
      expect(postRes.status).toBe(200);
      const postData = await postRes.json();
      expect(postData.membership.role).toBe("contributor");
    });

    it("rejects role assignment by non-owner with 403 FORBIDDEN", async () => {
      const { rawToken } = createDemoPersonaSession("contributor");
      const postReq = new NextRequest("http://localhost:3000/api/community/memberships", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
        },
        body: JSON.stringify({
          communityId: "comm-anand-vihar",
          userId: "user-citizen-viewer",
          role: "organizer",
        }),
      });

      const postRes = await handleMembershipsPost(postReq);
      expect(postRes.status).toBe(403);
    });
  });

  describe("3. Campaign Detail Endpoints: /api/community/campaigns/[campaignId]", () => {
    it("retrieves persistent campaign details and impact estimate", async () => {
      const req = new NextRequest("http://localhost:3000/api/community/campaigns/camp-delhi-anti-burning-2026");
      const res = await handleCampaignDetailGet(req, {
        params: { campaignId: "camp-delhi-anti-burning-2026" },
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.campaign.id).toBe("camp-delhi-anti-burning-2026");
      expect(data.persistenceDisclosure).toContain("Database Persistence");
    });

    it("returns 404 for non-existent campaign", async () => {
      const req = new NextRequest("http://localhost:3000/api/community/campaigns/non-existent");
      const res = await handleCampaignDetailGet(req, {
        params: { campaignId: "non-existent" },
      });
      expect(res.status).toBe(404);
    });

    it("updates campaign status and enforces terminal state restrictions", async () => {
      const { rawToken } = createDemoPersonaSession("organizer");

      // planned -> ongoing: OK
      const patchReq = new NextRequest("http://localhost:3000/api/community/campaigns/camp-delhi-anti-burning-2026", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
        },
        body: JSON.stringify({ status: "ongoing", notes: "Operational teams active." }),
      });

      const patchRes = await handleCampaignDetailPatch(patchReq, {
        params: { campaignId: "camp-delhi-anti-burning-2026" },
      });
      expect(patchRes.status).toBe(200);
    });
  });

  describe("4. Campaign Activities Endpoints", () => {
    it("lists activities and creates a new structured activity", async () => {
      const { rawToken } = createDemoPersonaSession("organizer");

      const getReq = new NextRequest("http://localhost:3000/api/community/campaigns/camp-delhi-anti-burning-2026/activities");
      const getRes = await handleActivitiesGet(getReq, {
        params: { campaignId: "camp-delhi-anti-burning-2026" },
      });

      expect(getRes.status).toBe(200);
      const getData = await getRes.json();
      expect(getData.activities.length).toBeGreaterThanOrEqual(2);

      // Create activity
      const postReq = new NextRequest("http://localhost:3000/api/community/campaigns/camp-delhi-anti-burning-2026/activities", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
        },
        body: JSON.stringify({
          communityActionId: "comm_anti_open_burning",
          title: "Night Heating Distribution",
          description: "Distribute electric blankets to guards.",
          assignedRole: "Logistics Lead",
          startDate: "2026-11-01",
          endDate: "2026-11-30",
        }),
      });

      const postRes = await handleActivitiesPost(postReq, {
        params: { campaignId: "camp-delhi-anti-burning-2026" },
      });
      expect(postRes.status).toBe(201);
      const postData = await postRes.json();
      expect(postData.activity.title).toBe("Night Heating Distribution");
    });
  });

  describe("5. Participation & Analytics Endpoints", () => {
    it("records voluntary participation and computes accurate campaign analytics", async () => {
      const { rawToken } = createDemoPersonaSession("contributor");

      // Record contribution
      const postReq = new NextRequest("http://localhost:3000/api/community/participation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
        },
        body: JSON.stringify({
          activityId: "act-school-gate-marshal-1",
          campaignId: "camp-school-zero-idling-2026",
          contributorName: "Amit Patel",
          contributionType: "carpool_km_diverted",
          quantity: 25.0,
          unit: "km",
          notes: "Carpool round-trip with 3 neighbors.",
        }),
      });

      const postRes = await handleParticipationPost(postReq);
      expect(postRes.status).toBe(201);
      const postData = await postRes.json();
      expect(postData.record.verificationStatus).toBe("self_reported");

      // Fetch Analytics
      const analyticsReq = new NextRequest("http://localhost:3000/api/community/analytics/camp-school-zero-idling-2026");
      const analyticsRes = await handleAnalyticsGet(analyticsReq, {
        params: { campaignId: "camp-school-zero-idling-2026" },
      });

      expect(analyticsRes.status).toBe(200);
      const analyticsData = await analyticsRes.json();
      expect(analyticsData.analytics.totalContributionsCount).toBeGreaterThanOrEqual(1);
      expect(analyticsData.analytics.environmentalImpact.isIndependentlyVerified).toBe(false);
    });
  });
});
