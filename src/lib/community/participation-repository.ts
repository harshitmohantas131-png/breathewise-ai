import { getDb, runInTransaction } from "../db/connection";
import { ensureDatabaseMigrated } from "../db/migrations";
import {
  ParticipationRecord,
  ParticipationVerificationStatus,
} from "@/types/community-persistence";

export class ParticipationRepository {
  public getByActivityId(activityId: string): ParticipationRecord[] {
    ensureDatabaseMigrated();
    const db = getDb();
    const rows = db.prepare(`
      SELECT * FROM participations WHERE activity_id = ? ORDER BY created_at DESC
    `).all(activityId) as Record<string, unknown>[];
    return rows.map((r) => this.mapRow(r));
  }

  public getByCampaignId(campaignId: string): ParticipationRecord[] {
    ensureDatabaseMigrated();
    const db = getDb();
    const rows = db.prepare(`
      SELECT * FROM participations WHERE campaign_id = ? ORDER BY created_at DESC
    `).all(campaignId) as Record<string, unknown>[];
    return rows.map((r) => this.mapRow(r));
  }

  public getByUserId(userId: string): ParticipationRecord[] {
    ensureDatabaseMigrated();
    const db = getDb();
    const rows = db.prepare(`
      SELECT * FROM participations WHERE user_id = ? ORDER BY created_at DESC
    `).all(userId) as Record<string, unknown>[];
    return rows.map((r) => this.mapRow(r));
  }

  public getById(id: string): ParticipationRecord | null {
    ensureDatabaseMigrated();
    const db = getDb();
    const row = db.prepare("SELECT * FROM participations WHERE id = ?").get(id) as Record<string, unknown> | undefined;
    return row ? this.mapRow(row) : null;
  }

