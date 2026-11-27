import {
  CommunityIntervention,
  EnvironmentalObservation,
  InterventionOutcomeAssessment,
  ComparabilityCheckResult,
  ObservationSummary,
  NumericalDelta,
  EvaluationStatus,
  DirectionalChange,
  EvidenceQuality,
  APPLICATION_DEFINED_CHANGE_TOLERANCE_PERCENT,
  TOLERANCE_INTERPRETATION_DISCLOSURE,
} from "@/types/community-intervention";

export { APPLICATION_DEFINED_CHANGE_TOLERANCE_PERCENT, TOLERANCE_INTERPRETATION_DISCLOSURE };

export const CAUSALITY_DISCLAIMER =
  "CRITICAL NON-CAUSALITY NOTICE: Observed environmental changes cannot independently establish that the community intervention caused those changes. Ambient air quality in urban airsheds is dominated by regional meteorological conditions, atmospheric boundary-layer dynamics, and transboundary emission transport. BreatheWiseAI evaluates observed temporal correlations and evidence quality only; it does not claim intervention causality.";

export const STANDARD_CONFOUNDING_FACTORS = [
  "Atmospheric boundary-layer compression and seasonal nocturnal thermal inversion trapping particulates.",
  "Regional transboundary biomass and agricultural residue burning transport across the NCR airshed.",
  "Surface wind velocity and direction shifts altering localized dispersion and ventilation rates.",
  "Urban arterial traffic diversions, construction dust suppression, or unrelated municipal policy measures.",
  "Ambient relative humidity variations inducing hygroscopic growth in optical particle counter sensors.",
];

export class OutcomeEvaluationEngine {
  public static evaluate(params: {
    intervention?: CommunityIntervention;
    interventionId?: string;
    communityId?: string;
    baselineObservations: EnvironmentalObservation[];
    followUpObservations: EnvironmentalObservation[];
    comparisonMethodology?: string;
    evaluatedBy: string;
  }): InterventionOutcomeAssessment {
    return outcomeEvaluationEngine.evaluate(params);
  }

  public static verifyComparability(
    baseline: EnvironmentalObservation[],
    followUp: EnvironmentalObservation[]
  ): ComparabilityCheckResult {
    return outcomeEvaluationEngine.verifyComparability(baseline, followUp);
  }

