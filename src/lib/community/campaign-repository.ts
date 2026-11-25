import { getDb, getStorageMode, runInTransaction } from "../db/connection";
import { ensureDatabaseMigrated } from "../db/migrations";
import { calculateCampaignImpact } from "./campaign-manager";
import {
  CampaignImpactEstimate,
  CampaignStatus,
  IntendedParticipantGroup,
} from "@/types/community-action";
import { PersistentCampaign } from "@/types/community-persistence";

export const PERSISTENCE_DISCLOSURE =
  "Database Persistence: Campaigns are stored in a relational database with foreign-key constraints, versioned migrations, and audit logging. (In-Memory Temporary Store fallback available). Environmental impact figures reflect modeled and self-reported estimations and do not constitute certified carbon credits or independently verified reductions.";

/**
 * Validates campaign lifecycle state transition according to community rules.
 */
export function isValidCampaignTransition(from: CampaignStatus, to: CampaignStatus): boolean {
  if (from === to) return true;
  const allowed: Record<CampaignStatus, CampaignStatus[]> = {
    planned: ["ongoing", "cancelled"],
    ongoing: ["completed", "cancelled"],
    completed: [], // Terminal state
    cancelled: [], // Terminal state
  };
  return allowed[from]?.includes(to) ?? false;
}

export class CampaignRepository {
  public getAllByCommunity(
    communityId: string,
    filter?: { status?: string; targetGroup?: string }
  ): PersistentCampaign[] {
    ensureDatabaseMigrated();
    const db = getDb();
    let query = `SELECT * FROM campaigns WHERE community_id = ?`;
    const params: unknown[] = [communityId];

    if (filter?.status) {
      query += ` AND status = ?`;
      params.push(filter.status);
    }
    if (filter?.targetGroup) {
      query += ` AND target_participant_group = ?`;
      params.push(filter.targetGroup);
    }

    query += ` ORDER BY created_at DESC`;
    const rows = db.prepare(query).all(...params) as Record<string, unknown>[];
    return rows.map((r) => this.mapRowToCampaign(r));
  }

  public getById(id: string): PersistentCampaign | null {
    ensureDatabaseMigrated();
    const db = getDb();
    const row = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(id) as Record<string, unknown> | undefined;
    return row ? this.mapRowToCampaign(row) : null;
  }

