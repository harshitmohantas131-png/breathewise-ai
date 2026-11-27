import { getDb, runInTransaction } from "../db/connection";
import { ensureDatabaseMigrated } from "../db/migrations";
import {
  EnvironmentalObservation,
  ObservationPeriodType,
  MeasurementScale,
  MeasurementMethodology,
  DataFreshness,
  ObservationVerificationStatus,
} from "@/types/community-intervention";

export class ObservationRepository {
  public getByInterventionId(
    interventionId: string,
    filters?: { periodType?: string; pollutant?: string }
  ): EnvironmentalObservation[] {
    ensureDatabaseMigrated();
    const db = getDb();

    let query = "SELECT * FROM environmental_observations WHERE intervention_id = ?";
    const params: unknown[] = [interventionId];

    if (filters?.periodType) {
      query += " AND period_type = ?";
      params.push(filters.periodType);
    }
    if (filters?.pollutant) {
      query += " AND pollutant = ?";
      params.push(filters.pollutant);
    }

    query += " ORDER BY observation_timestamp ASC";
    const rows = db.prepare(query).all(...params) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapRow(r));
  }

  public getByCommunityId(communityId: string): EnvironmentalObservation[] {
    ensureDatabaseMigrated();
    const db = getDb();
    const rows = db.prepare("SELECT * FROM environmental_observations WHERE community_id = ? ORDER BY observation_timestamp DESC")
      .all(communityId) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapRow(r));
  }

  public getById(id: string): EnvironmentalObservation | null {
    ensureDatabaseMigrated();
    const db = getDb();
    const row = db.prepare("SELECT * FROM environmental_observations WHERE id = ?").get(id) as Record<string, unknown> | undefined;
    return row ? this.mapRow(row) : null;
  }

  public record(params: {
    id?: string;
    interventionId: string;
    communityId: string;
    periodType: ObservationPeriodType;
    observationTimestamp: string;
    geographicReference: string;
    providerName: string;
    providerMeasurementId?: string | null;
    pollutant: string;
    originalValue: number;
    originalUnit: string;
    originalScale: MeasurementScale;
    methodology: MeasurementMethodology;
    calibrationState?: string | null;
    averagingInterval?: string | null;
    dataFreshness?: DataFreshness;
    sourceAttribution: string;
    verificationStatus?: ObservationVerificationStatus;
    recordedBy: string;
  }): EnvironmentalObservation {
    ensureDatabaseMigrated();
    const db = getDb();
    const id = params.id || `obs-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const nowIso = new Date().toISOString();

    return runInTransaction(() => {
      db.prepare(`
        INSERT INTO environmental_observations (
          id, intervention_id, community_id, period_type, observation_timestamp,
          geographic_reference, provider_name, provider_measurement_id, pollutant,
          original_value, original_unit, original_scale, methodology, calibration_state, averaging_interval,
          data_freshness, source_attribution, verification_status, recorded_by,
          is_correction, original_record_id, correction_reason, created_at, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          0, NULL, NULL, ?, ?
        )
      `).run(
        id,
        params.interventionId,
        params.communityId,
        params.periodType,
        params.observationTimestamp,
        params.geographicReference.trim(),
        params.providerName.trim(),
        params.providerMeasurementId || null,
        params.pollutant.trim(),
        params.originalValue,
        params.originalUnit.trim(),
        params.originalScale,
        params.methodology,
        params.calibrationState || null,
        params.averagingInterval || null,
        params.dataFreshness || "historical",
        params.sourceAttribution.trim(),
        params.verificationStatus || "self_reported",
        params.recordedBy,
        nowIso,
        nowIso
      );

      // Audit log
      db.prepare(`
        INSERT INTO audit_logs (id, community_id, user_id, action, entity_type, entity_id, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        params.communityId,
        params.recordedBy,
        "OBSERVATION_RECORDED",
        "observation",
        id,
        JSON.stringify({
          pollutant: params.pollutant,
          value: params.originalValue,
          unit: params.originalUnit,
          scale: params.originalScale,
        }),
        nowIso
      );

      return this.getById(id)!;
    });
  }

  public correct(
    originalRecordIdOrParams: string | { originalRecordId: string; originalValue?: number; newValue?: number; correctionReason: string; actingUserId: string },
    updatesOrReason?: { originalValue?: number; newValue?: number; correctionReason: string } | string,
    maybeActingUserId?: string
  ): EnvironmentalObservation {
    ensureDatabaseMigrated();
    const db = getDb();

    let originalRecordId: string;
    let newValue: number;
    let correctionReason: string;
    let actingUserId: string;

    if (typeof originalRecordIdOrParams === "object") {
      originalRecordId = originalRecordIdOrParams.originalRecordId;
      newValue = originalRecordIdOrParams.newValue ?? originalRecordIdOrParams.originalValue ?? 0;
      correctionReason = originalRecordIdOrParams.correctionReason;
      actingUserId = originalRecordIdOrParams.actingUserId;
    } else {
      originalRecordId = originalRecordIdOrParams;
      const updates = updatesOrReason as { originalValue?: number; newValue?: number; correctionReason: string };
      newValue = updates?.originalValue ?? updates?.newValue ?? 0;
      correctionReason = updates?.correctionReason ?? "";
      actingUserId = maybeActingUserId || "system";
    }

    const existing = this.getById(originalRecordId);
    if (!existing) {
      throw new Error(`NOT_FOUND: Observation '${originalRecordId}' not found.`);
    }

    const id = `obs-corr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const nowIso = new Date().toISOString();

    return runInTransaction(() => {
      // Insert auditable correction record pointing back to original
      db.prepare(`
        INSERT INTO environmental_observations (
          id, intervention_id, community_id, period_type, observation_timestamp,
          geographic_reference, provider_name, provider_measurement_id, pollutant,
          original_value, original_unit, original_scale, methodology, calibration_state, averaging_interval,
          data_freshness, source_attribution, verification_status, recorded_by,
          is_correction, original_record_id, correction_reason, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
      `).run(
        id,
        existing.interventionId,
        existing.communityId,
        existing.periodType,
        existing.observationTimestamp,
        existing.geographicReference,
        existing.providerName,
        existing.providerMeasurementId,
        existing.pollutant,
        newValue,
        existing.originalUnit,
        existing.originalScale,
        existing.methodology,
        existing.calibrationState || null,
        existing.averagingInterval,
        existing.dataFreshness,
        existing.sourceAttribution,
        existing.verificationStatus,
        actingUserId,
        originalRecordId,
        correctionReason,
        nowIso,
        nowIso
      );

      // Audit log
      db.prepare(`
        INSERT INTO audit_logs (id, community_id, user_id, action, entity_type, entity_id, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        existing.communityId,
        actingUserId,
        "OBSERVATION_CORRECTED",
        "observation",
        id,
        JSON.stringify({
          originalRecordId,
          oldValue: existing.originalValue,
          newValue,
          correctionReason,
        }),
        nowIso
      );

      return this.getById(id)!;
    });
  }

  public getPeriodStats(interventionId: string): {
    totalObservations: number;
    baselineCount: number;
    duringCount: number;
    postCount: number;
    followUpCount: number;
  } {
    ensureDatabaseMigrated();
    const db = getDb();

    const rows = db.prepare(`
      SELECT period_type, COUNT(*) as count
      FROM environmental_observations
      WHERE intervention_id = ? AND is_correction = 0
      GROUP BY period_type
    `).all(interventionId) as Array<{ period_type: string; count: number }>;

    const counts = new Map<string, number>();
    rows.forEach((r) => counts.set(r.period_type, r.count));

    const total = rows.reduce((acc, r) => acc + r.count, 0);

    return {
      totalObservations: total,
      baselineCount: counts.get("baseline") || 0,
      duringCount: counts.get("during_intervention") || 0,
      postCount: counts.get("post_intervention") || 0,
      followUpCount: counts.get("follow_up") || 0,
    };
  }

  private mapRow(row: Record<string, unknown>): EnvironmentalObservation {
    return {
      id: String(row.id),
      interventionId: String(row.intervention_id),
      communityId: String(row.community_id),
      periodType: row.period_type as ObservationPeriodType,
      observationTimestamp: String(row.observation_timestamp),
      geographicReference: String(row.geographic_reference),
      providerName: String(row.provider_name),
      providerMeasurementId: row.provider_measurement_id ? String(row.provider_measurement_id) : null,
      pollutant: String(row.pollutant),
      originalValue: Number(row.original_value),
      originalUnit: String(row.original_unit),
      originalScale: row.original_scale as MeasurementScale,
      methodology: row.methodology as MeasurementMethodology,
      calibrationState: row.calibration_state ? String(row.calibration_state) : null,
      averagingInterval: row.averaging_interval ? String(row.averaging_interval) : null,
      dataFreshness: row.data_freshness as DataFreshness,
      sourceAttribution: String(row.source_attribution),
      verificationStatus: row.verification_status as ObservationVerificationStatus,
      recordedBy: String(row.recorded_by),
      isCorrection: Boolean(row.is_correction),
      originalRecordId: row.original_record_id ? String(row.original_record_id) : null,
      correctionReason: row.correction_reason ? String(row.correction_reason) : null,
      isDemo: String(row.source_attribution || "").includes("[DEMO BENCHMARK]"),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }
}

export const observationRepository = new ObservationRepository();
