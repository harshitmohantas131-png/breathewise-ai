import { getDb } from "../db/connection";
import { ensureDatabaseMigrated } from "../db/migrations";
import {
  InterventionOutcomeAssessment,
  OutcomeOverviewStats,
  ObservationSummary,
  NumericalDelta,
  EvaluationStatus,
  DirectionalChange,
  EvidenceQuality,
} from "@/types/community-intervention";

export class OutcomeAssessmentRepository {
  public create(assessment: InterventionOutcomeAssessment): InterventionOutcomeAssessment {
    ensureDatabaseMigrated();
    const db = getDb();

    const stmt = db.prepare(`
      INSERT INTO intervention_outcome_assessments (
        id, intervention_id, community_id,
        baseline_observation_ids, follow_up_observation_ids,
        comparison_methodology, is_comparable, comparability_reasons,
        evaluation_status, baseline_mean, follow_up_mean,
        absolute_change, percentage_change, unit,
        baseline_summary, follow_up_summary,
        directional_change, evidence_quality, missing_data_explanation,
        confounding_factors, causality_disclaimer,
        change_interpretation_methodology, change_tolerance_percentage,
        statistical_interpretation, is_demo,
        evaluated_by, created_at
      ) VALUES (
        ?, ?, ?,
        ?, ?,
        ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?,
        ?, ?,
        ?, ?, ?,
        ?, ?,
        ?, ?,
        ?, ?,
        ?, ?
      )
    `);

    stmt.run(
      assessment.id,
      assessment.interventionId,
      assessment.communityId,
      JSON.stringify(assessment.baselineObservationIds),
      JSON.stringify(assessment.followUpObservationIds),
      assessment.comparisonMethodology,
      assessment.isComparable ? 1 : 0,
      JSON.stringify(assessment.comparabilityReasons),
      assessment.evaluationStatus,
      assessment.baselineSummary?.mean ?? null,
      assessment.followUpSummary?.mean ?? null,
      assessment.numericalDelta?.absoluteChange ?? null,
      assessment.numericalDelta?.percentageChange ?? null,
      assessment.numericalDelta?.unit ?? assessment.baselineSummary?.unit ?? null,
      assessment.baselineSummary ? JSON.stringify(assessment.baselineSummary) : null,
      assessment.followUpSummary ? JSON.stringify(assessment.followUpSummary) : null,
      assessment.directionalChange,
      assessment.evidenceQuality,
      assessment.missingDataExplanation,
      JSON.stringify(assessment.confoundingFactors),
      assessment.causalityDisclaimer,
      assessment.changeInterpretationMethodology ?? "application_defined_change_tolerance",
      assessment.changeTolerancePercentage ?? 5.0,
      assessment.statisticalInterpretation ?? null,
      assessment.isDemo ? 1 : 0,
      assessment.evaluatedBy,
      assessment.createdAt
    );

    return assessment;
  }

  public getByInterventionId(interventionId: string): InterventionOutcomeAssessment[] {
    ensureDatabaseMigrated();
    const db = getDb();

    const rows = db.prepare(`
      SELECT * FROM intervention_outcome_assessments
      WHERE intervention_id = ?
      ORDER BY created_at DESC
    `).all(interventionId) as Array<Record<string, unknown>>;

    return rows.map((r) => this.mapRow(r));
  }

  public getLatestByInterventionId(interventionId: string): InterventionOutcomeAssessment | null {
    ensureDatabaseMigrated();
    const db = getDb();

    const row = db.prepare(`
      SELECT * FROM intervention_outcome_assessments
      WHERE intervention_id = ?
      ORDER BY created_at DESC
      LIMIT 1
    `).get(interventionId) as Record<string, unknown> | undefined;

    return row ? this.mapRow(row) : null;
  }

  public getByCommunityId(communityId: string): InterventionOutcomeAssessment[] {
    ensureDatabaseMigrated();
    const db = getDb();

    const rows = db.prepare(`
      SELECT * FROM intervention_outcome_assessments
      WHERE community_id = ?
      ORDER BY created_at DESC
    `).all(communityId) as Array<Record<string, unknown>>;

    return rows.map((r) => this.mapRow(r));
  }