  public create(params: {
    communityId: string;
    createdBy: string;
    title: string;
    objective: string;
    targetParticipantGroup: IntendedParticipantGroup;
    selectedActionIds: string[];
    startDate: string;
    endDate: string;
    requiredResources?: string[];
    locationId?: string;
    isPublic?: boolean;
    notes?: string;
  }): PersistentCampaign {
    ensureDatabaseMigrated();
    const db = getDb();
    const id = `camp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const nowIso = new Date().toISOString();
    const impact = calculateCampaignImpact(params.selectedActionIds);
    const isPublic = params.isPublic !== undefined ? (params.isPublic ? 1 : 0) : 1;

    return runInTransaction(() => {
      db.prepare(`
        INSERT INTO campaigns (
          id, community_id, created_by, title, objective, target_participant_group,
          selected_action_ids, start_date, end_date, required_resources, status, location_id, is_public, notes,
          potential_operational_co2_kg, potential_lifecycle_co2e_kg, potential_total_co2e_kg,
          accounting_boundary, calculation_assumptions, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        params.communityId,
        params.createdBy,
        params.title.trim(),
        params.objective.trim(),
        params.targetParticipantGroup,
        JSON.stringify(Array.from(new Set(params.selectedActionIds))),
        params.startDate,
        params.endDate,
        JSON.stringify(params.requiredResources || []),
        "planned",
        params.locationId || null,
        isPublic,
        params.notes?.trim() || null,
        impact.potentialOperationalCO2Kg,
        impact.potentialLifecycleCO2eKg,
        impact.potentialAvoidedKgCO2e,
        impact.accountingBoundary,
        JSON.stringify(impact.calculationAssumptions),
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
        id,
        params.createdBy,
        "CAMPAIGN_CREATED",
        "campaign",
        id,
        JSON.stringify({ title: params.title, targetGroup: params.targetParticipantGroup }),
        nowIso
      );

      return this.getById(id)!;
    });
  }

  public updateStatus(
    id: string,
    status: CampaignStatus,
    notes?: string,
    actingUserId?: string
  ): PersistentCampaign {
    ensureDatabaseMigrated();
    const db = getDb();
    const existing = this.getById(id);
    if (!existing) {
      throw new Error(`NOT_FOUND: Campaign with ID '${id}' does not exist.`);
    }

    if (!isValidCampaignTransition(existing.status, status)) {
      throw new Error(
        `INVALID_STATUS_TRANSITION: Cannot transition campaign from '${existing.status}' to '${status}'. Terminal states (completed, cancelled) cannot be reopened.`
      );
    }

    const nowIso = new Date().toISOString();
    return runInTransaction(() => {
      db.prepare(`
        UPDATE campaigns
        SET status = ?, notes = COALESCE(?, notes), updated_at = ?
        WHERE id = ?
      `).run(status, notes ? notes.trim() : null, nowIso, id);

      if (actingUserId) {
        db.prepare(`
          INSERT INTO audit_logs (id, community_id, campaign_id, user_id, action, entity_type, entity_id, details, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          existing.communityId,
          id,
          actingUserId,
          "CAMPAIGN_STATUS_UPDATED",
          "campaign",
          id,
          JSON.stringify({ from: existing.status, to: status, notes }),
          nowIso
        );
      }

      return this.getById(id)!;
    });
  }

  public delete(id: string, actingUserId: string): boolean {
    ensureDatabaseMigrated();
    const db = getDb();
    const existing = this.getById(id);
    if (!existing) return false;

    // Safety rule 1: Cannot delete ongoing or completed campaigns with active history
    if (existing.status === "ongoing" || existing.status === "completed") {
      throw new Error(
        `DELETION_FORBIDDEN: Ongoing or completed campaigns cannot be deleted to maintain historical audit integrity. Cancel the campaign instead.`
      );
    }

    // Safety rule 2: Cannot delete a campaign that has recorded voluntary participations
    const partCountRow = db.prepare("SELECT COUNT(*) as count FROM participations WHERE campaign_id = ?").get(id) as { count: number };
    if (partCountRow.count > 0) {
      throw new Error(
        `CAMPAIGN_DELETE_FORBIDDEN: Campaign has ${partCountRow.count} recorded participation entries and cannot be deleted to preserve audit integrity. Transition status to cancelled instead.`
      );
    }

    return runInTransaction(() => {
      db.prepare(`
        INSERT INTO audit_logs (id, community_id, campaign_id, user_id, action, entity_type, entity_id, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        existing.communityId,
        id,
        actingUserId,
        "CAMPAIGN_DELETED",
        "campaign",
        id,
        JSON.stringify({ title: existing.title }),
        new Date().toISOString()
      );

      const result = db.prepare("DELETE FROM campaigns WHERE id = ?").run(id);
      return result.changes > 0;
    });
  }

  private mapRowToCampaign(row: Record<string, unknown>): PersistentCampaign {
    const selectedActionIds = JSON.parse(String(row.selected_action_ids || "[]")) as string[];
    const requiredResources = JSON.parse(String(row.required_resources || "[]")) as string[];
    const calculationAssumptions = JSON.parse(String(row.calculation_assumptions || "[]")) as string[];

    const estimatedImpact: CampaignImpactEstimate = {
      potentialAvoidedKgCO2e: row.potential_total_co2e_kg != null ? Number(row.potential_total_co2e_kg) : null,
      potentialOperationalCO2Kg: row.potential_operational_co2_kg != null ? Number(row.potential_operational_co2_kg) : null,
      potentialLifecycleCO2eKg: row.potential_lifecycle_co2e_kg != null ? Number(row.potential_lifecycle_co2e_kg) : null,
      accountingBoundary: row.accounting_boundary ? String(row.accounting_boundary) : null,
      calculationAssumptions,
      isIndependentlyVerified: false,
    };

    return {
      id: String(row.id),
      communityId: String(row.community_id),
      createdBy: String(row.created_by),
      title: String(row.title),
      objective: String(row.objective),
      targetParticipantGroup: row.target_participant_group as IntendedParticipantGroup,
      selectedActionIds,
      startDate: String(row.start_date),
      endDate: String(row.end_date),
      requiredResources,
      status: row.status as CampaignStatus,
      locationId: row.location_id ? String(row.location_id) : undefined,
      isPublic: row.is_public !== undefined ? Number(row.is_public) === 1 : true,
      notes: row.notes ? String(row.notes) : undefined,
      estimatedImpact,
      storageMode: getStorageMode(),
      persistenceDisclosure: PERSISTENCE_DISCLOSURE,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }
}

export const campaignRepository = new CampaignRepository();
