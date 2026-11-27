import { getDb, runInTransaction } from "../db/connection";
import { ensureDatabaseMigrated } from "../db/migrations";
import {
  CommunityIntervention,
  InterventionCategory,
  InterventionStatus,
  InterventionOverviewStats,
} from "@/types/community-intervention";

export class InterventionRepository {
  public getAllByCommunity(
    communityId: string,
    filters?: { status?: string; category?: string }
  ): CommunityIntervention[] {
    ensureDatabaseMigrated();
    const db = getDb();

    let query = "SELECT * FROM community_interventions WHERE community_id = ?";
    const params: unknown[] = [communityId];

    if (filters?.status) {
      query += " AND status = ?";
      params.push(filters.status);
    }
    if (filters?.category) {
      query += " AND category = ?";
      params.push(filters.category);
    }

    query += " ORDER BY created_at DESC";
    const rows = db.prepare(query).all(...params) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapRow(r));
  }

  public getById(id: string): CommunityIntervention | null {
    ensureDatabaseMigrated();
    const db = getDb();
    const row = db.prepare("SELECT * FROM community_interventions WHERE id = ?").get(id) as Record<string, unknown> | undefined;
    return row ? this.mapRow(row) : null;
  }

  public getByCampaignId(campaignId: string): CommunityIntervention[] {
    ensureDatabaseMigrated();
    const db = getDb();
    const rows = db.prepare("SELECT * FROM community_interventions WHERE campaign_id = ? ORDER BY created_at DESC")
      .all(campaignId) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapRow(r));
  }

  public create(params: {
    id?: string;
    campaignId: string;
    communityId: string;
    title: string;
    description: string;
    category: InterventionCategory;
    environmentalObjective: string;
    geographicScope: string;
    plannedStartDate: string;
    plannedEndDate: string;
    actualStartDate?: string | null;
    actualEndDate?: string | null;
    status?: InterventionStatus;
    expectedOutcomeIndicators?: string[];
    isDemo?: boolean;
    createdBy: string;
  }): CommunityIntervention {
    ensureDatabaseMigrated();
    const db = getDb();
    const id = params.id || `intv-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const nowIso = new Date().toISOString();

    return runInTransaction(() => {
      db.prepare(`
        INSERT INTO community_interventions (
          id, campaign_id, community_id, title, description, category,
          environmental_objective, geographic_scope, planned_start_date, planned_end_date,
          actual_start_date, actual_end_date, status, expected_outcome_indicators,
          is_demo, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        params.campaignId,
        params.communityId,
        params.title.trim(),
        params.description.trim(),
        params.category,
        params.environmentalObjective.trim(),
        params.geographicScope.trim(),
        params.plannedStartDate,
        params.plannedEndDate,
        params.actualStartDate || null,
        params.actualEndDate || null,
        params.status || "planned",
        JSON.stringify(params.expectedOutcomeIndicators || []),
        params.isDemo ? 1 : 0,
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
        "INTERVENTION_CREATED",
        "intervention",
        id,
        JSON.stringify({ title: params.title, category: params.category }),
        nowIso
      );

      return this.getById(id)!;
    });
  }

  public update(
    id: string,
    updates: {
      status?: InterventionStatus;
      title?: string;
      description?: string;
      environmentalObjective?: string;
      geographicScope?: string;
      actualStartDate?: string | null;
      actualEndDate?: string | null;
      expectedOutcomeIndicators?: string[];
    },
    actingUserId: string = "system"
  ): CommunityIntervention {
    ensureDatabaseMigrated();
    const db = getDb();
    const existing = this.getById(id);
    if (!existing) {
      throw new Error(`NOT_FOUND: Intervention with ID '${id}' not found.`);
    }

    const nowIso = new Date().toISOString();

    return runInTransaction(() => {
      const setClauses: string[] = ["updated_at = ?"];
      const params: unknown[] = [nowIso];

      if (updates.status !== undefined) {
        setClauses.push("status = ?");
        params.push(updates.status);
      }
      if (updates.title !== undefined) {
        setClauses.push("title = ?");
        params.push(updates.title.trim());
      }
      if (updates.description !== undefined) {
        setClauses.push("description = ?");
        params.push(updates.description.trim());
      }
      if (updates.environmentalObjective !== undefined) {
        setClauses.push("environmental_objective = ?");
        params.push(updates.environmentalObjective.trim());
      }
      if (updates.geographicScope !== undefined) {
        setClauses.push("geographic_scope = ?");
        params.push(updates.geographicScope.trim());
      }
      if (updates.actualStartDate !== undefined) {
        setClauses.push("actual_start_date = ?");
        params.push(updates.actualStartDate);
      }
      if (updates.actualEndDate !== undefined) {
        setClauses.push("actual_end_date = ?");
        params.push(updates.actualEndDate);
      }
      if (updates.expectedOutcomeIndicators !== undefined) {
        setClauses.push("expected_outcome_indicators = ?");
        params.push(JSON.stringify(updates.expectedOutcomeIndicators));
      }

      params.push(id);
      db.prepare(`UPDATE community_interventions SET ${setClauses.join(", ")} WHERE id = ?`).run(...params);

      // Audit log
      db.prepare(`
        INSERT INTO audit_logs (id, community_id, campaign_id, user_id, action, entity_type, entity_id, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        existing.communityId,
        existing.campaignId,
        actingUserId,
        "INTERVENTION_UPDATED",
        "intervention",
        id,
        JSON.stringify(updates),
        nowIso
      );

      return this.getById(id)!;
    });
  }

  public delete(id: string, actingUserId: string = "system"): boolean {
    ensureDatabaseMigrated();
    const db = getDb();
    const existing = this.getById(id);
    if (!existing) return false;

    // Guardrail: Cannot delete an intervention with recorded observations
    const obsCountRow = db.prepare("SELECT COUNT(*) as count FROM environmental_observations WHERE intervention_id = ?")
      .get(id) as { count: number };
    if (obsCountRow.count > 0) {
      const err = new Error(`INTERVENTION_DELETE_FORBIDDEN: Intervention has ${obsCountRow.count} recorded observations and cannot be deleted to preserve audit integrity. Cancel the intervention instead.`);
      (err as Error & { code?: string }).code = "INTERVENTION_DELETE_FORBIDDEN";
      throw err;
    }

    return runInTransaction(() => {
      db.prepare(`
        INSERT INTO audit_logs (id, community_id, campaign_id, user_id, action, entity_type, entity_id, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        existing.communityId,
        existing.campaignId,
        actingUserId,
        "INTERVENTION_DELETED",
        "intervention",
        id,
        JSON.stringify({ title: existing.title }),
        new Date().toISOString()
      );

      const result = db.prepare("DELETE FROM community_interventions WHERE id = ?").run(id);
      return result.changes > 0;
    });
  }

  public getStats(communityId?: string): InterventionOverviewStats {
    ensureDatabaseMigrated();
    const db = getDb();

    let query = "SELECT status, COUNT(*) as count FROM community_interventions";
    const params: unknown[] = [];
    if (communityId) {
      query += " WHERE community_id = ?";
      params.push(communityId);
    }
    query += " GROUP BY status";

    const rows = db.prepare(query).all(...params) as Array<{ status: string; count: number }>;
    const counts = new Map<string, number>();
    rows.forEach((r) => counts.set(r.status, r.count));

    const total = rows.reduce((acc, r) => acc + r.count, 0);

    // Count interventions awaiting evaluation
    let awaitingQuery = `
      SELECT COUNT(DISTINCT i.id) as count
      FROM community_interventions i
      JOIN environmental_observations o ON i.id = o.intervention_id
      LEFT JOIN intervention_outcome_assessments a ON i.id = a.intervention_id
      WHERE a.id IS NULL
    `;
    const awaitingParams: unknown[] = [];
    if (communityId) {
      awaitingQuery += " AND i.community_id = ?";
      awaitingParams.push(communityId);
    }
    const awaitingRow = db.prepare(awaitingQuery).get(...awaitingParams) as { count: number };

    return {
      totalInterventions: total,
      plannedInterventions: counts.get("planned") || 0,
      activeInterventions: counts.get("active") || 0,
      completedInterventions: counts.get("completed") || 0,
      awaitingEvaluation: awaitingRow?.count || 0,
    };
  }

  public getOverviewStats(communityId?: string): InterventionOverviewStats {
    return this.getStats(communityId);
  }

  private mapRow(row: Record<string, unknown>): CommunityIntervention {
    const indicators = JSON.parse(String(row.expected_outcome_indicators || "[]")) as string[];
    return {
      id: String(row.id),
      campaignId: String(row.campaign_id),
      communityId: String(row.community_id),
      title: String(row.title),
      description: String(row.description),
      category: row.category as InterventionCategory,
      environmentalObjective: String(row.environmental_objective),
      geographicScope: String(row.geographic_scope),
      plannedStartDate: String(row.planned_start_date),
      plannedEndDate: String(row.planned_end_date),
      actualStartDate: row.actual_start_date ? String(row.actual_start_date) : null,
      actualEndDate: row.actual_end_date ? String(row.actual_end_date) : null,
      status: row.status as InterventionStatus,
      expectedOutcomeIndicators: indicators,
      isDemo: row.is_demo !== undefined ? Boolean(row.is_demo) : false,
      createdBy: String(row.created_by),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }
}

export const interventionRepository = new InterventionRepository();