  public getOutcomeStats(communityId?: string): OutcomeOverviewStats {
    ensureDatabaseMigrated();
    const db = getDb();

    // 1. Total baseline observations
    let baselineQuery = `
      SELECT COUNT(*) as count FROM environmental_observations
      WHERE period_type = 'baseline' AND is_correction = 0
    `;
    const baselineParams: unknown[] = [];
    if (communityId) {
      baselineQuery += " AND community_id = ?";
      baselineParams.push(communityId);
    }
    const baselineRow = db.prepare(baselineQuery).get(...baselineParams) as { count: number };

    // 2. Total follow-up observations
    let followUpQuery = `
      SELECT COUNT(*) as count FROM environmental_observations
      WHERE period_type IN ('post_intervention', 'follow_up') AND is_correction = 0
    `;
    const followUpParams: unknown[] = [];
    if (communityId) {
      followUpQuery += " AND community_id = ?";
      followUpParams.push(communityId);
    }
    const followUpRow = db.prepare(followUpQuery).get(...followUpParams) as { count: number };

    // 3. Count of latest assessments grouped by evaluation_status
    let statusQuery = `
      WITH LatestAssessments AS (
        SELECT id, intervention_id, evaluation_status,
               ROW_NUMBER() OVER(PARTITION BY intervention_id ORDER BY created_at DESC) as rn
        FROM intervention_outcome_assessments
    `;
    const statusParams: unknown[] = [];
    if (communityId) {
      statusQuery += " WHERE community_id = ?";
      statusParams.push(communityId);
    }
    statusQuery += `
      )
      SELECT evaluation_status, COUNT(*) as count
      FROM LatestAssessments
      WHERE rn = 1
      GROUP BY evaluation_status
    `;

    const statusRows = db.prepare(statusQuery).all(...statusParams) as Array<{ evaluation_status: string; count: number }>;
    const counts = new Map<string, number>();
    statusRows.forEach((r) => counts.set(r.evaluation_status, r.count));

    const totalEvaluated = statusRows.reduce((acc, r) => acc + r.count, 0);

    return {
      totalBaselineObservations: baselineRow?.count || 0,
      totalFollowUpObservations: followUpRow?.count || 0,
      totalEvaluatedInterventions: totalEvaluated,
      observedImprovementCount: counts.get("observed_improvement") || 0,
      noClearChangeCount: counts.get("no_clear_change") || 0,
      observedWorseningCount: counts.get("observed_worsening") || 0,
      insufficientEvidenceCount: (counts.get("insufficient_data") || 0) + (counts.get("non_comparable") || 0),
    };
  }

  private mapRow(row: Record<string, unknown>): InterventionOutcomeAssessment {
    const baselineIds = JSON.parse(String(row.baseline_observation_ids || "[]")) as string[];
    const followUpIds = JSON.parse(String(row.follow_up_observation_ids || "[]")) as string[];
    const comparabilityReasons = JSON.parse(String(row.comparability_reasons || "[]")) as string[];
    const confoundingFactors = JSON.parse(String(row.confounding_factors || "[]")) as string[];

    let baselineSummary: ObservationSummary | null = null;
    if (row.baseline_summary) {
      try {
        baselineSummary = JSON.parse(String(row.baseline_summary));
      } catch {
        baselineSummary = null;
      }
    }

    let followUpSummary: ObservationSummary | null = null;
    if (row.follow_up_summary) {
      try {
        followUpSummary = JSON.parse(String(row.follow_up_summary));
      } catch {
        followUpSummary = null;
      }
    }

    let numericalDelta: NumericalDelta | null = null;
    if (row.absolute_change !== null && row.absolute_change !== undefined) {
      numericalDelta = {
        absoluteChange: Number(row.absolute_change),
        percentageChange: row.percentage_change !== null && row.percentage_change !== undefined ? Number(row.percentage_change) : null,
        unit: String(row.unit || ""),
        isOrdinalScale: row.percentage_change === null && row.unit === "index_tier",
      };
    }

    return {
      id: String(row.id),
      interventionId: String(row.intervention_id),
      communityId: String(row.community_id),
      baselineObservationIds: baselineIds,
      followUpObservationIds: followUpIds,
      comparisonMethodology: String(row.comparison_methodology),
      isComparable: Boolean(row.is_comparable),
      comparabilityReasons,
      evaluationStatus: row.evaluation_status as EvaluationStatus,
      baselineSummary,
      followUpSummary,
      numericalDelta,
      directionalChange: row.directional_change as DirectionalChange,
      evidenceQuality: row.evidence_quality as EvidenceQuality,
      missingDataExplanation: row.missing_data_explanation ? String(row.missing_data_explanation) : null,
      confoundingFactors,
      causalityDisclaimer: String(row.causality_disclaimer),
      changeInterpretationMethodology: row.change_interpretation_methodology ? String(row.change_interpretation_methodology) : "application_defined_change_tolerance",
      changeTolerancePercentage: row.change_tolerance_percentage !== null && row.change_tolerance_percentage !== undefined ? Number(row.change_tolerance_percentage) : 5.0,
      statisticalInterpretation: row.statistical_interpretation ? String(row.statistical_interpretation) : undefined,
      isDemo: row.is_demo !== undefined ? Boolean(row.is_demo) : false,
      evaluatedBy: String(row.evaluated_by),
      createdAt: String(row.created_at),
    };
  }
}

export const outcomeAssessmentRepository = new OutcomeAssessmentRepository();
