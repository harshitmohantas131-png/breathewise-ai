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

  describe("7. Complete Route-and-Method Authorization Matrix (Level 8.0.3)", () => {
    it("verifies Owner permissions: can create, update, and delete campaigns and activities, and manage memberships", async () => {
      const { rawToken: ownerToken } = createDemoPersonaSession("owner");

      // 1. Owner can create campaign
      const createCampReq = new NextRequest("http://localhost:3000/api/community/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          title: "Owner Clean Air Initiative",
          objective: "Reduce vehicular and biomass smoke across Anand Vihar corridor",
          targetParticipantGroup: "rwa",
          selectedActionIds: ["act-anti-burning-patrol"],
          startDate: "2026-11-26",
          endDate: "2026-12-26",
          communityId: "comm-anand-vihar",
        }),
      });
      const createCampRes = await handleCampaignsPost(createCampReq);
      expect(createCampRes.status).toBe(201);
      const campData = await createCampRes.json();
      const testCampId = campData.campaign.id;

      // 2. Owner can create activity under campaign
      const createActReq = new NextRequest(`http://localhost:3000/api/community/campaigns/${testCampId}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          campaignId: testCampId,
          communityActionId: "act-anti-burning-patrol",
          title: "Owner Patrol Activity",
          description: "Routine neighborhood night patrol against illegal burning",
          assignedRole: "Patrol Volunteer",
          startDate: "2026-11-26",
          endDate: "2026-12-26",
        }),
      });
      const createActRes = await handleActivitiesPost(createActReq, { params: { campaignId: testCampId } });
      expect(createActRes.status).toBe(201);
      const actData = await createActRes.json();
      const testActId = actData.activity.id;

      // 3. Owner can update activity
      const patchActReq = new NextRequest(`http://localhost:3000/api/community/activities/${testActId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          id: testActId,
          status: "ongoing",
        }),
      });
      const patchActRes = await handleActivityPatch(patchActReq, { params: { activityId: testActId } });
      expect(patchActRes.status).toBe(200);

      // 4. Owner can update campaign
      const patchCampReq = new NextRequest(`http://localhost:3000/api/community/campaigns/${testCampId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          id: testCampId,
          status: "cancelled",
          notes: "Cancelled by owner prior to cleanup deletion.",
        }),
      });
      const patchCampRes = await handleCampaignDetailPatch(patchCampReq, { params: { campaignId: testCampId } });
      expect(patchCampRes.status).toBe(200);

      // 5. Owner can assign membership role
      const memReq = new NextRequest("http://localhost:3000/api/community/memberships", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          communityId: "comm-anand-vihar",
          userId: "user-citizen-viewer",
          role: "contributor",
        }),
      });
      const memRes = await handleMembershipsPost(memReq);
      expect(memRes.status).toBe(200);

      // 6. Owner can delete activity (when no participation exists)
      const delActReq = new NextRequest(`http://localhost:3000/api/community/activities/${testActId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      const delActRes = await handleActivityDelete(delActReq, { params: { activityId: testActId } });
      expect(delActRes.status).toBe(200);

      // 7. Owner can delete campaign (when no participation exists)
      const delCampReq = new NextRequest(`http://localhost:3000/api/community/campaigns/${testCampId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      const delCampRes = await handleCampaignDetailDelete(delCampReq, { params: { campaignId: testCampId } });
      expect(delCampRes.status).toBe(200);
    });

    it("verifies Organizer permissions: can create and update, but CANNOT delete campaigns/activities or assign memberships", async () => {
      const { rawToken: orgToken } = createDemoPersonaSession("organizer");

      // 1. Organizer can create campaign
      const createCampReq = new NextRequest("http://localhost:3000/api/community/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${orgToken}` },
        body: JSON.stringify({
          title: "Organizer Test Campaign",
          objective: "Organize campus anti-idling and waste management",
          targetParticipantGroup: "rwa",
          selectedActionIds: ["act-anti-burning-patrol"],
          startDate: "2026-11-26",
          endDate: "2026-12-26",
          communityId: "comm-anand-vihar",
        }),
      });
      const createCampRes = await handleCampaignsPost(createCampReq);
      expect(createCampRes.status).toBe(201);
      const campData = await createCampRes.json();
      const testCampId = campData.campaign.id;

      // 2. Organizer can update campaign
      const patchCampReq = new NextRequest(`http://localhost:3000/api/community/campaigns/${testCampId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${orgToken}` },
        body: JSON.stringify({
          id: testCampId,
          status: "ongoing",
        }),
      });
      const patchCampRes = await handleCampaignDetailPatch(patchCampReq, { params: { campaignId: testCampId } });
      expect(patchCampRes.status).toBe(200);

      // 3. Organizer CANNOT delete campaign (requires Owner)
      const delCampReq = new NextRequest(`http://localhost:3000/api/community/campaigns/${testCampId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${orgToken}` },
      });
      const delCampRes = await handleCampaignDetailDelete(delCampReq, { params: { campaignId: testCampId } });
      expect(delCampRes.status).toBe(403);
      const delCampData = await delCampRes.json();
      expect(delCampData.code).toBe("FORBIDDEN");

      // 4. Organizer CANNOT assign membership roles (requires Owner)
      const memReq = new NextRequest("http://localhost:3000/api/community/memberships", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${orgToken}` },
        body: JSON.stringify({
          communityId: "comm-anand-vihar",
          userId: "user-citizen-viewer",
          role: "organizer",
        }),
      });
      const memRes = await handleMembershipsPost(memReq);
      expect(memRes.status).toBe(403);
      const memData = await memRes.json();
      expect(memData.code).toBe("FORBIDDEN");

      // Clean up test campaign with owner credentials
      const { rawToken: ownerToken } = createDemoPersonaSession("owner");
      const cleanReq = new NextRequest(`http://localhost:3000/api/community/campaigns/${testCampId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      await handleCampaignDetailDelete(cleanReq, { params: { campaignId: testCampId } });
    });

    it("verifies Contributor permissions: can log participation, but CANNOT create/update/delete campaigns or activities", async () => {
      const { rawToken: contribToken } = createDemoPersonaSession("contributor");
      const existingCampId = "camp-delhi-anti-burning-2026";
      const existingActId = "act-night-vigilance-1";

      // 1. Contributor CANNOT create campaign
      const createCampReq = new NextRequest("http://localhost:3000/api/community/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${contribToken}` },
        body: JSON.stringify({
          title: "Unauthorized Contributor Campaign",
          objective: "Illegal attempt by contributor to create campaign",
          targetParticipantGroup: "rwa",
          selectedActionIds: ["act-anti-burning-patrol"],
          startDate: "2026-11-26",
          endDate: "2026-12-26",
          communityId: "comm-anand-vihar",
        }),
      });
      const createCampRes = await handleCampaignsPost(createCampReq);
      expect(createCampRes.status).toBe(403);

      // 2. Contributor CANNOT update campaign
      const patchCampReq = new NextRequest(`http://localhost:3000/api/community/campaigns/${existingCampId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${contribToken}` },
        body: JSON.stringify({ id: existingCampId, status: "completed" }),
      });
      const patchCampRes = await handleCampaignDetailPatch(patchCampReq, { params: { campaignId: existingCampId } });
      expect(patchCampRes.status).toBe(403);

      // 3. Contributor CANNOT delete campaign
      const delCampReq = new NextRequest(`http://localhost:3000/api/community/campaigns/${existingCampId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${contribToken}` },
      });
      const delCampRes = await handleCampaignDetailDelete(delCampReq, { params: { campaignId: existingCampId } });
      expect(delCampRes.status).toBe(403);

      // 4. Contributor CANNOT create activity
      const createActReq = new NextRequest(`http://localhost:3000/api/community/campaigns/${existingCampId}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${contribToken}` },
        body: JSON.stringify({
          campaignId: existingCampId,
          communityActionId: "act-anti-burning-patrol",
          title: "Unauthorized Activity",
          description: "Unauthorized activity creation attempt",
          assignedRole: "Patrol Volunteer",
          startDate: "2026-11-26T00:00:00.000Z",
          endDate: "2026-12-26T00:00:00.000Z",
        }),
      });
      const createActRes = await handleActivitiesPost(createActReq, { params: { campaignId: existingCampId } });
      expect(createActRes.status).toBe(403);

      // 5. Contributor CANNOT update activity
      const patchActReq = new NextRequest(`http://localhost:3000/api/community/activities/${existingActId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${contribToken}` },
        body: JSON.stringify({ id: existingActId, status: "completed" }),
      });
      const patchActRes = await handleActivityPatch(patchActReq, { params: { activityId: existingActId } });
      expect(patchActRes.status).toBe(403);

      // 6. Contributor CANNOT delete activity
      const delActReq = new NextRequest(`http://localhost:3000/api/community/activities/${existingActId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${contribToken}` },
      });
      const delActRes = await handleActivityDelete(delActReq, { params: { activityId: existingActId } });
      expect(delActRes.status).toBe(403);
    });

    it("verifies Viewer permissions: can view public information, but is blocked from all state-changing actions", async () => {
      const { rawToken: viewerToken } = createDemoPersonaSession("viewer");
      const existingCampId = "camp-delhi-anti-burning-2026";
      const existingActId = "act-night-vigilance-1";

      // 1. Viewer CANNOT create campaign
      const campRes = await handleCampaignsPost(
        new NextRequest("http://localhost:3000/api/community/campaigns", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${viewerToken}` },
          body: JSON.stringify({
            title: "Viewer Attempt Campaign",
            objective: "Viewer attempting to create campaign",
            targetParticipantGroup: "rwa",
            selectedActionIds: ["act-anti-burning-patrol"],
            startDate: "2026-11-26",
            endDate: "2026-12-26",
            communityId: "comm-anand-vihar",
          }),
        })
      );
      expect(campRes.status).toBe(403);

      // 2. Viewer CANNOT create activity
      const actRes = await handleActivitiesPost(
        new NextRequest(`http://localhost:3000/api/community/campaigns/${existingCampId}/activities`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${viewerToken}` },
          body: JSON.stringify({
            campaignId: existingCampId,
            communityActionId: "act-anti-burning-patrol",
            title: "Viewer Activity",
            description: "Viewer attempting to create activity",
            assignedRole: "Observer",
            startDate: "2026-11-26T00:00:00.000Z",
            endDate: "2026-12-26T00:00:00.000Z",
          }),
        }),
        { params: { campaignId: existingCampId } }
      );
      expect(actRes.status).toBe(403);

      // 3. Viewer CANNOT log participation
      const partRes = await handleParticipationPost(
        new NextRequest("http://localhost:3000/api/community/participation", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${viewerToken}` },
          body: JSON.stringify({
            activityId: existingActId,
            campaignId: existingCampId,
            contributorName: "Viewer Attempt",
            contributionType: "rounds",
            quantity: 1,
          }),
        })
      );
      expect(partRes.status).toBe(403);

      // 4. Viewer CANNOT assign memberships
      const memRes = await handleMembershipsPost(
        new NextRequest("http://localhost:3000/api/community/memberships", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${viewerToken}` },
          body: JSON.stringify({
            communityId: "comm-anand-vihar",
            userId: "user-resident-contributor",
            role: "organizer",
          }),
        })
      );
      expect(memRes.status).toBe(403);

      // 5. Viewer CAN view public campaign details, activities, and analytics
      const getCampRes = await handleCampaignDetailGet(
        new NextRequest(`http://localhost:3000/api/community/campaigns/${existingCampId}`, {
          headers: { Authorization: `Bearer ${viewerToken}` },
        }),
        { params: { campaignId: existingCampId } }
      );
      expect(getCampRes.status).toBe(200);
    });

    it("verifies Cross-Community Isolation: users cannot access or modify resources in foreign communities", async () => {
      // Create user that belongs ONLY to comm-delhi-central
      const db = getDb();
      const foreignUserId = `user-foreign-${Date.now()}`;
      db.prepare(`
        INSERT INTO users (id, email, display_name, password_hash, salt, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(foreignUserId, `foreign-${Date.now()}@test.demo`, "Foreign User", "hash", "salt", new Date().toISOString(), new Date().toISOString());
      db.prepare(`
        INSERT INTO community_memberships (id, user_id, community_id, role, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(`mem-f-${Date.now()}`, foreignUserId, "comm-delhi-central", "contributor", new Date().toISOString(), new Date().toISOString());

      const { rawToken: foreignToken } = createSession(foreignUserId);

      // Seed a private campaign in comm-anand-vihar
      const createdPrivateCamp = campaignRepository.create({
        communityId: "comm-anand-vihar",
        title: "Confidential Anand Vihar Clean Air",
        objective: "Private initiative for Anand Vihar members only",
        targetParticipantGroup: "rwa",
        selectedActionIds: ["act-anti-burning-patrol"],
        startDate: "2026-11-26",
        endDate: "2026-12-26",
        isPublic: false,
        createdBy: "user-rwa-owner",
      });
      const privateCampId = createdPrivateCamp.id;

      // 1. Cross-community GET private campaign -> 403 CROSS_COMMUNITY_DENIED
      const getCampRes = await handleCampaignDetailGet(
        new NextRequest(`http://localhost:3000/api/community/campaigns/${privateCampId}`, {
          headers: { Authorization: `Bearer ${foreignToken}` },
        }),
        { params: { campaignId: privateCampId } }
      );
      expect(getCampRes.status).toBe(403);
      const campErr = await getCampRes.json();
      expect(campErr.code).toBe("CROSS_COMMUNITY_DENIED");

      // 2. Cross-community GET private campaign activities -> 403 CROSS_COMMUNITY_DENIED
      const getActsRes = await handleCampaignActivitiesGet(
        new NextRequest(`http://localhost:3000/api/community/campaigns/${privateCampId}/activities`, {
          headers: { Authorization: `Bearer ${foreignToken}` },
        }),
        { params: { campaignId: privateCampId } }
      );
      expect(getActsRes.status).toBe(403);

      // 3. Cross-community GET private campaign analytics -> 403 CROSS_COMMUNITY_DENIED
      const getAnaRes = await handleAnalyticsGet(
        new NextRequest(`http://localhost:3000/api/community/analytics/${privateCampId}`, {
          headers: { Authorization: `Bearer ${foreignToken}` },
        }),
        { params: { campaignId: privateCampId } }
      );
      expect(getAnaRes.status).toBe(403);

      // 4. Cross-community POST participation to comm-anand-vihar -> 403 FORBIDDEN
      const partRes = await handleParticipationPost(
        new NextRequest("http://localhost:3000/api/community/participation", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${foreignToken}` },
          body: JSON.stringify({
            activityId: "act-night-vigilance-1",
            campaignId: "camp-delhi-anti-burning-2026",
            contributorName: "Foreign Intruder",
            contributionType: "rounds",
            quantity: 1,
          }),
        })
      );
      expect(partRes.status).toBe(403);

      // 5. Cross-community POST membership to comm-anand-vihar -> 403 FORBIDDEN
      const memRes = await handleMembershipsPost(
        new NextRequest("http://localhost:3000/api/community/memberships", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${foreignToken}` },
          body: JSON.stringify({
            communityId: "comm-anand-vihar",
            userId: foreignUserId,
            role: "owner",
          }),
        })
      );
      expect(memRes.status).toBe(403);
    });

    it("verifies Participation ownership: users can only correct or withdraw their own records unless organizer/owner", async () => {
      const { rawToken: contribToken } = createDemoPersonaSession("contributor");
      const { rawToken: ownerToken } = createDemoPersonaSession("owner");

      // 1. Log a participation record as Contributor (user-resident-contributor)
      const postReq = new NextRequest("http://localhost:3000/api/community/participation", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${contribToken}` },
        body: JSON.stringify({
          activityId: "act-night-vigilance-1",
          campaignId: "camp-delhi-anti-burning-2026",
          contributorName: "Amit Patel",
          contributionType: "rounds",
          quantity: 2,
        }),
      });
      const postRes = await handleParticipationPost(postReq);
      expect(postRes.status).toBe(201);
      const postData = await postRes.json();
      const recordId = postData.record.id;

      // 2. Create another distinct contributor in comm-anand-vihar
      const db = getDb();
      const otherUserId = `user-other-contrib-${Date.now()}`;
      db.prepare(`
        INSERT INTO users (id, email, display_name, password_hash, salt, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(otherUserId, `other-${Date.now()}@demo.test`, "Other Contributor", "hash", "salt", new Date().toISOString(), new Date().toISOString());
      db.prepare(`
        INSERT INTO community_memberships (id, user_id, community_id, role, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(`mem-${Date.now()}`, otherUserId, "comm-anand-vihar", "contributor", new Date().toISOString(), new Date().toISOString());

      const { rawToken: otherContribToken } = createSession(otherUserId);

      // 3. Other contributor attempts to PATCH recordId -> 403 FORBIDDEN
      const unauthorizedPatchReq = new NextRequest(`http://localhost:3000/api/community/participation/${recordId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${otherContribToken}` },
        body: JSON.stringify({
          id: recordId,
          quantity: 5,
          unit: "rounds",
          correctionReason: "Unauthorized modification attempt.",
        }),
      });
      const unauthorizedPatchRes = await handleParticipationPatch(unauthorizedPatchReq, { params: { recordId } });
      expect(unauthorizedPatchRes.status).toBe(403);

      // 4. Other contributor attempts to DELETE recordId -> 403 FORBIDDEN
      const unauthorizedDelReq = new NextRequest(`http://localhost:3000/api/community/participation/${recordId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${otherContribToken}` },
      });
      const unauthorizedDelRes = await handleParticipationDelete(unauthorizedDelReq, { params: { recordId } });
      expect(unauthorizedDelRes.status).toBe(403);

      // 5. Original contributor CAN submit correction -> 200
      const authorizedPatchReq = new NextRequest(`http://localhost:3000/api/community/participation/${recordId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${contribToken}` },
        body: JSON.stringify({
          id: recordId,
          quantity: 3,
          unit: "rounds",
          correctionReason: "Typo correction from 2 to 3 rounds.",
        }),
      });
      const authorizedPatchRes = await handleParticipationPatch(authorizedPatchReq, { params: { recordId } });
      expect(authorizedPatchRes.status).toBe(200);

      // 6. Community Owner CAN withdraw the record -> 200
      const ownerDelReq = new NextRequest(`http://localhost:3000/api/community/participation/${recordId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      const ownerDelRes = await handleParticipationDelete(ownerDelReq, { params: { recordId } });
      expect(ownerDelRes.status).toBe(200);
    });

    it("verifies Public Analytics Privacy: public analytics never expose personal participation details", async () => {
      // 1. Seed multiple participation records for public campaign camp-delhi-anti-burning-2026
      const { rawToken: contribToken } = createDemoPersonaSession("contributor");
      await handleParticipationPost(
        new NextRequest("http://localhost:3000/api/community/participation", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${contribToken}` },
          body: JSON.stringify({
            activityId: "act-night-vigilance-1",
            campaignId: "camp-delhi-anti-burning-2026",
            contributorName: "Secret Contributor Name",
            contributionType: "rounds",
            quantity: 4,
            notes: "CONFIDENTIAL_PATROL_NOTES",
          }),
        })
      );

      // 2. Fetch public campaign analytics without authentication
      const unauthReq = new NextRequest("http://localhost:3000/api/community/analytics/camp-delhi-anti-burning-2026");
      const res = await handleAnalyticsGet(unauthReq, { params: { campaignId: "camp-delhi-anti-burning-2026" } });
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.success).toBe(true);
      const analytics = data.analytics;

      // 3. Confirm aggregate numerical metrics are present
      expect(typeof analytics.totalActualContributors).toBe("number");
      expect(typeof analytics.totalContributionsCount).toBe("number");
      expect(Array.isArray(analytics.trendsByDate)).toBe(true);
      expect(Array.isArray(analytics.contributionsByType)).toBe(true);

      // 4. Confirm NO personal participation details are leaked
      expect((analytics as Record<string, unknown>).records).toBeUndefined();
      expect((analytics as Record<string, unknown>).userId).toBeUndefined();
      expect((analytics as Record<string, unknown>).contributorName).toBeUndefined();
      expect((analytics as Record<string, unknown>).notes).toBeUndefined();

      // Ensure trendsByDate contains only date, count, and user count, without identity leaks
      for (const trend of analytics.trendsByDate) {
        expect(trend).toHaveProperty("date");
        expect(trend).toHaveProperty("contributionsCount");
        expect(trend).toHaveProperty("contributorsCount");
        expect((trend as Record<string, unknown>).userId).toBeUndefined();
        expect((trend as Record<string, unknown>).users).toBeUndefined();
      }

      // Stringified JSON check: ensure confidential name or notes never appear in response text
      const rawResponseText = JSON.stringify(data);
      expect(rawResponseText.includes("Secret Contributor Name")).toBe(false);
      expect(rawResponseText.includes("CONFIDENTIAL_PATROL_NOTES")).toBe(false);
    });
  });
});
