import { NextRequest } from "next/server";
import { getDb, runInTransaction } from "../db/connection";
import { ensureDatabaseMigrated } from "../db/migrations";
import { generateSessionToken, hashToken } from "./password";
import { DEMO_PERSONAS } from "./demo-personas";
import {
  AuthSession,
  AuthUserContext,
  Community,
  CommunityMembership,
  CommunityRole,
  CommunityUser,
} from "@/types/community-persistence";

const SESSION_COOKIE_NAME = "breathewise_session";
const ACTIVE_COMMUNITY_HEADER = "x-community-id";

const ROLE_WEIGHTS: Record<CommunityRole, number> = {
  owner: 4,
  organizer: 3,
  contributor: 2,
  viewer: 1,
};

/**
 * Checks whether userRole meets or exceeds the required minimum role.
 */
export function hasMinimumRole(userRole: CommunityRole, minRole: CommunityRole): boolean {
  return ROLE_WEIGHTS[userRole] >= ROLE_WEIGHTS[minRole];
}

/**
 * Creates an authenticated session for a user.
 */
export function createSession(userId: string, hoursValid = 24): { session: AuthSession; rawToken: string } {
  ensureDatabaseMigrated();
  const db = getDb();
  const rawToken = generateSessionToken();
  const tokenHash = hashToken(rawToken);

  const sessionId = `sess-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const expiresAt = new Date(Date.now() + hoursValid * 3600 * 1000).toISOString();
  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(sessionId, userId, tokenHash, expiresAt, createdAt);

  const session: AuthSession = {
    id: sessionId,
    userId,
    token: rawToken,
    expiresAt,
    createdAt,
  };

  return { session, rawToken };
}

/**
 * Validates a raw session token and resolves user context and community memberships.
 */
export function validateSession(rawToken: string, requestedCommunityId?: string): AuthUserContext | null {
  ensureDatabaseMigrated();
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  const now = new Date().toISOString();

  // Find valid unexpired session
  const sessionRow = db.prepare(`
    SELECT * FROM sessions WHERE token_hash = ? AND expires_at > ?
  `).get(tokenHash, now) as { id: string; user_id: string; expires_at: string } | undefined;

  if (!sessionRow) {
    return null;
  }

  // Load user
  const userRow = db.prepare(`
    SELECT id, email, display_name, created_at, updated_at FROM users WHERE id = ?
  `).get(sessionRow.user_id) as { id: string; email: string; display_name: string; created_at: string; updated_at: string } | undefined;

  if (!userRow) {
    return null;
  }

  const user: CommunityUser = {
    id: userRow.id,
    email: userRow.email,
    displayName: userRow.display_name,
    createdAt: userRow.created_at,
    updatedAt: userRow.updated_at,
  };

  // Load all memberships for this user
  const membershipRows = db.prepare(`
    SELECT m.id, m.user_id, m.community_id, m.role, m.created_at, m.updated_at,
           c.name as community_name, c.slug as community_slug, c.description as community_desc,
           c.location_id as community_loc, c.created_by as community_creator,
           c.created_at as community_created_at, c.updated_at as community_updated_at
    FROM community_memberships m
    JOIN communities c ON m.community_id = c.id
    WHERE m.user_id = ?
  `).all(user.id) as Array<{
    id: string;
    user_id: string;
    community_id: string;
    role: CommunityRole;
    created_at: string;
    updated_at: string;
    community_name: string;
    community_slug: string;
    community_desc: string;
    community_loc: string;
    community_creator: string;
    community_created_at: string;
    community_updated_at: string;
  }>;

  if (membershipRows.length === 0) {
    return null;
  }

  const memberships: CommunityMembership[] = membershipRows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    communityId: r.community_id,
    role: r.role,
    userEmail: user.email,
    displayName: user.displayName,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  // Resolve active community: prefer requestedCommunityId if user is member, else first membership
  let activeRow = membershipRows.find((r) => r.community_id === requestedCommunityId);
  if (!activeRow) {
    activeRow = membershipRows[0];
  }

  const activeCommunity: Community = {
    id: activeRow.community_id,
    name: activeRow.community_name,
    slug: activeRow.community_slug,
    description: activeRow.community_desc,
    locationId: activeRow.community_loc,
    createdBy: activeRow.community_creator,
    createdAt: activeRow.community_created_at,
    updatedAt: activeRow.community_updated_at,
  };

  return {
    user,
    activeCommunity,
    role: activeRow.role,
    memberships,
  };
}

/**
 * Destroys a session (logout).
 */
export function destroySession(rawToken: string): void {
  ensureDatabaseMigrated();
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
}

/**
 * Revokes all active sessions for a specified user (used for security incidents or credential resets).
 */
export function revokeAllUserSessions(userId: string): void {
  ensureDatabaseMigrated();
  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
}

/**
 * Verifies that a user has membership in the target community and meets the minimum role.
 * Throws an authorization error if unauthorized, protecting against cross-community access.
 */
export function verifyCommunityAccess(
  userId: string,
  communityId: string,
  minRole?: CommunityRole
): CommunityMembership {
  ensureDatabaseMigrated();
  const db = getDb();
  const row = db.prepare(`
    SELECT * FROM community_memberships WHERE user_id = ? AND community_id = ?
  `).get(userId, communityId) as { id: string; user_id: string; community_id: string; role: CommunityRole; created_at: string; updated_at: string } | undefined;

  if (!row) {
    throw new Error("UNAUTHORIZED_CROSS_COMMUNITY_ACCESS: User is not a member of the target community.");
  }

  if (minRole && !hasMinimumRole(row.role, minRole)) {
    throw new Error(`INSUFFICIENT_ROLE_PERMISSIONS: Operation requires '${minRole}' role (current role: '${row.role}').`);
  }

  return {
    id: row.id,
    userId: row.user_id,
    communityId: row.community_id,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Extracts and validates session from a Next.js incoming HTTP request.
 * Inspects:
 * 1. HTTP cookie: `breathewise_session`
 * 2. Authorization header: `Bearer <token>`
 * 3. Requested active community header: `x-community-id`
 */
export function getSessionFromRequest(request: NextRequest): AuthUserContext | null {
  let token: string | undefined;

  // 1. Try cookie
  const cookie = request.cookies.get(SESSION_COOKIE_NAME);
  if (cookie?.value) {
    token = cookie.value;
  }

  // 2. Try Authorization header
  if (!token) {
    const authHeader = request.headers.get("authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7).trim();
    }
  }

  if (!token) {
    return null;
  }

  const requestedCommunityId = request.headers.get(ACTIVE_COMMUNITY_HEADER) || undefined;
  return validateSession(token, requestedCommunityId);
}

/**
 * Creates a verified session for a requested demo persona.
 */
export function createDemoPersonaSession(role: CommunityRole): { session: AuthSession; rawToken: string } {
  const persona = DEMO_PERSONAS[role];
  if (!persona) {
    throw new Error(`Unknown demo persona role: ${role}`);
  }
  return createSession(persona.userId);
}

export { SESSION_COOKIE_NAME, ACTIVE_COMMUNITY_HEADER };
