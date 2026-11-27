import { describe, it, expect, beforeEach } from "vitest";
import { OutcomeEvaluationEngine } from "@/lib/community/outcome-evaluation-engine";
import { InterventionRecommendationEngine } from "@/lib/community/intervention-recommendations";
import {
  APPLICATION_DEFINED_CHANGE_TOLERANCE_PERCENT,
  TOLERANCE_INTERPRETATION_DISCLOSURE,
  CommunityIntervention,
  EnvironmentalObservation,
} from "@/types/community-intervention";
import { interventionRepository } from "@/lib/community/intervention-repository";
import { observationRepository } from "@/lib/community/observation-repository";
import { outcomeAssessmentRepository } from "@/lib/community/outcome-assessment-repository";
import { resetDbConnection } from "@/lib/db/connection";
import { ensureDatabaseMigrated } from "@/lib/db/migrations";

describe("Level 9.0.1: Outcome Evidence Integrity & Scientific Provenance Audit", () => {
  beforeEach(() => {
    resetDbConnection();
    ensureDatabaseMigrated();
  });

  const createMockIntervention = (overrides?: Partial<CommunityIntervention>): CommunityIntervention => ({
    id: "intv-audit-1",
    campaignId: "camp-delhi-anti-burning-2026",
    communityId: "comm-anand-vihar",
    title: "Community Anti-Burning Vigilance",
    description: "Night patrols around residential perimeter.",
    category: "pollution_awareness_activities",
    environmentalObjective: "Mitigate nocturnal particulate spikes.",
    geographicScope: "Anand Vihar Sector 4 (1 km radius)",
    plannedStartDate: "2026-11-01",
    plannedEndDate: "2026-11-30",
    actualStartDate: "2026-11-01",
    actualEndDate: null,
    status: "active",
    expectedOutcomeIndicators: ["pm25_concentration"],
    isDemo: false,
    createdBy: "user-rwa-owner",
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    ...overrides,
  });

  const createObservation = (
    overrides: Partial<EnvironmentalObservation>
  ): EnvironmentalObservation => ({
    id: `obs-${Math.random().toString(36).substring(2, 7)}`,
    interventionId: "intv-audit-1",
    communityId: "comm-anand-vihar",
    periodType: "baseline",
    observationTimestamp: "2026-11-01T10:00:00.000Z",
    geographicReference: "Anand Vihar Sector 4 (1 km radius)",
    providerName: "DPCC_CAAQMS",
    providerMeasurementId: null,
    pollutant: "PM2.5",
    originalValue: 180,
    originalUnit: "µg/m³",
    originalScale: "raw_concentration",
    methodology: "regulatory_reference_station",
    averagingInterval: "1_hour",
    dataFreshness: "fresh",
    sourceAttribution: "Official DPCC Telemetry Feed",
    verificationStatus: "official_feed",
    recordedBy: "user-rwa-owner",
    isCorrection: false,
    originalRecordId: null,
    correctionReason: null,
    createdAt: "2026-11-01T10:00:00.000Z",
    updatedAt: "2026-11-01T10:00:00.000Z",
    ...overrides,
  });

  // 1. Five-Percent Tolerance Interpretation
  describe("1. Audit B — Application-Defined Tolerance Interpretation (±5.0%)", () => {
    it("exports tolerance constants and documents interpretation disclosure", () => {
      expect(APPLICATION_DEFINED_CHANGE_TOLERANCE_PERCENT).toBe(5.0);
      expect(TOLERANCE_INTERPRETATION_DISCLOSURE).toContain("application-defined operational threshold");
      expect(TOLERANCE_INTERPRETATION_DISCLOSURE).toContain("not a scientifically proven boundary");
    });

    it("evaluates a -3.5% change as 'no_clear_change' within application-defined tolerance", () => {
      // baseline = 200, follow-up = 193 -> delta = -7 (-3.5%)
      const baseline = [
        createObservation({ originalValue: 200, observationTimestamp: "2026-11-01T10:00:00.000Z" }),
        createObservation({ originalValue: 200, observationTimestamp: "2026-11-01T11:00:00.000Z" }),
      ];
      const followUp = [
        createObservation({ originalValue: 193, observationTimestamp: "2026-11-15T10:00:00.000Z", periodType: "follow_up" }),
        createObservation({ originalValue: 193, observationTimestamp: "2026-11-15T11:00:00.000Z", periodType: "follow_up" }),
      ];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: createMockIntervention(),
        baselineObservations: baseline,
        followUpObservations: followUp,
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.isComparable).toBe(true);
      expect(assessment.evaluationStatus).toBe("no_clear_change");
      expect(assessment.directionalChange).toBe("similar");
      expect(assessment.numericalDelta?.percentageChange).toBe(-3.5);
      expect(assessment.changeInterpretationMethodology).toBe("application_defined_change_tolerance");
      expect(assessment.changeTolerancePercentage).toBe(5.0);

      const recommendation = InterventionRecommendationEngine.generateRecommendation(
        createMockIntervention(),
        assessment
      );
      expect(recommendation.summary).toContain("application-defined change tolerance band (±5.0%)");
      expect(recommendation.summary).not.toContain("normal background variance (±5%)");
    });

    it("evaluates a -6.0% change as 'observed_improvement' exceeding tolerance", () => {
      // baseline = 200, follow-up = 188 -> delta = -12 (-6.0%)
      const baseline = [
        createObservation({ originalValue: 200, observationTimestamp: "2026-11-01T10:00:00.000Z" }),
        createObservation({ originalValue: 200, observationTimestamp: "2026-11-01T11:00:00.000Z" }),
      ];
      const followUp = [
        createObservation({ originalValue: 188, observationTimestamp: "2026-11-15T10:00:00.000Z", periodType: "follow_up" }),
        createObservation({ originalValue: 188, observationTimestamp: "2026-11-15T11:00:00.000Z", periodType: "follow_up" }),
      ];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: createMockIntervention(),
        baselineObservations: baseline,
        followUpObservations: followUp,
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.evaluationStatus).toBe("observed_improvement");
      expect(assessment.directionalChange).toBe("improved");
      expect(assessment.numericalDelta?.percentageChange).toBe(-6.0);
    });
  });

  // 2. Sensor Methodology Incompatibility
  describe("2. Audit C — Sensor & Methodology Incompatibility", () => {
    it("rejects comparison between regulatory reference station and indicative low-cost sensor", () => {
      const baseline = [createObservation({ methodology: "regulatory_reference_station", periodType: "baseline" })];
      const followUp = [createObservation({ methodology: "indicative_low_cost_sensor", periodType: "follow_up" })];

      const result = OutcomeEvaluationEngine.verifyComparability(baseline, followUp);
      expect(result.isComparable).toBe(false);
      expect(result.reasons.some((r) => r.includes("Methodology mismatch"))).toBe(true);
      expect(result.reasons.some((r) => r.includes("Regulatory monitors cannot be compared directly"))).toBe(true);
    });

    it("rejects cohorts with mixed technologies within a single baseline cohort", () => {
      const baseline = [
        createObservation({ methodology: "regulatory_reference_station", observationTimestamp: "2026-11-01T10:00:00.000Z" }),
        createObservation({ methodology: "indicative_low_cost_sensor", observationTimestamp: "2026-11-01T11:00:00.000Z" }),
      ];
      const followUp = [
        createObservation({ methodology: "regulatory_reference_station", observationTimestamp: "2026-11-15T10:00:00.000Z", periodType: "follow_up" }),
      ];

      const result = OutcomeEvaluationEngine.verifyComparability(baseline, followUp);
      expect(result.isComparable).toBe(false);
      expect(result.reasons.some((r) => r.includes("Cohort contains mixed measurement technologies"))).toBe(true);
    });
  });

  // 3. Calibration State & Telemetry Validity
  describe("3. Audit C — Calibration State & Telemetry Validity", () => {
    it("rejects non-finite and negative telemetry values with invalid telemetry disclosure", () => {
      const baseline = [createObservation({ originalValue: -15.4, periodType: "baseline" })];
      const followUp = [createObservation({ originalValue: 120, periodType: "follow_up" })];

      const result = OutcomeEvaluationEngine.verifyComparability(baseline, followUp);
      expect(result.isComparable).toBe(false);
      expect(result.reasons.some((r) => r.includes("Invalid telemetry data"))).toBe(true);
    });
  });

  // 4. Averaging-Period Mismatch
  describe("4. Audit C — Averaging Period Compatibility", () => {
    it("rejects comparison between 1-hour and 24-hour averaging intervals", () => {
      const baseline = [createObservation({ averagingInterval: "1_hour", periodType: "baseline" })];
      const followUp = [createObservation({ averagingInterval: "24_hour", periodType: "follow_up" })];

      const result = OutcomeEvaluationEngine.verifyComparability(baseline, followUp);
      expect(result.isComparable).toBe(false);
      expect(result.reasons.some((r) => r.includes("Averaging period mismatch: Baseline evaluates '1_hour'"))).toBe(true);
    });

    it("rejects single cohort with diverging averaging periods (mixed intervals)", () => {
      const baseline = [
        createObservation({ averagingInterval: "1_hour", observationTimestamp: "2026-11-01T10:00:00.000Z" }),
        createObservation({ averagingInterval: "24_hour", observationTimestamp: "2026-11-01T11:00:00.000Z" }),
      ];
      const followUp = [
        createObservation({ averagingInterval: "1_hour", observationTimestamp: "2026-11-15T10:00:00.000Z", periodType: "follow_up" }),
      ];

      const result = OutcomeEvaluationEngine.verifyComparability(baseline, followUp);
      expect(result.isComparable).toBe(false);
      expect(result.reasons.some((r) => r.includes("Cohort contains mixed averaging intervals"))).toBe(true);
    });
  });

  // 5. Insufficient Sample Size
  describe("5. Audit D — Sample Sufficiency & Evidence Quality", () => {
    it("grades evidence quality as low when baseline or follow-up count < 2", () => {
      const baseline = [createObservation({ originalValue: 150, periodType: "baseline", observationTimestamp: "2026-11-01T10:00:00.000Z" })];
      const followUp = [createObservation({ originalValue: 140, periodType: "follow_up", observationTimestamp: "2026-11-15T10:00:00.000Z" })];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: createMockIntervention(),
        baselineObservations: baseline,
        followUpObservations: followUp,
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.isComparable).toBe(true);
      expect(assessment.evidenceQuality).toBe("low");
    });

    it("returns insufficient_data and evidenceQuality 'insufficient' when baseline is empty", () => {
      const followUp = [createObservation({ originalValue: 140, periodType: "follow_up" })];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: createMockIntervention(),
        baselineObservations: [],
        followUpObservations: followUp,
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.evaluationStatus).toBe("insufficient_data");
      expect(assessment.evidenceQuality).toBe("insufficient");
      expect(assessment.directionalChange).toBe("inconclusive");
    });
  });

  // 6. Unequal Baseline and Follow-up Samples
  describe("6. Audit D — Unequal Samples & Statistical Disclosures", () => {
    it("identifies unequal cohorts as Unpaired Independent Cohort Mean Comparison", () => {
      const baseline = [
        createObservation({ originalValue: 180, observationTimestamp: "2026-11-01T10:00:00.000Z" }),
        createObservation({ originalValue: 185, observationTimestamp: "2026-11-01T11:00:00.000Z" }),
        createObservation({ originalValue: 175, observationTimestamp: "2026-11-01T12:00:00.000Z" }),
      ];
      const followUp = [
        createObservation({ originalValue: 150, observationTimestamp: "2026-11-15T10:00:00.000Z", periodType: "follow_up" }),
        createObservation({ originalValue: 155, observationTimestamp: "2026-11-15T11:00:00.000Z", periodType: "follow_up" }),
      ];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: createMockIntervention(),
        baselineObservations: baseline,
        followUpObservations: followUp,
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.comparisonMethodology).toContain("Unpaired Independent Cohort Mean Comparison (baseline: N=3, follow-up: N=2)");
      expect(assessment.statisticalInterpretation).toContain("Descriptive cohort comparison only");
      expect(assessment.statisticalInterpretation).toContain("no causal confidence intervals or statistical significance are claimed");
    });
  });

  // 7. Duplicate Observations
  describe("7. Audit D — Duplicate Observation Defense", () => {
    it("detects and flags duplicate telemetry in baseline cohort", () => {
      const baseline = [
        createObservation({
          observationTimestamp: "2026-11-01T10:00:00.000Z",
          providerName: "DPCC_CAAQMS",
          geographicReference: "Anand Vihar Sector 4 (1 km radius)",
        }),
        createObservation({
          observationTimestamp: "2026-11-01T10:00:00.000Z", // DUPLICATE
          providerName: "DPCC_CAAQMS",
          geographicReference: "Anand Vihar Sector 4 (1 km radius)",
        }),
      ];
      const followUp = [
        createObservation({
          observationTimestamp: "2026-11-15T10:00:00.000Z",
          periodType: "follow_up",
        }),
      ];

      const result = OutcomeEvaluationEngine.verifyComparability(baseline, followUp);
      expect(result.isComparable).toBe(false);
      expect(result.reasons.some((r) => r.includes("Duplicate telemetry detected in baseline cohort"))).toBe(true);
    });
  });

  // 8. OpenWeather Ordinal Index Protection (All 25 Transitions)
  describe("8. Audit E — OpenWeather Ordinal Index Protection (Exhaustive 25 Transitions)", () => {
    it("strictly preserves percentageChange === null and computes correct categorical directional change for all 25 transitions (1..5 to 1..5)", () => {
      for (let baseScore = 1; baseScore <= 5; baseScore++) {
        for (let followScore = 1; followScore <= 5; followScore++) {
          const baseline = [
            createObservation({
              pollutant: "aqi_index",
              originalScale: "openweather_index",
              originalUnit: "index_tier",
              originalValue: baseScore,
              methodology: "numerical_atmospheric_model",
              periodType: "baseline",
              observationTimestamp: "2026-11-01T10:00:00.000Z",
            }),
          ];
          const followUp = [
            createObservation({
              pollutant: "aqi_index",
              originalScale: "openweather_index",
              originalUnit: "index_tier",
              originalValue: followScore,
              methodology: "numerical_atmospheric_model",
              periodType: "follow_up",
              observationTimestamp: "2026-11-15T10:00:00.000Z",
            }),
          ];

          const assessment = OutcomeEvaluationEngine.evaluate({
            intervention: createMockIntervention(),
            baselineObservations: baseline,
            followUpObservations: followUp,
            evaluatedBy: "user-rwa-owner",
          });

          // Invariant 1: percentageChange must strictly be null
          expect(assessment.numericalDelta?.percentageChange).toBeNull();
          expect(assessment.numericalDelta?.isOrdinalScale).toBe(true);

          // Invariant 2: absoluteChange is raw difference
          expect(assessment.numericalDelta?.absoluteChange).toBe(followScore - baseScore);

          // Invariant 3: categorical directional change
          if (followScore < baseScore) {
            expect(assessment.evaluationStatus).toBe("observed_improvement");
            expect(assessment.directionalChange).toBe("improved");
          } else if (followScore > baseScore) {
            expect(assessment.evaluationStatus).toBe("observed_worsening");
            expect(assessment.directionalChange).toBe("worsened");
          } else {
            expect(assessment.evaluationStatus).toBe("no_clear_change");
            expect(assessment.directionalChange).toBe("similar");
          }
        }
      }
    });
  });

  // 9. Demo Data Labeling
  describe("9. Audit F — Seeded Benchmark Demo Data Provenance", () => {
    it("explicitly marks seeded benchmark interventions with isDemo === true and [DEMO BENCHMARK] prefix", () => {
      const seeded1 = interventionRepository.getById("intv-anand-vihar-anti-burning");
      expect(seeded1).not.toBeNull();
      expect(seeded1?.isDemo).toBe(true);
      expect(seeded1?.title).toContain("[DEMO BENCHMARK]");
      expect(seeded1?.description).toContain("[ILLUSTRATIVE DEMO BENCHMARK]");

      const seeded2 = interventionRepository.getById("intv-delhi-school-zero-idling");
      expect(seeded2).not.toBeNull();
      expect(seeded2?.isDemo).toBe(true);
      expect(seeded2?.title).toContain("[DEMO BENCHMARK]");
      expect(seeded2?.description).toContain("[ILLUSTRATIVE DEMO BENCHMARK]");
    });

    it("labels seeded observations with [DEMO BENCHMARK] source attribution", () => {
      const obs = observationRepository.getByInterventionId("intv-anand-vihar-anti-burning");
      expect(obs.length).toBeGreaterThanOrEqual(4);
      obs.forEach((o) => {
        expect(o.sourceAttribution).toContain("[DEMO BENCHMARK]");
      });
    });

    it("propagates isDemo flag to intervention outcome assessment", () => {
      const assessment = outcomeAssessmentRepository.getByInterventionId("intv-delhi-school-zero-idling");
      expect(assessment.length).toBeGreaterThanOrEqual(1);
      expect(assessment[0].isDemo).toBe(true);
    });
  });

  // 10. Correction Chain Integrity
  describe("10. Audit G — Evidence Provenance & Correction Chain Immutability", () => {
    it("preserves original observation record immutably and points correction to original", () => {
      const original = observationRepository.record({
        interventionId: "intv-anand-vihar-anti-burning",
        communityId: "comm-anand-vihar",
        periodType: "baseline",
        observationTimestamp: "2026-11-01T08:00:00.000Z",
        geographicReference: "Anand Vihar Sector 4 (1 km radius)",
        providerName: "DPCC_CAAQMS",
        pollutant: "PM2.5",
        originalValue: 175.0,
        originalUnit: "µg/m³",
        originalScale: "raw_concentration",
        methodology: "regulatory_reference_station",
        sourceAttribution: "DPCC Feed",
        recordedBy: "user-rwa-owner",
      });

      const correction = observationRepository.correct({
        originalRecordId: original.id,
        newValue: 185.0,
        correctionReason: "Recalibrated baseline telemetry after laboratory verification",
        actingUserId: "user-rwa-owner",
      });

      expect(correction.isCorrection).toBe(true);
      expect(correction.originalRecordId).toBe(original.id);
      expect(correction.correctionReason).toBe("Recalibrated baseline telemetry after laboratory verification");
      expect(correction.originalValue).toBe(185.0);

      // Verify original record remains intact and unmutated
      const reloadedOriginal = observationRepository.getById(original.id);
      expect(reloadedOriginal).not.toBeNull();
      expect(reloadedOriginal?.originalValue).toBe(175.0);
      expect(reloadedOriginal?.isCorrection).toBe(false);
    });
  });

  // 11. Historical Assessment Integrity
  describe("11. Audit G — Historical Assessment Snapshot Immutability", () => {
    it("creates independent historical snapshots without overwriting past evaluations", () => {
      const intv = interventionRepository.create({
        id: "intv-audit-snapshot-test",
        campaignId: "camp-delhi-anti-burning-2026",
        communityId: "comm-anand-vihar",
        title: "Snapshot Integrity Test Intervention",
        description: "Testing historical evaluation snapshots",
        category: "pollution_awareness_activities",
        environmentalObjective: "Testing snapshot persistence",
        geographicScope: "Sector 4",
        plannedStartDate: "2026-11-01",
        plannedEndDate: "2026-11-30",
        expectedOutcomeIndicators: ["pm25"],
        createdBy: "user-rwa-owner",
      });

      const assessment1 = OutcomeEvaluationEngine.evaluate({
        intervention: intv,
        baselineObservations: [createObservation({ interventionId: intv.id, originalValue: 180, observationTimestamp: "2026-11-01T10:00:00.000Z" })],
        followUpObservations: [createObservation({ interventionId: intv.id, originalValue: 140, periodType: "follow_up", observationTimestamp: "2026-11-15T10:00:00.000Z" })],
        evaluatedBy: "user-rwa-owner",
      });
      outcomeAssessmentRepository.create(assessment1);

      const assessment2 = OutcomeEvaluationEngine.evaluate({
        intervention: intv,
        baselineObservations: [
          createObservation({ interventionId: intv.id, originalValue: 180, observationTimestamp: "2026-11-01T10:00:00.000Z" }),
          createObservation({ interventionId: intv.id, originalValue: 185, observationTimestamp: "2026-11-01T11:00:00.000Z" }),
        ],
        followUpObservations: [createObservation({ interventionId: intv.id, originalValue: 135, periodType: "follow_up", observationTimestamp: "2026-11-15T10:00:00.000Z" })],
        evaluatedBy: "user-rwa-owner",
      });
      outcomeAssessmentRepository.create(assessment2);

      const history = outcomeAssessmentRepository.getByInterventionId(intv.id);
      expect(history.length).toBe(2);
      expect(history[0].id).not.toBe(history[1].id);
      expect(history[0].baselineObservationIds.length).not.toBe(history[1].baselineObservationIds.length);
    });
  });
});
