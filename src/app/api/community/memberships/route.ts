import { NextRequest, NextResponse } from "next/server";
import { getDb, runInTransaction } from "@/lib/db/connection";
import { ensureDatabaseMigrated } from "@/lib/db/migrations";
import { getSessionFromRequest, verifyCommunityAccess } from "@/lib/auth/session-manager";
import { AssignMembershipRoleSchema } from "@/lib/validation/community-persistence-schema";
import { campaignRateLimiter, extractClientIp } from "@/lib/security/rate-limiter";
import { validateCsrfOrigin } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const MAX_PAYLOAD_BYTES = 32 * 1024;

export async function GET(request: NextRequest) {
  try {
    const clientIp = extractClientIp(request.headers);
    const rate = campaignRateLimiter.check(clientIp);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded.", code: "RATE_LIMITED" }, { status: 429 });
    }

    const csrfCheck = validateCsrfOrigin(request);
    if (!csrfCheck.valid) {
      return NextResponse.json(
        { error: csrfCheck.reason || "CSRF origin validation failed.", code: "CSRF_ORIGIN_MISMATCH" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json({ error: "Authentication required.", code: "UNAUTHENTICATED" }, { status: 401 });
    }

    ensureDatabaseMigrated();
    const db = getDb();
    const communityId = sessionContext.activeCommunity.id;

    const rows = db.prepare(`
      SELECT m.id, m.user_id, m.community_id, m.role, m.created_at, m.updated_at,
             u.email, u.display_name
      FROM community_memberships m
      JOIN users u ON m.user_id = u.id
      WHERE m.community_id = ?
      ORDER BY m.created_at ASC
    `).all(communityId) as Array<{
      id: string;
      user_id: string;
      community_id: string;
      role: string;
      created_at: string;
      updated_at: string;
      email: string;
      display_name: string;
    }>;

    return NextResponse.json(
      {
        success: true,
        communityId,
        members: rows.map((r) => ({
          id: r.id,
          userId: r.user_id,
          email: r.email,
          displayName: r.display_name,
          role: r.role,
          createdAt: r.created_at,
        })),
      },
      { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    console.error("[Memberships GET] Error:", error);
    return NextResponse.json({ error: "Failed to list members.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const clientIp = extractClientIp(request.headers);
    const rate = campaignRateLimiter.check(clientIp);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded.", code: "RATE_LIMITED" }, { status: 429 });
    }

    const csrfCheck = validateCsrfOrigin(request);
    if (!csrfCheck.valid) {
      return NextResponse.json(
        { error: csrfCheck.reason || "CSRF origin validation failed.", code: "CSRF_ORIGIN_MISMATCH" },
        { status: 403, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    const sessionContext = getSessionFromRequest(request);
    if (!sessionContext) {
      return NextResponse.json({ error: "Authentication required.", code: "UNAUTHENTICATED" }, { status: 401 });
    }

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_PAYLOAD_BYTES) {
      return NextResponse.json({ error: "Payload exceeds 32 KB limit.", code: "PAYLOAD_TOO_LARGE" }, { status: 413 });
    }

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Malformed JSON.", code: "INVALID_JSON" }, { status: 400 });
    }

    const validation = AssignMembershipRoleSchema.safeParse(parsedBody);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed.", code: "VALIDATION_ERROR", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { communityId, userId, role } = validation.data;

    // RBAC: Only OWNER of communityId can assign/modify roles
    try {
      verifyCommunityAccess(sessionContext.user.id, communityId, "owner");
    } catch (authErr: unknown) {
      const msg = authErr instanceof Error ? authErr.message : "Access denied.";
      return NextResponse.json({ error: msg, code: "FORBIDDEN" }, { status: 403 });
    }

    ensureDatabaseMigrated();
    const db = getDb();
    const nowIso = new Date().toISOString();

    return runInTransaction(() => {
      // Check if user exists
      const userExists = db.prepare("SELECT id FROM users WHERE id = ?").get(userId);
      if (!userExists) {
        return NextResponse.json({ error: `User '${userId}' not found.`, code: "USER_NOT_FOUND" }, { status: 404 });
      }

      // Upsert membership
      const existing = db.prepare("SELECT id FROM community_memberships WHERE user_id = ? AND community_id = ?")
        .get(userId, communityId) as { id: string } | undefined;

      let memberId = existing?.id;
      if (existing) {
        db.prepare("UPDATE community_memberships SET role = ?, updated_at = ? WHERE id = ?")
          .run(role, nowIso, existing.id);
      } else {
        memberId = `mem-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        db.prepare(`
          INSERT INTO community_memberships (id, user_id, community_id, role, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(memberId, userId, communityId, role, nowIso, nowIso);
      }

      // Audit log
      db.prepare(`
        INSERT INTO audit_logs (id, community_id, campaign_id, user_id, action, entity_type, entity_id, details, created_at)
        VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)
      `).run(
        `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        communityId,
        sessionContext.user.id,
        "ROLE_ASSIGNED",
        "membership",
        memberId!,
        JSON.stringify({ targetUserId: userId, assignedRole: role }),
        nowIso
      );

      return NextResponse.json(
        {
          success: true,
          message: `Role '${role}' assigned to user successfully.`,
          membership: {
            id: memberId,
            userId,
            communityId,
            role,
          },
        },
        { status: 200, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    });
  } catch (error) {
    console.error("[Memberships POST] Error:", error);
    return NextResponse.json({ error: "Failed to assign membership role.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
