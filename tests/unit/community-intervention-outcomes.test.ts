import { describe, it, expect } from "vitest";
import { OutcomeEvaluationEngine } from "@/lib/community/outcome-evaluation-engine";
import { InterventionRecommendationEngine } from "@/lib/community/intervention-recommendations";
import {
  CommunityIntervention,
  EnvironmentalObservation,
} from "@/types/community-intervention";

describe("Level 9.0: Deterministic Outcome Evaluation Engine (Unit Tests)", () => {
  const mockIntervention: CommunityIntervention = {
    id: "intv-test-1",
    campaignId: "camp-test-1",
    communityId: "comm-anand-vihar",
    title: "Anti-Open-Burning Night Patrols",
    description: "Nightly patrols around residential periphery.",
    category: "pollution_awareness_activities",
    environmentalObjective: "Mitigate nocturnal particulate spikes.",
    geographicScope: "Anand Vihar Sector 4 (1 km radius)",
    plannedStartDate: "2026-11-01",
    plannedEndDate: "2026-11-30",
    actualStartDate: "2026-11-01",
    actualEndDate: null,
    status: "active",
    expectedOutcomeIndicators: ["pm25_concentration"],
    createdBy: "user-rwa-owner",
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
  };

  const createObservation = (
    overrides: Partial<EnvironmentalObservation>
  ): EnvironmentalObservation => ({
    id: `obs-${Math.random().toString(36).substring(2, 7)}`,
    interventionId: "intv-test-1",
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

  describe("1. Strict Comparability Guardrails", () => {
    it("fails comparability when baseline and follow-up measure different pollutants", () => {
      const baseline = [createObservation({ pollutant: "PM2.5", periodType: "baseline" })];
      const followUp = [createObservation({ pollutant: "PM10", periodType: "post_intervention" })];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: baseline,
        followUpObservations: followUp,
        comparisonMethodology: "direct_comparison",
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.isComparable).toBe(false);
      expect(assessment.evaluationStatus).toBe("non_comparable");
      expect(assessment.directionalChange).toBe("inconclusive");
      expect(assessment.comparabilityReasons.some((r) => r.includes("Pollutant mismatch"))).toBe(true);
    });

    it("fails comparability when scales differ (raw concentration vs OpenWeather ordinal index)", () => {
      const baseline = [
        createObservation({
          pollutant: "PM2.5",
          originalScale: "raw_concentration",
          originalUnit: "µg/m³",
          periodType: "baseline",
        }),
      ];
      const followUp = [
        createObservation({
          pollutant: "PM2.5",
          originalScale: "openweather_index",
          originalUnit: "index_tier",
          originalValue: 4,
          periodType: "post_intervention",
        }),
      ];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: baseline,
        followUpObservations: followUp,
        comparisonMethodology: "direct_comparison",
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.isComparable).toBe(false);
      expect(assessment.evaluationStatus).toBe("non_comparable");
      expect(assessment.comparabilityReasons.some((r) => r.includes("Scale mismatch"))).toBe(true);
    });

    it("fails comparability when measurement units differ", () => {
      const baseline = [createObservation({ originalUnit: "µg/m³", periodType: "baseline" })];
      const followUp = [createObservation({ originalUnit: "ppm", periodType: "post_intervention" })];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: baseline,
        followUpObservations: followUp,
        comparisonMethodology: "direct_comparison",
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.isComparable).toBe(false);
      expect(assessment.evaluationStatus).toBe("non_comparable");
      expect(assessment.comparabilityReasons.some((r) => r.includes("Unit mismatch"))).toBe(true);
    });

    it("fails comparability when methodologies differ (regulatory vs indicative sensor)", () => {
      const baseline = [
        createObservation({
          methodology: "regulatory_reference_station",
          periodType: "baseline",
        }),
      ];
      const followUp = [
        createObservation({
          methodology: "indicative_low_cost_sensor",
          periodType: "post_intervention",
        }),
      ];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: baseline,
        followUpObservations: followUp,
        comparisonMethodology: "direct_comparison",
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.isComparable).toBe(false);
      expect(assessment.evaluationStatus).toBe("non_comparable");
      expect(assessment.comparabilityReasons.some((r) => r.includes("Methodology mismatch"))).toBe(true);
    });

    it("fails comparability when follow-up timestamps precede baseline timestamps", () => {
      const baseline = [
        createObservation({
          periodType: "baseline",
          observationTimestamp: "2026-11-20T10:00:00.000Z",
        }),
      ];
      const followUp = [
        createObservation({
          periodType: "post_intervention",
          observationTimestamp: "2026-11-10T10:00:00.000Z", // Earlier than baseline
        }),
      ];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: baseline,
        followUpObservations: followUp,
        comparisonMethodology: "direct_comparison",
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.isComparable).toBe(false);
      expect(assessment.evaluationStatus).toBe("non_comparable");
      expect(assessment.comparabilityReasons.some((r) => r.includes("Chronological sequence violation"))).toBe(true);
    });
  });

  describe("2. Continuous Scale (µg/m³) Delta Calculations", () => {
    it("correctly identifies observed improvement when concentration drops by >5%", () => {
      const baseline = [
        createObservation({ originalValue: 180, periodType: "baseline", observationTimestamp: "2026-11-01T10:00:00.000Z" }),
        createObservation({ originalValue: 180, periodType: "baseline", observationTimestamp: "2026-11-02T10:00:00.000Z" }),
      ];
      const followUp = [
        createObservation({ originalValue: 126, periodType: "post_intervention", observationTimestamp: "2026-11-15T10:00:00.000Z" }),
        createObservation({ originalValue: 126, periodType: "post_intervention", observationTimestamp: "2026-11-16T10:00:00.000Z" }),
      ];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: baseline,
        followUpObservations: followUp,
        comparisonMethodology: "period_averaging",
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.isComparable).toBe(true);
      expect(assessment.evaluationStatus).toBe("observed_improvement");
      expect(assessment.directionalChange).toBe("improved");
      expect(assessment.numericalDelta).not.toBeNull();
      expect(assessment.numericalDelta?.absoluteChange).toBeCloseTo(-54, 1);
      expect(assessment.numericalDelta?.percentageChange).toBeCloseTo(-30.0, 1);
      expect(assessment.numericalDelta?.isOrdinalScale).toBe(false);
    });

    it("correctly identifies observed worsening when concentration rises by >5%", () => {
      const baseline = [
        createObservation({ originalValue: 100, periodType: "baseline", observationTimestamp: "2026-11-01T10:00:00.000Z" }),
      ];
      const followUp = [
        createObservation({ originalValue: 125, periodType: "post_intervention", observationTimestamp: "2026-11-10T10:00:00.000Z" }),
      ];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: baseline,
        followUpObservations: followUp,
        comparisonMethodology: "direct_comparison",
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.isComparable).toBe(true);
      expect(assessment.evaluationStatus).toBe("observed_worsening");
      expect(assessment.directionalChange).toBe("worsened");
      expect(assessment.numericalDelta?.percentageChange).toBeCloseTo(25.0, 1);
    });

    it("flags no_clear_change when concentration shift is within the ±5.0% meteorological noise buffer", () => {
      const baseline = [
        createObservation({ originalValue: 100, periodType: "baseline", observationTimestamp: "2026-11-01T10:00:00.000Z" }),
      ];
      const followUp = [
        createObservation({ originalValue: 103, periodType: "post_intervention", observationTimestamp: "2026-11-10T10:00:00.000Z" }),
      ];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: baseline,
        followUpObservations: followUp,
        comparisonMethodology: "direct_comparison",
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.isComparable).toBe(true);
      expect(assessment.evaluationStatus).toBe("no_clear_change");
      expect(assessment.directionalChange).toBe("similar");
      expect(assessment.numericalDelta?.percentageChange).toBeCloseTo(3.0, 1);
    });
  });

  describe("3. OpenWeather Ordinal 1–5 Index Handling (Prohibiting Percentage Deltas)", () => {
    it("evaluates OpenWeather ordinal tier change directionally without computing percentage delta", () => {
      const baseline = [
        createObservation({
          pollutant: "AQI_INDEX",
          originalValue: 4, // "Poor"
          originalUnit: "index_tier",
          originalScale: "openweather_index",
          methodology: "numerical_atmospheric_model",
          periodType: "baseline",
          observationTimestamp: "2026-11-01T10:00:00.000Z",
        }),
      ];
      const followUp = [
        createObservation({
          pollutant: "AQI_INDEX",
          originalValue: 3, // "Moderate"
          originalUnit: "index_tier",
          originalScale: "openweather_index",
          methodology: "numerical_atmospheric_model",
          periodType: "post_intervention",
          observationTimestamp: "2026-11-10T10:00:00.000Z",
        }),
      ];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: baseline,
        followUpObservations: followUp,
        comparisonMethodology: "ordinal_tier_comparison",
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.isComparable).toBe(true);
      expect(assessment.evaluationStatus).toBe("observed_improvement");
      expect(assessment.directionalChange).toBe("improved");
      expect(assessment.numericalDelta?.isOrdinalScale).toBe(true);
      // STRICT RULE: percentageChange MUST be null for ordinal 1-5 index
      expect(assessment.numericalDelta?.percentageChange).toBeNull();
      expect(assessment.numericalDelta?.absoluteChange).toBe(-1);
    });

    it("evaluates OpenWeather ordinal worsening directionally with suppressed percentage delta", () => {
      const baseline = [
        createObservation({
          pollutant: "AQI_INDEX",
          originalValue: 2,
          originalUnit: "index_tier",
          originalScale: "openweather_index",
          methodology: "numerical_atmospheric_model",
          periodType: "baseline",
          observationTimestamp: "2026-11-01T10:00:00.000Z",
        }),
      ];
      const followUp = [
        createObservation({
          pollutant: "AQI_INDEX",
          originalValue: 4,
          originalUnit: "index_tier",
          originalScale: "openweather_index",
          methodology: "numerical_atmospheric_model",
          periodType: "post_intervention",
          observationTimestamp: "2026-11-10T10:00:00.000Z",
        }),
      ];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: baseline,
        followUpObservations: followUp,
        comparisonMethodology: "ordinal_tier_comparison",
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.isComparable).toBe(true);
      expect(assessment.evaluationStatus).toBe("observed_worsening");
      expect(assessment.directionalChange).toBe("worsened");
      expect(assessment.numericalDelta?.percentageChange).toBeNull();
      expect(assessment.numericalDelta?.absoluteChange).toBe(2);
    });
  });

  describe("4. Missing Data & Insufficient Telemetry Handling", () => {
    it("returns insufficient_data when zero baseline observations are provided", () => {
      const followUp = [
        createObservation({ originalValue: 120, periodType: "post_intervention" }),
      ];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: [],
        followUpObservations: followUp,
        comparisonMethodology: "direct_comparison",
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.isComparable).toBe(false);
      expect(assessment.evaluationStatus).toBe("insufficient_data");
      expect(assessment.directionalChange).toBe("inconclusive");
      expect(assessment.evidenceQuality).toBe("insufficient");
      expect(assessment.missingDataExplanation).toContain("Zero baseline observations");
    });

    it("returns insufficient_data when zero follow-up observations are provided", () => {
      const baseline = [
        createObservation({ originalValue: 180, periodType: "baseline" }),
      ];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: baseline,
        followUpObservations: [],
        comparisonMethodology: "direct_comparison",
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.isComparable).toBe(false);
      expect(assessment.evaluationStatus).toBe("insufficient_data");
      expect(assessment.evidenceQuality).toBe("insufficient");
      expect(assessment.missingDataExplanation).toContain("Zero follow-up observations");
    });
  });

  describe("5. Mandatory Scientific Non-Causality & Confounder Disclosures", () => {
    it("always includes a non-causality disclaimer and identifies atmospheric confounders", () => {
      const baseline = [createObservation({ periodType: "baseline", observationTimestamp: "2026-11-01T10:00:00.000Z" })];
      const followUp = [createObservation({ originalValue: 120, periodType: "post_intervention", observationTimestamp: "2026-11-10T10:00:00.000Z" })];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: baseline,
        followUpObservations: followUp,
        comparisonMethodology: "direct_comparison",
        evaluatedBy: "user-rwa-owner",
      });

      expect(assessment.causalityDisclaimer).toBeDefined();
      expect(assessment.causalityDisclaimer.length).toBeGreaterThan(50);
      expect(assessment.causalityDisclaimer.toLowerCase()).toContain("causality");
      expect(assessment.causalityDisclaimer.toLowerCase()).toContain("meteorological");

      expect(assessment.confoundingFactors).toBeDefined();
      expect(assessment.confoundingFactors.length).toBeGreaterThanOrEqual(3);
      expect(assessment.confoundingFactors.some((c) => c.toLowerCase().includes("inversion"))).toBe(true);
    });
  });

  describe("6. Evidence-Based Community Recommendations", () => {
    it("generates deterministic recommendations for observed improvement", () => {
      const baseline = [createObservation({ originalValue: 180, periodType: "baseline", observationTimestamp: "2026-11-01T10:00:00.000Z" })];
      const followUp = [createObservation({ originalValue: 120, periodType: "post_intervention", observationTimestamp: "2026-11-10T10:00:00.000Z" })];

      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: baseline,
        followUpObservations: followUp,
        comparisonMethodology: "direct_comparison",
        evaluatedBy: "user-rwa-owner",
      });

      const recommendation = InterventionRecommendationEngine.generateRecommendation(
        mockIntervention,
        assessment
      );

      expect(recommendation).toBeDefined();
      expect(recommendation.headline).toContain("Sustain and Consolidate");
      expect(recommendation.actionItems.length).toBeGreaterThanOrEqual(3);
      expect(recommendation.scientificCaution).toContain("Advisory Notice");
      expect(recommendation.scientificCaution).toContain("not establish certified intervention causation");
    });

    it("generates structured recommendations for insufficient data", () => {
      const assessment = OutcomeEvaluationEngine.evaluate({
        intervention: mockIntervention,
        baselineObservations: [],
        followUpObservations: [],
        comparisonMethodology: "direct_comparison",
        evaluatedBy: "user-rwa-owner",
      });

      const recommendation = InterventionRecommendationEngine.generateRecommendation(
        mockIntervention,
        assessment
      );

      expect(recommendation.headline).toContain("Establish Structured Baseline");
      expect(recommendation.actionItems.some((item) => item.includes("Record baseline measurements"))).toBe(true);
    });
  });
});