  /**
   * Evaluates comparability between baseline and follow-up observation cohorts.
   */
  public verifyComparability(
    baseline: EnvironmentalObservation[],
    followUp: EnvironmentalObservation[]
  ): ComparabilityCheckResult {
    const reasons: string[] = [];

    if (baseline.length === 0) {
      return {
        isComparable: false,
        reasons: ["Missing baseline observations: At least one baseline measurement is required for comparison."],
      };
    }

    if (followUp.length === 0) {
      return {
        isComparable: false,
        reasons: ["Missing follow-up observations: At least one follow-up measurement is required for comparison."],
      };
    }

    // 1. Telemetry Validity Check (Negative or Non-Finite Values)
    const invalidTelemetry = [...baseline, ...followUp].filter(
      (obs) => !Number.isFinite(obs.originalValue) || obs.originalValue < 0 || isNaN(obs.originalValue)
    );
    if (invalidTelemetry.length > 0) {
      reasons.push("Invalid telemetry data: Observation contains non-finite or negative concentration values.");
    }

    // 2. Check Period Types
    const invalidBaseline = baseline.filter((b) => b.periodType !== "baseline");
    if (invalidBaseline.length > 0) {
      reasons.push("Baseline cohort contains observations not flagged with 'baseline' period type.");
    }

    const invalidFollowUp = followUp.filter(
      (f) => f.periodType !== "follow_up" && f.periodType !== "post_intervention" && f.periodType !== "during_intervention"
    );
    if (invalidFollowUp.length > 0) {
      reasons.push("Follow-up cohort contains observations not flagged with 'follow_up', 'during_intervention', or 'post_intervention' period type.");
    }

    // Data Freshness Check
    const staleObservations = [...baseline, ...followUp].filter((obs) => obs.dataFreshness === "stale");
    if (staleObservations.length > 0) {
      reasons.push("Data freshness violation: Stale or expired telemetry detected in observation cohort. Stale observations cannot be used for outcome evaluation.");
    }

    // 3. Indicator / Pollutant Check
    const basePollutants = new Set(baseline.map((b) => b.pollutant.toLowerCase().trim()));
    const followPollutants = new Set(followUp.map((f) => f.pollutant.toLowerCase().trim()));

    if (basePollutants.size > 1 || followPollutants.size > 1) {
      reasons.push("Pollutant mismatch: Cohort contains mixed pollutants. Evaluations must be performed per distinct pollutant.");
    }

    const basePollutant = Array.from(basePollutants)[0];
    const followPollutant = Array.from(followPollutants)[0];
    if (basePollutant && followPollutant && basePollutant !== followPollutant) {
      reasons.push(`Pollutant mismatch: Baseline evaluates '${basePollutant}' while follow-up evaluates '${followPollutant}'.`);
    }

    // 4. Measurement Scale Check
    const baseScales = new Set(baseline.map((b) => b.originalScale));
    const followScales = new Set(followUp.map((f) => f.originalScale));

    if (baseScales.size > 1 || followScales.size > 1) {
      reasons.push("Measurement scale mismatch: Cohort contains mixed measurement scales. Scales cannot be mixed within an evaluation.");
    }

    const baseScale = Array.from(baseScales)[0];
    const followScale = Array.from(followScales)[0];

    if (baseScale && followScale && baseScale !== followScale) {
      reasons.push(`Scale mismatch: Baseline uses '${baseScale}' while follow-up uses '${followScale}'. Scales cannot be converted or compared as interchangeable.`);
    }

    // 5. Units Check
    const baseUnits = new Set(baseline.map((b) => b.originalUnit.toLowerCase().trim()));
    const followUnits = new Set(followUp.map((f) => f.originalUnit.toLowerCase().trim()));

    if (baseUnits.size > 1 || followUnits.size > 1) {
      reasons.push("Unit mismatch: Cohort contains mixed measurement units. Telemetry in disparate units cannot be aggregated.");
    }

    const baseUnit = Array.from(baseUnits)[0];
    const followUnit = Array.from(followUnits)[0];

    if (baseUnit && followUnit && baseUnit !== followUnit) {
      reasons.push(`Unit mismatch: Baseline measured in '${baseUnit}' while follow-up measured in '${followUnit}'.`);
    }

    // 6. Methodology & Technology Check (Homogeneity & Compatibility)
    const baseMethodologies = new Set(baseline.map((b) => b.methodology));
    const followMethodologies = new Set(followUp.map((f) => f.methodology));

    if (baseMethodologies.size > 1 || followMethodologies.size > 1) {
      reasons.push("Methodology mismatch: Cohort contains mixed measurement technologies. Regulatory reference monitors cannot be combined into a single cohort mean with indicative sensors or models.");
    }

    const baseMethod = Array.from(baseMethodologies)[0];
    const followMethod = Array.from(followMethodologies)[0];

    if (baseMethod && followMethod && baseMethod !== followMethod) {
      reasons.push(`Methodology mismatch: Baseline evaluated via '${baseMethod}' while follow-up evaluated via '${followMethod}'. Regulatory monitors cannot be compared directly with indicative sensors or numerical models.`);
    }

    // 7. Calibration State Check (Homogeneity & Compatibility)
    const getCalibration = (obs: EnvironmentalObservation): string => {
      if (obs.calibrationState && obs.calibrationState.trim()) {
        return obs.calibrationState.trim().toLowerCase();
      }
      switch (obs.methodology) {
        case "regulatory_reference_station":
          return "regulatory_certified";
        case "indicative_low_cost_sensor":
          return "uncalibrated_indicative";
        case "numerical_atmospheric_model":
          return "model_calibrated";
        case "manual_self_reported":
          return "uncalibrated_indicative";
        default:
          return "uncalibrated_indicative";
      }
    };

    const baseCalibrations = new Set(baseline.map(getCalibration));
    const followCalibrations = new Set(followUp.map(getCalibration));

    if (baseCalibrations.size > 1 || followCalibrations.size > 1) {
      reasons.push("Calibration state mismatch: Cohort contains mixed calibration states. Calibrated and uncalibrated telemetry cannot be aggregated into a single cohort.");
    }

    const baseCalibration = Array.from(baseCalibrations)[0];
    const followCalibration = Array.from(followCalibrations)[0];

    if (baseCalibration && followCalibration && baseCalibration !== followCalibration) {
      reasons.push(`Calibration state mismatch: Baseline uses '${baseCalibration}' while follow-up uses '${followCalibration}'. Telemetry across differing calibration states cannot be compared.`);
    }

    // 8. Averaging Period Check (1-hour vs 24-hour, mixed intervals)
    const baseIntervals = new Set(baseline.map((b) => b.averagingInterval || "unspecified"));
    const followIntervals = new Set(followUp.map((f) => f.averagingInterval || "unspecified"));

    if (baseIntervals.size > 1 || followIntervals.size > 1) {
      reasons.push("Averaging period mismatch: Cohort contains mixed averaging intervals. Telemetry with diverging averaging intervals cannot be aggregated.");
    }

    const baseInterval = Array.from(baseIntervals)[0];
    const followInterval = Array.from(followIntervals)[0];
    if (baseInterval && followInterval && baseInterval !== followInterval) {
      reasons.push(`Averaging period mismatch: Baseline evaluates '${baseInterval}' averaging while follow-up evaluates '${followInterval}'. Different averaging intervals are mathematically non-comparable.`);
    }

    // 9. Duplicate Observation Defense (Same timestamp, provider, location, pollutant, and interval)
    const checkCohortDuplicates = (cohort: EnvironmentalObservation[], cohortName: string) => {
      const seen = new Set<string>();
      for (const obs of cohort) {
        const interval = (obs.averagingInterval || "unspecified").toLowerCase().trim();
        const pollutant = obs.pollutant.toLowerCase().trim();
        const provider = obs.providerName.toLowerCase().trim();
        const geo = obs.geographicReference.toLowerCase().trim();
        const key = `${obs.observationTimestamp}|${provider}|${geo}|${pollutant}|${interval}`;
        if (seen.has(key)) {
          reasons.push(`Duplicate telemetry detected in ${cohortName} cohort: Multiple records share identical timestamp '${obs.observationTimestamp}', provider, location, pollutant '${obs.pollutant}', and averaging interval.`);
          break;
        }
        seen.add(key);
      }
    };
    checkCohortDuplicates(baseline, "baseline");
    checkCohortDuplicates(followUp, "follow-up");

    // 10. Geographic Consistency Check
    const baseGeos = new Set(baseline.map((b) => b.geographicReference.toLowerCase().trim()));
    const followGeos = new Set(followUp.map((f) => f.geographicReference.toLowerCase().trim()));

    if (baseGeos.size > 1 || followGeos.size > 1) {
      reasons.push("Geographic reference mismatch: Cohort contains observations from multiple disparate monitoring locations.");
    }

    const hasMatchingGeo = Array.from(baseGeos).some((bg) => followGeos.has(bg));
    if (!hasMatchingGeo && baseGeos.size > 0 && followGeos.size > 0) {
      reasons.push("Geographic reference mismatch: Baseline and follow-up observations were recorded at disparate monitoring locations.");
    }

    // 11. Chronological Temporal Precedence Check
    const latestBaselineTimestamp = Math.max(...baseline.map((b) => new Date(b.observationTimestamp).getTime()));
    const earliestFollowUpTimestamp = Math.min(...followUp.map((f) => new Date(f.observationTimestamp).getTime()));

    if (latestBaselineTimestamp >= earliestFollowUpTimestamp) {
      reasons.push("Chronological sequence violation: Baseline observation timestamps overlap or follow follow-up timestamps.");
    }

    const isComparable = reasons.length === 0;
    if (isComparable) {
      reasons.push(`Compatible ${basePollutant} observations using matching '${baseScale}' scale, '${baseMethod}' methodology, and '${baseCalibration}' calibration.`);
    }

    return { isComparable, reasons };
  }

