import { getDb, runInTransaction } from "../db/connection";
import { ensureDatabaseMigrated } from "../db/migrations";
import { ActivityStatus, CampaignActivity } from "@/types/community-persistence";

/**
 * Validates activity lifecycle state transition.
 */
export function isValidActivityTransition(from: ActivityStatus, to: ActivityStatus): boolean {
  if (from === to) return true;
  const allowed: Record<ActivityStatus, ActivityStatus[]> = {
    planned: ["ongoing", "cancelled"],
    ongoing: ["completed", "cancelled"],
    completed: [], // Terminal
    cancelled: [], // Terminal
  };
  return allowed[from]?.includes(to) ?? false;
}

export class ActivityRepository {
  public getByCampaignId(campaignId: string): CampaignActivity[] {
    ensureDatabaseMigrated();
    const db = getDb();
    const rows = db.prepare(`
      SELECT * FROM activities WHERE campaign_id = ? ORDER BY start_date ASC, created_at ASC
    `).all(campaignId) as Record<string, unknown>[];
    return rows.map((r) => this.mapRowToActivity(r));
  }

  public getById(id: string): CampaignActivity | null {
    ensureDatabaseMigrated();
    const db = getDb();
    const row = db.prepare("SELECT * FROM activities WHERE id = ?").get(id) as Record<string, unknown> | undefined;
    return row ? this.mapRowToActivity(row) : null;
  }

  public create(params: {
    campaignId: string;
    communityActionId: string;
    title: string;
    description: string;
    assignedRole: string;
    startDate: string;
    endDate: string;
    targetParticipationCount?: number | null;
    locationDescription?: string | null;
    resourceRequirements?: string[];
    createdBy: string;
    communityId: string;
  }): CampaignActivity {
    ensureDatabaseMigrated();
    const db = getDb();
    const id = `act-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const nowIso = new Date().toISOString();

    return runInTransaction(() => {
      db.prepare(`
        INSERT INTO activities (
          id, campaign_id, community_action_id, title, description, assigned_role,
          start_date, end_date, status, target_participation_count, location_description,
          resource_requirements, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        params.campaignId,
        params.communityActionId,
        params.title.trim(),
        params.description.trim(),
        params.assignedRole.trim(),
        params.startDate,
        params.endDate,
        "planned",
        params.targetParticipationCount ?? null,
        params.locationDescription?.trim() || null,
        JSON.stringify(params.resourceRequirements || []),
        params.createdBy,
        nowIso,
        nowIso
      );

      // Audit log
      db.prepare(`
        INSERT INTO audit_logs (id, community_id, campaign_id, user_id, action, entity_type, entity_id, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        params.communityId,
        params.campaignId,
        params.createdBy,
        "ACTIVITY_CREATED",
        "activity",
        id,
        JSON.stringify({ title: params.title, actionId: params.communityActionId }),
        nowIso
      );

      return this.getById(id)!;
    });
  }

  public update(
    id: string,
    params: {
      status?: ActivityStatus;
      title?: string;
      description?: string;
      assignedRole?: string;
      locationDescription?: string | null;
      targetParticipationCount?: number | null;
    },
    actingUserId: string,
    communityId: string
  ): CampaignActivity {
    ensureDatabaseMigrated();
    const db = getDb();
    const existing = this.getById(id);
    if (!existing) {
      throw new Error(`NOT_FOUND: Activity with ID '${id}' does not exist.`);
    }

    if (params.status && !isValidActivityTransition(existing.status, params.status)) {
      throw new Error(
        `INVALID_STATUS_TRANSITION: Cannot transition activity from '${existing.status}' to '${params.status}'. Completed or cancelled activities are terminal.`
      );
    }

    const nowIso = new Date().toISOString();
    return runInTransaction(() => {
      db.prepare(`
        UPDATE activities
        SET status = COALESCE(?, status),
            title = COALESCE(?, title),
            description = COALESCE(?, description),
            assigned_role = COALESCE(?, assigned_role),
            location_description = COALESCE(?, location_description),
            target_participation_count = COALESCE(?, target_participation_count),
            updated_at = ?
        WHERE id = ?
      `).run(
        params.status ?? null,
        params.title?.trim() ?? null,
        params.description?.trim() ?? null,
        params.assignedRole?.trim() ?? null,
        params.locationDescription !== undefined ? (params.locationDescription?.trim() || null) : null,
        params.targetParticipationCount !== undefined ? params.targetParticipationCount : null,
        nowIso,
        id
      );

      db.prepare(`
        INSERT INTO audit_logs (id, community_id, campaign_id, user_id, action, entity_type, entity_id, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        communityId,
        existing.campaignId,
        actingUserId,
        "ACTIVITY_UPDATED",
        "activity",
        id,
        JSON.stringify(params),
        nowIso
      );

      return this.getById(id)!;
    });
  }

  public delete(id: string, actingUserId: string, communityId: string): boolean {
    ensureDatabaseMigrated();
    const db = getDb();
    const existing = this.getById(id);
    if (!existing) return false;

    // Check if any participation records exist
    const countRow = db.prepare("SELECT COUNT(*) as count FROM participations WHERE activity_id = ?").get(id) as { count: number };
    if (countRow.count > 0) {
      throw new Error(
        `ACTIVITY_DELETE_FORBIDDEN: Activity has ${countRow.count} recorded participation entries and cannot be deleted. Transition to cancelled status instead.`
      );
    }

    return runInTransaction(() => {
      db.prepare(`
        INSERT INTO audit_logs (id, community_id, campaign_id, user_id, action, entity_type, entity_id, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        communityId,
        existing.campaignId,
        actingUserId,
        "ACTIVITY_DELETED",
        "activity",
        id,
        JSON.stringify({ title: existing.title }),
        new Date().toISOString()
      );

      const result = db.prepare("DELETE FROM activities WHERE id = ?").run(id);
      return result.changes > 0;
    });
  }

  private mapRowToActivity(row: Record<string, unknown>): CampaignActivity {
    const resourceRequirements = JSON.parse(String(row.resource_requirements || "[]")) as string[];
    return {
      id: String(row.id),
      campaignId: String(row.campaign_id),
      communityActionId: String(row.community_action_id),
      title: String(row.title),
      description: String(row.description),
      assignedRole: String(row.assigned_role),
      startDate: String(row.start_date),
      endDate: String(row.end_date),
      status: row.status as ActivityStatus,
      targetParticipationCount: row.target_participation_count != null ? Number(row.target_participation_count) : null,
      locationDescription: row.location_description ? String(row.location_description) : null,
      resourceRequirements,
      createdBy: String(row.created_by),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }
}

export const activityRepository = new ActivityRepository();
