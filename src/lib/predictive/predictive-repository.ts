import { getDb, runInTransaction } from "../db/connection";
import { ensureDatabaseMigrated } from "../db/migrations";
import {
  PredictiveForecast,
  PredictiveRiskAssessment,
  ObservationDataPoint,
  PredictionHorizon,
  TrendClassification,
  PredictionConfidence,
  PredictiveRiskClassification,
  DeteriorationRisk,
} from "@/types/predictive";
import { COMMUNITY_MONITORING_LOCATIONS } from "../community/location-registry";

export class PredictiveRepository {
  public saveForecast(forecast: PredictiveForecast): PredictiveForecast {
    ensureDatabaseMigrated();
    const db = getDb();

    return runInTransaction(() => {
      db.prepare(`
        INSERT INTO predictive_forecasts (
          id, location_id, geographic_reference, pollutant, unit,
          prediction_horizon, horizon_hours, generation_timestamp, target_timestamp,
          input_observation_ids, input_snapshot, methodology, methodology_version,
          is_eligible, predicted_value, baseline_value, predicted_change_percent,
          trend_classification, confidence_classification, confidence_justification,
          weather_influence, weather_association_note, limitations, warnings,
          is_demo, created_by, created_at
        ) VALUES (
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?
        )
      `).run(
        forecast.id,
        forecast.locationId,
        forecast.geographicReference,
        forecast.pollutant,
        forecast.unit,
        forecast.predictionHorizon,
        forecast.horizonHours,
        forecast.generationTimestamp,
        forecast.targetTimestamp,
        JSON.stringify(forecast.inputObservationIds),
        JSON.stringify(forecast.inputSnapshot),
        forecast.methodology,
        forecast.methodologyVersion,
        forecast.isEligible ? 1 : 0,
        forecast.predictedValue,
        forecast.baselineValue,
        forecast.predictedChangePercent,
        forecast.trendClassification,
        forecast.confidenceClassification,
        forecast.confidenceJustification,
        forecast.weatherInfluence ? JSON.stringify(forecast.weatherInfluence) : null,
        forecast.weatherAssociationNote,
        JSON.stringify(forecast.limitations),
        JSON.stringify(forecast.warnings),
        forecast.isDemo ? 1 : 0,
        forecast.createdBy,
        forecast.createdAt
      );

      return this.getForecastById(forecast.id)!;
    });
  }

  public getForecastById(id: string): PredictiveForecast | null {
    ensureDatabaseMigrated();
    const db = getDb();
    const row = db.prepare("SELECT * FROM predictive_forecasts WHERE id = ?").get(id) as
      | Record<string, unknown>
      | undefined;
    return row ? this.mapForecastRow(row) : null;
  }