  /**
   * Records a voluntary contribution with duplicate detection.
   */
  public record(params: {
    activityId: string;
    campaignId: string;
    userId: string;
    contributorName: string;
    contributionType: string;
    quantity?: number | null;
    unit?: string | null;
    verificationStatus?: ParticipationVerificationStatus;
    notes?: string | null;
    recordedBy: string;
    communityId: string;
  }): ParticipationRecord {
    ensureDatabaseMigrated();
    const db = getDb();
    const now = new Date();
    const todayDate = now.toISOString().split("T")[0]; // YYYY-MM-DD

    // Independent verification integrity:
    // Clients cannot directly assign independently_verified without trusted server workflow
    if (params.verificationStatus === "independently_verified") {
      throw new Error(
        "UNAUTHORIZED_VERIFICATION_STATUS: Clients cannot self-assign 'independently_verified'. Independent verification requires documented evidence and an authorized server-side verification workflow."
      );
    }

    const verificationStatus = params.verificationStatus || "self_reported";
    const id = `part-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const nowIso = now.toISOString();

    return runInTransaction(() => {
      // DUPLICATE PREVENTION (Locked inside immediate transaction to prevent concurrent race conditions):
      const existing = db.prepare(`
        SELECT id FROM participations
        WHERE activity_id = ?
          AND user_id = ?
          AND contribution_type = ?
          AND DATE(created_at) = ?
          AND is_correction = 0
      `).get(params.activityId, params.userId, params.contributionType, todayDate);

      if (existing) {
        throw new Error(
          `DUPLICATE_CONTRIBUTION_SUBMISSION: A contribution of type '${params.contributionType}' has already been recorded for this activity today. Use the correction option if you need to adjust quantities.`
        );
      }

      try {
        db.prepare(`
          INSERT INTO participations (
            id, activity_id, campaign_id, user_id, contributor_name, contribution_type,
            quantity, unit, verification_status, is_correction, original_record_id, notes,
            recorded_by, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?, ?)
        `).run(
          id,
          params.activityId,
          params.campaignId,
          params.userId,
          params.contributorName.trim(),
          params.contributionType.trim(),
          params.quantity ?? null,
          params.unit?.trim() ?? null,
          verificationStatus,
          params.notes?.trim() ?? null,
          params.recordedBy,
          nowIso,
          nowIso
        );
      } catch (insertErr: unknown) {
        if (insertErr instanceof Error && insertErr.message.includes("UNIQUE")) {
          throw new Error(
            `DUPLICATE_CONTRIBUTION_SUBMISSION: A concurrent contribution of type '${params.contributionType}' was already recorded for this activity today.`
          );
        }
        throw insertErr;
      }

      // Audit log
      db.prepare(`
        INSERT INTO audit_logs (id, community_id, campaign_id, user_id, action, entity_type, entity_id, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        params.communityId,
        params.campaignId,
        params.recordedBy,
        "PARTICIPATION_RECORDED",
        "participation",
        id,
        JSON.stringify({
          activityId: params.activityId,
          type: params.contributionType,
          quantity: params.quantity,
          verificationStatus,
        }),
        nowIso
      );

      return this.getById(id)!;
    });
  }

  /**
   * Records an auditable correction for an existing record.
   */
  public correct(params: {
    originalRecordId: string;
    quantity?: number | null;
    unit?: string | null;
    correctionReason: string;
    actingUserId: string;
    communityId: string;
  }): ParticipationRecord {
    ensureDatabaseMigrated();
    const db = getDb();
    const original = this.getById(params.originalRecordId);
    if (!original) {
      throw new Error(`NOT_FOUND: Participation record '${params.originalRecordId}' not found.`);
    }

    const id = `part-corr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const nowIso = new Date().toISOString();

    return runInTransaction(() => {
      // Insert auditable correction record
      db.prepare(`
        INSERT INTO participations (
          id, activity_id, campaign_id, user_id, contributor_name, contribution_type,
          quantity, unit, verification_status, is_correction, original_record_id, notes,
          recorded_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
      `).run(
        id,
        original.activityId,
        original.campaignId,
        original.userId,
        original.contributorName,
        original.contributionType,
        params.quantity !== undefined ? params.quantity : original.quantity,
        params.unit !== undefined ? (params.unit?.trim() || null) : original.unit,
        original.verificationStatus,
        original.id,
        `Correction applied: ${params.correctionReason.trim()}`,
        params.actingUserId,
        nowIso,
        nowIso
      );

      // Mark original with correction pointer
      db.prepare(`
        UPDATE participations
        SET notes = COALESCE(notes || ' ', '') || '[Corrected by record ' || ? || ']',
            updated_at = ?
        WHERE id = ?
      `).run(id, nowIso, original.id);

      // Audit log
      db.prepare(`
        INSERT INTO audit_logs (id, community_id, campaign_id, user_id, action, entity_type, entity_id, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        params.communityId,
        original.campaignId,
        params.actingUserId,
        "PARTICIPATION_CORRECTED",
        "participation",
        id,
        JSON.stringify({
          originalRecordId: original.id,
          reason: params.correctionReason,
          newQuantity: params.quantity,
        }),
        nowIso
      );

      return this.getById(id)!;
    });
  }

  /**
   * Withdraws (deletes) a participation record according to privacy rules.
   */
  public withdraw(id: string, actingUserId: string, communityId: string): boolean {
    ensureDatabaseMigrated();
    const db = getDb();
    const original = this.getById(id);
    if (!original) return false;

    return runInTransaction(() => {
      db.prepare(`
        INSERT INTO audit_logs (id, community_id, campaign_id, user_id, action, entity_type, entity_id, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        communityId,
        original.campaignId,
        actingUserId,
        "PARTICIPATION_WITHDRAWN",
        "participation",
        id,
        JSON.stringify({ contributor: original.contributorName, type: original.contributionType }),
        new Date().toISOString()
      );

      const result = db.prepare("DELETE FROM participations WHERE id = ?").run(id);
      return result.changes > 0;
    });
  }

  private mapRow(row: Record<string, unknown>): ParticipationRecord {
    return {
      id: String(row.id),
      activityId: String(row.activity_id),
      campaignId: String(row.campaign_id),
      userId: String(row.user_id),
      contributorName: String(row.contributor_name),
      contributionType: String(row.contribution_type),
      quantity: row.quantity != null ? Number(row.quantity) : null,
      unit: row.unit ? String(row.unit) : null,
      verificationStatus: row.verification_status as ParticipationVerificationStatus,
      isCorrection: Number(row.is_correction) === 1,
      originalRecordId: row.original_record_id ? String(row.original_record_id) : null,
      notes: row.notes ? String(row.notes) : null,
      recordedBy: String(row.recorded_by),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }
}

export const participationRepository = new ParticipationRepository();
