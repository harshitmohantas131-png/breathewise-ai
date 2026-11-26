import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { POST as handleLoginPost } from "@/app/api/auth/login/route";
import { POST as handleLogoutPost } from "@/app/api/auth/logout/route";
import { GET as handleParticipationGet, POST as handleParticipationPost } from "@/app/api/community/participation/route";
import { PATCH as handleParticipationPatch, DELETE as handleParticipationDelete } from "@/app/api/community/participation/[recordId]/route";
import { GET as handleCampaignsGet, POST as handleCampaignsPost } from "@/app/api/community/campaigns/route";
import {
  GET as handleCampaignDetailGet,
  PATCH as handleCampaignDetailPatch,
  DELETE as handleCampaignDetailDelete,
} from "@/app/api/community/campaigns/[campaignId]/route";
import {
  GET as handleCampaignActivitiesGet,
  POST as handleActivitiesPost,
} from "@/app/api/community/campaigns/[campaignId]/activities/route";
import {
  GET as handleActivityGet,
  PATCH as handleActivityPatch,
  DELETE as handleActivityDelete,
} from "@/app/api/community/activities/[activityId]/route";
import { POST as handleMembershipsPost } from "@/app/api/community/memberships/route";
import { GET as handleAnalyticsGet } from "@/app/api/community/analytics/[campaignId]/route";
import { ensureDatabaseMigrated } from "@/lib/db/migrations";
import { getDb, resetDbConnection } from "@/lib/db/connection";
import { authRateLimiter, campaignRateLimiter } from "@/lib/security/rate-limiter";
import { createDemoPersonaSession, createSession, validateSession } from "@/lib/auth/session-manager";
import { campaignRepository } from "@/lib/community/campaign-repository";
import { activityRepository } from "@/lib/community/activity-repository";
import { hashPassword, needsRehash } from "@/lib/auth/password";
import crypto from "node:crypto";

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
          activityId: "act-night-vigilance-1",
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

    it("rejects state-changing requests with browser session cookie when Origin and Referer are absent in strict mode", async () => {
      const origStrict = process.env.STRICT_CSRF;
      try {
        process.env.STRICT_CSRF = "true";
        const { rawToken } = createDemoPersonaSession("owner");
        const req = new NextRequest("http://localhost:3000/api/community/memberships", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Host: "localhost:3000",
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
      } finally {
        if (origStrict === undefined) {
          delete process.env.STRICT_CSRF;
        } else {
          process.env.STRICT_CSRF = origStrict;
        }
      }
    });

    it("rejects state-changing requests when Host header does not match ALLOWED_HOSTS", async () => {
      const origAllowed = process.env.ALLOWED_HOSTS;
      try {
        process.env.ALLOWED_HOSTS = "app.breathewise.ai,localhost";
        const { rawToken } = createDemoPersonaSession("owner");
        const req = new NextRequest("http://localhost:3000/api/community/memberships", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Host: "untrusted-poisoned-host.evil.com",
            Origin: "http://untrusted-poisoned-host.evil.com",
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
      } finally {
        if (origAllowed === undefined) {
          delete process.env.ALLOWED_HOSTS;
        } else {
          process.env.ALLOWED_HOSTS = origAllowed;
        }
      }
    });
  });

  describe("5. Complete Community Route Authorization & Resource-ID Substitution Defense", () => {
    let privateCampaignId: string;
    let privateActivityId: string;

    beforeEach(() => {
      // Create a private campaign in comm-anand-vihar
      const campaign = campaignRepository.create({
        communityId: "comm-anand-vihar",
        createdBy: "user-rwa-owner",
        title: "Confidential Internal Security Patrol",
        objective: "Private security review not intended for public disclosure.",
        targetParticipantGroup: "rwa",
        selectedActionIds: ["comm_anti_open_burning"],
        startDate: "2026-12-01",
        endDate: "2026-12-31",
        isPublic: false,
      });
      privateCampaignId = campaign.id;

      // Add activity to private campaign
      const activity = activityRepository.create({
        campaignId: privateCampaignId,
        communityActionId: "comm_anti_open_burning",
        title: "Confidential Night Patrol",
        description: "Restricted instructions",
        assignedRole: "rwa",
        startDate: "2026-12-01",
        endDate: "2026-12-31",
        targetParticipationCount: 10,
        createdBy: "user-rwa-owner",
        communityId: "comm-anand-vihar",
      });
      privateActivityId = activity.id;
    });

    it("rejects unauthenticated requests to view private campaigns with 401 UNAUTHORIZED", async () => {
      const req = new NextRequest(`http://localhost:3000/api/community/campaigns/${privateCampaignId}`);
      const res = await handleCampaignDetailGet(req, { params: { campaignId: privateCampaignId } });
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.code).toBe("UNAUTHORIZED");
    });

    it("rejects unauthenticated requests to view private campaign activities with 401 UNAUTHORIZED", async () => {
      const req = new NextRequest(`http://localhost:3000/api/community/campaigns/${privateCampaignId}/activities`);
      const res = await handleCampaignActivitiesGet(req, { params: { campaignId: privateCampaignId } });
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.code).toBe("UNAUTHORIZED");
    });

    it("rejects unauthenticated requests to view private activities with 401 UNAUTHORIZED", async () => {
      const req = new NextRequest(`http://localhost:3000/api/community/activities/${privateActivityId}`);
      const res = await handleActivityGet(req, { params: { activityId: privateActivityId } });
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.code).toBe("UNAUTHORIZED");
    });

    it("rejects cross-community authenticated access to private campaigns with 403 CROSS_COMMUNITY_DENIED", async () => {
      // Create a user who only holds membership in comm-delhi-central, NOT in comm-anand-vihar
      const db = getDb();
      const foreignUserId = `user-foreign-${Date.now()}`;
      db.prepare(`
        INSERT INTO users (id, email, display_name, password_hash, salt, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        foreignUserId,
        `foreign-${Date.now()}@central.demo`,
        "Foreign Central User",
        "h",
        "s",
        new Date().toISOString(),
        new Date().toISOString()
      );
      db.prepare(`
        INSERT INTO community_memberships (id, user_id, community_id, role, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(`mem-foreign-${Date.now()}`, foreignUserId, "comm-delhi-central", "viewer", new Date().toISOString(), new Date().toISOString());

      const { rawToken } = createSession(foreignUserId);
      const req = new NextRequest(`http://localhost:3000/api/community/campaigns/${privateCampaignId}`, {
        headers: { Authorization: `Bearer ${rawToken}` },
      });
      const res = await handleCampaignDetailGet(req, { params: { campaignId: privateCampaignId } });
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.code).toBe("CROSS_COMMUNITY_DENIED");
    });

    it("rejects resource-ID substitution in POST /api/community/campaigns/[id]/activities", async () => {
      const { rawToken } = createDemoPersonaSession("organizer");
      const req = new NextRequest(`http://localhost:3000/api/community/campaigns/camp-delhi-anti-burning-2026/activities`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
        },
        body: JSON.stringify({
          campaignId: "substitute-different-campaign-id", // Mismatched body ID
          actionId: "comm_anti_open_burning",
          title: "Spoofed Activity",
          role: "rwa",
          operationalInstructions: "Test",
          startDate: "2026-12-01",
          endDate: "2026-12-31",
          targetParticipants: 10,
        }),
      });

      const res = await handleActivitiesPost(req, { params: { campaignId: "camp-delhi-anti-burning-2026" } });
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.code).toBe("RESOURCE_ID_MISMATCH");
    });

    it("rejects resource-ID substitution in POST /api/community/participation when activity does not belong to campaign", async () => {
      const { rawToken } = createDemoPersonaSession("contributor");
      // act-night-vigilance-1 belongs to camp-delhi-anti-burning-2026, NOT camp-school-zero-idling-2026
      const req = new NextRequest("http://localhost:3000/api/community/participation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
        },
        body: JSON.stringify({
          activityId: "act-night-vigilance-1",
          campaignId: "camp-school-zero-idling-2026", // Mismatched valid campaign
          contributorName: "Amit Patel",
          contributionType: "rounds",
          quantity: 2,
        }),
      });

      const res = await handleParticipationPost(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.code).toBe("RESOURCE_ID_MISMATCH");
    });

    it("rejects resource-ID substitution in PATCH /api/community/activities/[id]", async () => {
      const { rawToken } = createDemoPersonaSession("organizer");
      const req = new NextRequest("http://localhost:3000/api/community/activities/act-night-vigilance-1", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
        },
        body: JSON.stringify({
          id: "mismatched-activity-id",
          status: "ongoing",
        }),
      });

      const res = await handleActivityPatch(req, { params: { activityId: "act-night-vigilance-1" } });
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.code).toBe("RESOURCE_ID_MISMATCH");
    });

    it("allows public access to public campaigns, activities, and analytics without authentication", async () => {
      // GET public campaign
      const campReq = new NextRequest("http://localhost:3000/api/community/campaigns/camp-delhi-anti-burning-2026");
      const campRes = await handleCampaignDetailGet(campReq, { params: { campaignId: "camp-delhi-anti-burning-2026" } });
      expect(campRes.status).toBe(200);

      // GET public campaign activities
      const actReq = new NextRequest("http://localhost:3000/api/community/campaigns/camp-delhi-anti-burning-2026/activities");
      const actRes = await handleCampaignActivitiesGet(actReq, { params: { campaignId: "camp-delhi-anti-burning-2026" } });
      expect(actRes.status).toBe(200);

      // GET public campaign analytics
      const anaReq = new NextRequest("http://localhost:3000/api/community/analytics/camp-delhi-anti-burning-2026");
      const anaRes = await handleAnalyticsGet(anaReq, { params: { campaignId: "camp-delhi-anti-burning-2026" } });
      expect(anaRes.status).toBe(200);
    });
  });

  describe("6. Session Rotation & Rehash-On-Success Migration", () => {
    it("transparently migrates legacy password hashes to modern OWASP work factor upon successful login", async () => {
      const db = getDb();
      const testEmail = `legacy-user-${Date.now()}@migration.test`;
      const salt = crypto.randomBytes(32).toString("hex");

      // Seed a user with legacy 10,000-iteration unprefixed hash
      const legacyHash = crypto.pbkdf2Sync("MigrationPass@2026", salt, 10_000, 64, "sha256").toString("hex");
      db.prepare(`
        INSERT INTO users (id, email, display_name, password_hash, salt, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(`user-legacy-${Date.now()}`, testEmail, "Legacy User", legacyHash, salt, new Date().toISOString(), new Date().toISOString());

      // Initial state: needs rehash
      expect(needsRehash(legacyHash)).toBe(true);

      // Login with valid credentials
      const req = new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: testEmail, password: "MigrationPass@2026" }),
      });

      const res = await handleLoginPost(req);
      expect(res.status).toBe(200);

      // Verify that user's password_hash was automatically rehashed to modern prefixed format
      const updatedUser = db.prepare("SELECT password_hash FROM users WHERE email = ?").get(testEmail) as { password_hash: string };
      expect(updatedUser.password_hash).toMatch(/^pbkdf2:sha256:\d+:[a-f0-9]{128}$/);
      expect(needsRehash(updatedUser.password_hash)).toBe(false);
    });

    it("rotates session upon login, invalidating prior session tokens", async () => {
      // 1. Create initial session
      const { rawToken: initialToken } = createDemoPersonaSession("contributor");
      expect(validateSession(initialToken)).not.toBeNull();

      // 2. Perform login with prior token in Cookie header
      const req = new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `breathewise_session=${initialToken}`,
        },
        body: JSON.stringify({ demoPersona: "contributor" }),
      });

      const res = await handleLoginPost(req);
      expect(res.status).toBe(200);

      // 3. Verify old token is now invalidated in the database
      expect(validateSession(initialToken)).toBeNull();

      // 4. Verify new token is valid
      const newCookie = res.cookies.get("breathewise_session")?.value;
      expect(newCookie).toBeDefined();
      expect(newCookie).not.toBe(initialToken);
      expect(validateSession(newCookie!)).not.toBeNull();
    });
  });
});