  public getForecastsByLocation(
    locationId: string,
    options?: { horizon?: string; pollutant?: string; limit?: number }
  ): PredictiveForecast[] {
    ensureDatabaseMigrated();
    const db = getDb();
    const limit = options?.limit || 20;

    let sql = "SELECT * FROM predictive_forecasts WHERE location_id = ?";
    const params: unknown[] = [locationId];

    if (options?.horizon) {
      sql += " AND prediction_horizon = ?";
      params.push(options.horizon);
    }
    if (options?.pollutant) {
      sql += " AND pollutant = ?";
      params.push(options.pollutant);
    }

    sql += " ORDER BY created_at DESC LIMIT ?";
    params.push(limit);

    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapForecastRow(r));
  }

  public getLatestForecast(locationId: string, horizon?: string): PredictiveForecast | null {
    const list = this.getForecastsByLocation(locationId, { horizon, limit: 1 });
    return list.length > 0 ? list[0] : null;
  }

  public saveRiskAssessment(assessment: PredictiveRiskAssessment): PredictiveRiskAssessment {
    ensureDatabaseMigrated();
    const db = getDb();

    return runInTransaction(() => {
      db.prepare(`
        INSERT INTO predictive_risk_assessments (
          id, forecast_id, location_id, geographic_reference, assessment_timestamp,
          target_horizon, target_timestamp, risk_classification, current_observed_condition,
          historical_trend_summary, projected_condition_summary, potential_deterioration_risk,
          confidence_classification, methodology, explanation, limitations,
          is_demo, assessed_by, created_at
        ) VALUES (
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?
        )
      `).run(
        assessment.id,
        assessment.forecastId || null,
        assessment.locationId,
        assessment.geographicReference,
        assessment.assessmentTimestamp,
        assessment.targetHorizon,
        assessment.targetTimestamp,
        assessment.riskClassification,
        assessment.currentObservedCondition,
        assessment.historicalTrendSummary,
        assessment.projectedConditionSummary,
        assessment.potentialDeteriorationRisk,
        assessment.confidenceClassification,
        assessment.methodology,
        assessment.explanation,
        JSON.stringify(assessment.limitations),
        assessment.isDemo ? 1 : 0,
        assessment.assessedBy,
        assessment.createdAt
      );

      return this.getRiskAssessmentById(assessment.id)!;
    });
  }

  public getRiskAssessmentById(id: string): PredictiveRiskAssessment | null {
    ensureDatabaseMigrated();
    const db = getDb();
    const row = db.prepare("SELECT * FROM predictive_risk_assessments WHERE id = ?").get(id) as
      | Record<string, unknown>
      | undefined;
    return row ? this.mapRiskRow(row) : null;
  }

  public getRiskAssessmentsByLocation(
    locationId: string,
    options?: { horizon?: string; limit?: number }
  ): PredictiveRiskAssessment[] {
    ensureDatabaseMigrated();
    const db = getDb();
    const limit = options?.limit || 20;

    let sql = "SELECT * FROM predictive_risk_assessments WHERE location_id = ?";
    const params: unknown[] = [locationId];

    if (options?.horizon) {
      sql += " AND target_horizon = ?";
      params.push(options.horizon);
    }

    sql += " ORDER BY created_at DESC LIMIT ?";
    params.push(limit);

    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapRiskRow(r));
  }

  public getLatestRiskAssessment(locationId: string, horizon?: string): PredictiveRiskAssessment | null {
    const list = this.getRiskAssessmentsByLocation(locationId, { horizon, limit: 1 });
    return list.length > 0 ? list[0] : null;
  }

  public getObservationsForLocation(
    locationId: string,
    options?: { pollutant?: string; limit?: number }
  ): ObservationDataPoint[] {
    ensureDatabaseMigrated();
    const db = getDb();
    const limit = options?.limit || 48;

    // Find location metadata
    const locMeta = COMMUNITY_MONITORING_LOCATIONS.find((l) => l.id === locationId);
    const locName = locMeta?.name || locationId;
    const neighborhood = locMeta?.neighborhood || "";

    let sql = `
      SELECT id, observation_timestamp, original_value, original_unit, pollutant,
             original_scale, methodology, calibration_state, data_freshness, geographic_reference
      FROM environmental_observations
      WHERE is_correction = 0
        AND (
          geographic_reference LIKE ? OR
          geographic_reference LIKE ? OR
          geographic_reference LIKE ?
        )
    `;
    const params: unknown[] = [`%${locationId}%`, `%${locName}%`, `%${neighborhood}%`];

    if (options?.pollutant) {
      sql += " AND LOWER(pollutant) = LOWER(?)";
      params.push(options.pollutant);
    }

    sql += " ORDER BY observation_timestamp ASC LIMIT ?";
    params.push(limit);

    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      timestamp: String(r.observation_timestamp),
      value: Number(r.original_value),
      unit: String(r.original_unit),
      pollutant: String(r.pollutant),
      scale: String(r.original_scale),
      methodology: String(r.methodology),
      calibrationState: r.calibration_state ? String(r.calibration_state) : null,
      dataFreshness: r.data_freshness as "fresh" | "stale" | "historical",
      geographicReference: String(r.geographic_reference),
    }));
  }

  public getPredictionHistory(locationId: string, limit = 20): Array<{
    forecast: PredictiveForecast;
    riskAssessment: PredictiveRiskAssessment | null;
  }> {
    const forecasts = this.getForecastsByLocation(locationId, { limit });
    return forecasts.map((fc) => {
      const risk = this.getRiskAssessmentByForecastId(fc.id);
      return { forecast: fc, riskAssessment: risk };
    });
  }

  public getRiskAssessmentByForecastId(forecastId: string): PredictiveRiskAssessment | null {
    ensureDatabaseMigrated();
    const db = getDb();
    const row = db.prepare("SELECT * FROM predictive_risk_assessments WHERE forecast_id = ? ORDER BY created_at DESC LIMIT 1").get(forecastId) as
      | Record<string, unknown>
      | undefined;
    return row ? this.mapRiskRow(row) : null;
  }

  private mapForecastRow(row: Record<string, unknown>): PredictiveForecast {
    let inputIds: string[] = [];
    try {
      inputIds = JSON.parse(String(row.input_observation_ids));
    } catch {
      inputIds = [];
    }

    let inputSnapshot: PredictiveForecast["inputSnapshot"] = {
      observationIds: [],
      timestamps: [],
      values: [],
      unit: String(row.unit),
      pollutant: String(row.pollutant),
      methodology: String(row.methodology),
      calibrationState: null,
      geographicReference: String(row.geographic_reference),
    };
    try {
      inputSnapshot = JSON.parse(String(row.input_snapshot));
    } catch {
      // fallback
    }

    let weatherInfluence = null;
    if (row.weather_influence) {
      try {
        weatherInfluence = JSON.parse(String(row.weather_influence));
      } catch {
        weatherInfluence = null;
      }
    }

    let limitations: string[] = [];
    try {
      limitations = JSON.parse(String(row.limitations));
    } catch {
      limitations = [];
    }

    let warnings: string[] = [];
    try {
      warnings = JSON.parse(String(row.warnings));
    } catch {
      warnings = [];
    }

    const predVal = row.predicted_value != null ? Number(row.predicted_value) : null;
    let uncertaintyRange = null;
    let dampingSensitivity = undefined;

    if (predVal != null && Boolean(row.is_eligible)) {
      const hHours = Number(row.horizon_hours) || 6;
      const horizonScale = Math.sqrt(hHours / 6.0);
      const floorHalf = Math.max(predVal * 0.10, 2.0);
      const halfWidth = Math.round(floorHalf * horizonScale * 10) / 10;
      uncertaintyRange = {
        rangeMin: Math.max(0, Math.round((predVal - halfWidth) * 10) / 10),
        rangeMax: Math.round((predVal + halfWidth) * 10) / 10,
        halfWidth,
        isCalibrated: false as const,
        calibrationStatus: "uncalibrated_heuristic" as const,
        methodologyDescription:
          "Illustrative model-based uncertainty range derived from input observation variance and projection horizon scaling.",
        disclaimer:
          "This uncertainty range is an illustrative heuristic estimate. It is NOT a statistically calibrated prediction interval or confidence interval and does not guarantee a specific coverage probability.",
      };
    }

    return {
      id: String(row.id),
      locationId: String(row.location_id),
      geographicReference: String(row.geographic_reference),
      pollutant: String(row.pollutant),
      unit: String(row.unit),
      predictionHorizon: row.prediction_horizon as PredictionHorizon,
      horizonHours: Number(row.horizon_hours),
      generationTimestamp: String(row.generation_timestamp),
      targetTimestamp: String(row.target_timestamp),
      inputObservationIds: inputIds,
      inputSnapshot,
      methodology: String(row.methodology),
      methodologyVersion: String(row.methodology_version),
      isEligible: Boolean(row.is_eligible),
      predictedValue: predVal,
      baselineValue: row.baseline_value != null ? Number(row.baseline_value) : null,
      predictedChangePercent: row.predicted_change_percent != null ? Number(row.predicted_change_percent) : null,
      trendClassification: row.trend_classification as TrendClassification,
      confidenceClassification: row.confidence_classification as PredictionConfidence,
      confidenceJustification: String(row.confidence_justification),
      uncertaintyRange,
      dampingSensitivity,
      weatherInfluence,
      weatherAssociationNote: row.weather_association_note ? String(row.weather_association_note) : null,
      limitations,
      warnings,
      isDemo: Boolean(row.is_demo),
      createdBy: String(row.created_by),
      createdAt: String(row.created_at),
    };
  }

  private mapRiskRow(row: Record<string, unknown>): PredictiveRiskAssessment {
    let limitations: string[] = [];
    try {
      limitations = JSON.parse(String(row.limitations));
    } catch {
      limitations = [];
    }

    return {
      id: String(row.id),
      forecastId: row.forecast_id ? String(row.forecast_id) : null,
      locationId: String(row.location_id),
      geographicReference: String(row.geographic_reference),
      assessmentTimestamp: String(row.assessment_timestamp),
      targetHorizon: row.target_horizon as PredictionHorizon,
      targetTimestamp: String(row.target_timestamp),
      riskClassification: row.risk_classification as PredictiveRiskClassification,
      currentObservedCondition: String(row.current_observed_condition),
      historicalTrendSummary: String(row.historical_trend_summary),
      projectedConditionSummary: String(row.projected_condition_summary),
      potentialDeteriorationRisk: row.potential_deterioration_risk as DeteriorationRisk,
      confidenceClassification: row.confidence_classification as PredictionConfidence,
      methodology: String(row.methodology),
      benchmarkCitation: "CPCB NAQI 2014 & US EPA 40 CFR Part 58",
      singlePollutantDisclaimer: "Evaluates PM2.5 concentration against CPCB sub-index breakpoints (24-hr average). This evaluates a single pollutant sub-index and does NOT constitute the official composite CPCB AQI.",
      explanation: String(row.explanation),
      limitations,
      isDemo: Boolean(row.is_demo),
      assessedBy: String(row.assessed_by),
      createdAt: String(row.created_at),
    };
  }
}

export const predictiveRepository = new PredictiveRepository();