  /**
   * Deterministically evaluates the environmental outcome of an intervention.
   */
  public evaluate(params: {
    intervention?: CommunityIntervention;
    interventionId?: string;
    communityId?: string;
    baselineObservations: EnvironmentalObservation[];
    followUpObservations: EnvironmentalObservation[];
    comparisonMethodology?: string;
    evaluatedBy: string;
  }): InterventionOutcomeAssessment {
    const interventionId = params.interventionId || params.intervention?.id || "unknown";
    const communityId = params.communityId || params.intervention?.communityId || "unknown";
    const isDemo = params.intervention?.isDemo || false;
    const { baselineObservations: baseRaw, followUpObservations: followRaw, evaluatedBy, comparisonMethodology } = params;

    // Filter out superseded original records if corrections exist
    const correctedBaseIds = new Set(baseRaw.filter((b) => b.isCorrection && b.originalRecordId).map((b) => b.originalRecordId!));
    const baseline = baseRaw.filter((b) => !correctedBaseIds.has(b.id));

    const correctedFollowIds = new Set(followRaw.filter((f) => f.isCorrection && f.originalRecordId).map((f) => f.originalRecordId!));
    const followUp = followRaw.filter((f) => !correctedFollowIds.has(f.id));

    // 1. Data Availability Check
    if (baseline.length === 0 || followUp.length === 0) {
      const missingReason =
        baseline.length === 0 && followUp.length === 0
          ? "Zero baseline and follow-up observations provided."
          : baseline.length === 0
          ? "Zero baseline observations provided for this intervention."
          : "Zero follow-up observations provided for this intervention.";

      return {
        id: `eval-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        interventionId,
        communityId,
        baselineObservationIds: baseline.map((b) => b.id),
        followUpObservationIds: followUp.map((f) => f.id),
        comparisonMethodology: comparisonMethodology || "Insufficient Evidence Evaluation",
        isComparable: false,
        comparabilityReasons: [missingReason],
        evaluationStatus: "insufficient_data",
        baselineSummary: null,
        followUpSummary: null,
        numericalDelta: null,
        directionalChange: "inconclusive",
        evidenceQuality: "insufficient",
        missingDataExplanation: missingReason,
        confoundingFactors: STANDARD_CONFOUNDING_FACTORS,
        causalityDisclaimer: CAUSALITY_DISCLAIMER,
        changeInterpretationMethodology: "application_defined_change_tolerance",
        changeTolerancePercentage: APPLICATION_DEFINED_CHANGE_TOLERANCE_PERCENT,
        statisticalInterpretation: "Insufficient observation data for descriptive or statistical comparison.",
        isDemo,
        evaluatedBy,
        createdAt: new Date().toISOString(),
      };
    }

    // 2. Comparability Verification
    const comparability = this.verifyComparability(baseline, followUp);
    const baseSummary = this.summarizeCohort(baseline);
    const followSummary = this.summarizeCohort(followUp);

    if (!comparability.isComparable) {
      return {
        id: `eval-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        interventionId,
        communityId,
        baselineObservationIds: baseline.map((b) => b.id),
        followUpObservationIds: followUp.map((f) => f.id),
        comparisonMethodology: comparisonMethodology || "Non-Comparable Measurement Assessment",
        isComparable: false,
        comparabilityReasons: comparability.reasons,
        evaluationStatus: "non_comparable",
        baselineSummary: baseSummary,
        followUpSummary: followSummary,
        numericalDelta: null,
        directionalChange: "inconclusive",
        evidenceQuality: "insufficient",
        missingDataExplanation: `Observations cannot be mathematically evaluated: ${comparability.reasons.join(" ")}`,
        confoundingFactors: STANDARD_CONFOUNDING_FACTORS,
        causalityDisclaimer: CAUSALITY_DISCLAIMER,
        changeInterpretationMethodology: "application_defined_change_tolerance",
        changeTolerancePercentage: APPLICATION_DEFINED_CHANGE_TOLERANCE_PERCENT,
        statisticalInterpretation: "Incompatible telemetry cohorts preclude mathematical or descriptive comparison.",
        isDemo,
        evaluatedBy,
        createdAt: new Date().toISOString(),
      };
    }

    // 3. Mathematical Evaluation
    const scale = baseSummary.scale;
    const isOrdinal = scale === "openweather_index";
    const baseMean = baseSummary.meanValue!;
    const followMean = followSummary.meanValue!;

    let evaluationStatus: EvaluationStatus = "no_clear_change";
    let directionalChange: DirectionalChange = "similar";
    let numericalDelta: NumericalDelta | null = null;

    if (isOrdinal) {
      // Ordinal 1–5 Index: Categorical Directional Comparison ONLY.
      // Strictly PROHIBIT percentage change or treating 1–5 as continuous.
      const rawDelta = followMean - baseMean;
      const roundedDelta = Math.round(rawDelta * 10) / 10;

      if (roundedDelta <= -0.5) {
        evaluationStatus = "observed_improvement";
        directionalChange = "improved";
      } else if (roundedDelta >= 0.5) {
        evaluationStatus = "observed_worsening";
        directionalChange = "worsened";
      } else {
        evaluationStatus = "no_clear_change";
        directionalChange = "similar";
      }

      numericalDelta = {
        absoluteChange: roundedDelta,
        percentageChange: null, // Prohibited for ordinal index
        unit: baseSummary.unit,
        isOrdinalScale: true,
      };
    } else {
      // Continuous Measurement Scale (e.g. PM2.5 in ug/m3, CPCB NAQI 0-500)
      const absChange = Math.round((followMean - baseMean) * 100) / 100;
      const pctChange = baseMean > 0 ? Math.round(((followMean - baseMean) / baseMean) * 10000) / 100 : null;

      // Evaluation criteria for ambient air pollutants:
      // Lower values represent cleaner air / improvement.
      // Margin threshold: APPLICATION_DEFINED_CHANGE_TOLERANCE_PERCENT (±5.0%).
      // This is an application-defined operational tolerance heuristic for descriptive reporting,
      // NOT a scientifically proven boundary filtering out meteorological background noise.
      if (pctChange !== null && pctChange <= -APPLICATION_DEFINED_CHANGE_TOLERANCE_PERCENT) {
        evaluationStatus = "observed_improvement";
        directionalChange = "improved";
      } else if (pctChange !== null && pctChange >= APPLICATION_DEFINED_CHANGE_TOLERANCE_PERCENT) {
        evaluationStatus = "observed_worsening";
        directionalChange = "worsened";
      } else {
        evaluationStatus = "no_clear_change";
        directionalChange = "similar";
      }

      numericalDelta = {
        absoluteChange: absChange,
        percentageChange: pctChange,
        unit: baseSummary.unit,
        isOrdinalScale: false,
      };
    }

    // 4. Evidence Quality Grading & Sample Sufficiency
    let evidenceQuality: EvidenceQuality = "low";
    const sampleSize = baseline.length + followUp.length;
    const isReferenceStation = baseSummary.methodology === "regulatory_reference_station";

    if (baseline.length < 2 || followUp.length < 2) {
      // Insufficient sample depth per period limits evidence grade to low
      evidenceQuality = "low";
    } else if (isReferenceStation && sampleSize >= 4) {
      evidenceQuality = "high";
    } else if (sampleSize >= 4 || isReferenceStation) {
      evidenceQuality = "moderate";
    } else {
      evidenceQuality = "low";
    }

    const defaultComparisonMethodology = isOrdinal
      ? "Categorical Ordinal Directional Comparison (OpenWeather 1–5 Index)"
      : baseline.length !== followUp.length
      ? `Unpaired Independent Cohort Mean Comparison (baseline: N=${baseline.length}, follow-up: N=${followUp.length})`
      : `Paired Cohort Mean Delta Evaluation (${baseSummary.pollutant.toUpperCase()} in ${baseSummary.unit}, N=${baseline.length})`;

    return {
      id: `eval-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      interventionId,
      communityId,
      baselineObservationIds: baseline.map((b) => b.id),
      followUpObservationIds: followUp.map((f) => f.id),
      comparisonMethodology: comparisonMethodology || defaultComparisonMethodology,
      isComparable: true,
      comparabilityReasons: comparability.reasons,
      evaluationStatus,
      baselineSummary: baseSummary,
      followUpSummary: followSummary,
      numericalDelta,
      directionalChange,
      evidenceQuality,
      missingDataExplanation: null,
      confoundingFactors: STANDARD_CONFOUNDING_FACTORS,
      causalityDisclaimer: CAUSALITY_DISCLAIMER,
      changeInterpretationMethodology: "application_defined_change_tolerance",
      changeTolerancePercentage: APPLICATION_DEFINED_CHANGE_TOLERANCE_PERCENT,
      statisticalInterpretation:
        "Descriptive cohort comparison only. Observational air quality telemetry does not satisfy parametric independence assumptions; no causal confidence intervals or statistical significance are claimed.",
      isDemo,
      evaluatedBy,
      createdAt: new Date().toISOString(),
    };
  }

  private summarizeCohort(cohort: EnvironmentalObservation[]): ObservationSummary & { pollutant: string } {
    const values = cohort.map((c) => c.originalValue);
    const sum = values.reduce((acc, v) => acc + v, 0);
    const mean = values.length > 0 ? Math.round((sum / values.length) * 100) / 100 : null;
    const min = values.length > 0 ? Math.min(...values) : null;
    const max = values.length > 0 ? Math.max(...values) : null;

    const timestamps = cohort.map((c) => new Date(c.observationTimestamp).getTime());
    const earliest = timestamps.length > 0 ? new Date(Math.min(...timestamps)).toISOString() : null;
    const latest = timestamps.length > 0 ? new Date(Math.max(...timestamps)).toISOString() : null;

    const sample = cohort[0];
    return {
      count: cohort.length,
      mean: mean,
      meanValue: mean,
      minValue: min,
      maxValue: max,
      unit: sample.originalUnit,
      scale: sample.originalScale,
      methodology: sample.methodology,
      calibrationState: sample.calibrationState || null,
      pollutant: sample.pollutant,
      periodType: sample.periodType,
      earliestTimestamp: earliest,
      latestTimestamp: latest,
    };
  }
}

export const outcomeEvaluationEngine = new OutcomeEvaluationEngine();
