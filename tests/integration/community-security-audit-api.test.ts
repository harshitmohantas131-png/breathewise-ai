import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { POST as handleLoginPost } from "@/app/api/auth/login/route";
import { POST as handleLogoutPost } from "@/app/api/auth/logout/route";
import { GET as handleParticipationGet, POST as handleParticipationPost } from "@/app/api/community/participation/route";
import { PATCH as handleParticipationPatch, DELETE as handleParticipationDelete } from "@/app/api/community/participation/[recordId]/route";
import { POST as handleCampaignsPost } from "@/app/api/community/campaigns/route";
import { DELETE as handleCampaignDetailDelete } from "@/app/api/community/campaigns/[campaignId]/route";
import { POST as handleActivitiesPost } from "@/app/api/community/campaigns/[campaignId]/activities/route";
import { DELETE as handleActivityDelete } from "@/app/api/community/activities/[activityId]/route";
import { POST as handleMembershipsPost } from "@/app/api/community/memberships/route";
import { GET as handleAnalyticsGet } from "@/app/api/community/analytics/[campaignId]/route";
import { ensureDatabaseMigrated } from "@/lib/db/migrations";
import { resetDbConnection } from "@/lib/db/connection";
import { authRateLimiter, campaignRateLimiter } from "@/lib/security/rate-limiter";
import { createDemoPersonaSession } from "@/lib/auth/session-manager";

describe("Level 8.0.1: Security, Authorization & Privacy API Integration Audit", () => {
  beforeEach(() => {
    campaignRateLimiter.reset();
    authRateLimiter.reset();
    resetDbConnection();
    ensureDatabaseMigrated();
  });

  describe("1. Public Endpoint & Data Privacy Audit", () => {
    it("rejects unauthenticated requests to view participation records with 401 UNAUTHORIZED", async () => {
      const req = new NextRequest("http://localhost:3000/api/community/participation?campaignId=camp-delhi-anti-burning-2026");
      const res = await handleParticipationGet(req);
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.code).toBe("UNAUTHORIZED");
    });

    it("prevents contributors from inspecting another member's contribution records", async () => {
      const { rawToken } = createDemoPersonaSession("contributor");
      // user-resident-contributor attempts to query user-rwa-owner's personal participation logs
      const req = new NextRequest("http://localhost:3000/api/community/participation?userId=user-rwa-owner", {
        headers: { Authorization: `Bearer ${rawToken}` },
      });
      const res = await handleParticipationGet(req);
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.code).toBe("FORBIDDEN");
    });

    it("blocks cross-community participation access for foreign communities", async () => {
      // user-citizen-viewer has membership in comm-anand-vihar, NOT in comm-delhi-central
      const { rawToken } = createDemoPersonaSession("viewer");
      const req = new NextRequest("http://localhost:3000/api/community/participation?campaignId=camp-school-zero-idling-2026", {
        headers: { Authorization: `Bearer ${rawToken}` },
      });
      const res = await handleParticipationGet(req);
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.code).toBe("CROSS_COMMUNITY_DENIED");
    });
  });

  describe("2. RBAC Privilege Escalation & Viewer Restrictions", () => {
    it("rejects viewer attempts to record participation with 403 FORBIDDEN", async () => {
      const { rawToken } = createDemoPersonaSession("viewer");
      const req = new NextRequest("http://localhost:3000/api/community/participation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
        },
        body: JSON.stringify({
          activityId: "act-anti-burning-patrol-1",
          campaignId: "camp-delhi-anti-burning-2026",
          contributorName: "Sunita Rao",
          contributionType: "rounds",
          quantity: 1,
        }),
      });

      const res = await handleParticipationPost(req);
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.code).toBe("FORBIDDEN");
    });

    it("rejects contributor attempts to create campaigns with 403 FORBIDDEN", async () => {
      const { rawToken } = createDemoPersonaSession("contributor");
      const req = new NextRequest("http://localhost:3000/api/community/campaigns", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
        },
        body: JSON.stringify({
          title: "Unauthorized Campaign Creation",
          objective: "Attempting privilege escalation.",
          targetParticipantGroup: "rwa",
          selectedActionIds: ["comm_anti_open_burning"],
          startDate: "2026-12-01",
          endDate: "2026-12-31",
        }),
      });

      const res = await handleCampaignsPost(req);
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.code).toBe("FORBIDDEN");
    });

    it("rejects organizer attempts to delete campaigns (Owner only)", async () => {
      const { rawToken } = createDemoPersonaSession("organizer");
      const req = new NextRequest("http://localhost:3000/api/community/campaigns/camp-delhi-anti-burning-2026", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${rawToken}` },
      });

      const res = await handleCampaignDetailDelete(req, {
        params: { campaignId: "camp-delhi-anti-burning-2026" },
      });
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.code).toBe("FORBIDDEN");
    });
  });

  describe("3. Demo Authentication Isolation in Production", () => {
    const originalEnv = process.env.NODE_ENV;
    const originalAllowDemo = process.env.ALLOW_DEMO_AUTH;

    afterEach(() => {
      (process.env as Record<string, string | undefined>).NODE_ENV = originalEnv;
      process.env.ALLOW_DEMO_AUTH = originalAllowDemo;
    });

    it("strictly blocks 1-click demo persona switcher in production environments", async () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.ALLOW_DEMO_AUTH;

      const req = new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoPersona: "owner" }),
      });

      const res = await handleLoginPost(req);
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.code).toBe("DEMO_MODE_DISABLED");
    });

    it("blocks default demo credentials login in production environments", async () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.ALLOW_DEMO_AUTH;

      const req = new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "owner@breathewise.demo", password: "Demo@2026" }),
      });

      const res = await handleLoginPost(req);
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.code).toBe("DEMO_CREDENTIALS_BLOCKED");
    });
  });

  describe("4. Verification Forgery & CSRF Origin Protection", () => {
    it("rejects client attempts to assign independently_verified status", async () => {
      const { rawToken } = createDemoPersonaSession("contributor");
      const req = new NextRequest("http://localhost:3000/api/community/participation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
        },
        body: JSON.stringify({
          activityId: "act-anti-burning-patrol-1",
          campaignId: "camp-delhi-anti-burning-2026",
          contributorName: "Amit Patel",
          contributionType: "rounds",
          quantity: 2,
          verificationStatus: "independently_verified",
        }),
      });

      const res = await handleParticipationPost(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.code).toBe("FORGED_VERIFICATION_STATUS");
    });

    it("rejects state-changing requests when Origin header does not match Host (CSRF defense)", async () => {
      const { rawToken } = createDemoPersonaSession("owner");
      const req = new NextRequest("http://localhost:3000/api/community/memberships", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Host: "localhost:3000",
          Origin: "http://malicious-attacker-site.com",
          Cookie: `breathewise_session=${rawToken}`,
        },
        body: JSON.stringify({
          communityId: "comm-anand-vihar",
          userId: "user-citizen-viewer",
          role: "owner",
        }),
      });

      const res = await handleMembershipsPost(req);
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.code).toBe("CSRF_ORIGIN_MISMATCH");
    });
  });
});
