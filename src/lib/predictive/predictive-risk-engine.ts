import {
  PredictiveForecast,
  PredictiveRiskAssessment,
  PredictiveRiskClassification,
  DeteriorationRisk,
  TrendAnalysisResult,
} from "@/types/predictive";
import {
  classifyCPCBPM25Concentration,
  classifyUSEPAPM25Concentration,
  CPCB_BENCHMARK_CITATION,
  US_EPA_BENCHMARK_CITATION,
} from "./benchmark-registry";

export const RISK_METHODOLOGY_NAME = "Application-Defined Air Quality Risk Matrix v1.0.1";

export const STATUTORY_PRECAUTION_DISCLOSURE =
  "Application-defined predictive risk heuristic. This assessment does not represent statutory CPCB or state pollution control board emergency declarations, official GRAP enforcement stages, or clinical medical diagnoses. Official government health advisories and statutory orders take precedence at all times.";

export const SINGLE_POLLUTANT_SUBINDEX_DISCLAIMER =
  "Evaluates PM2.5 concentration against CPCB 2014 24-hr sub-index breakpoints. This evaluates a single pollutant sub-index and does NOT constitute the official composite CPCB AQI (which requires monitoring of at least 3 criteria pollutants including PM2.5 or PM10).";

/**
 * PredictiveRiskEngine (Level 10.0.1 Audited)
 *
 * Evaluates current observations, historical trends, and near-term projections
 * to synthesize an actionable risk posture with explicit uncertainty disclosures.
 * Formally integrates CPCB 2014 6-tier sub-index breakpoints and US EPA 2018 standards.
 */
export class PredictiveRiskEngine {
  public static assessRisk(params: {
    forecast: PredictiveForecast | null;
    trend: TrendAnalysisResult;
    currentObservedValue: number | null;
    currentObservedUnit?: string;
    locationId: string;
    geographicReference: string;
    assessedBy?: string;
  }): PredictiveRiskAssessment {
    const {
      forecast,
      trend,
      currentObservedValue,
      currentObservedUnit = "µg/m³",
      locationId,
      geographicReference,
      assessedBy = "system",
    } = params;

    const id = `risk-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const nowIso = new Date().toISOString();
    const horizon = forecast?.predictionHorizon || "6h";
    const targetTimestamp = forecast?.targetTimestamp || nowIso;

    const limitations: string[] = [
      STATUTORY_PRECAUTION_DISCLOSURE,
      SINGLE_POLLUTANT_SUBINDEX_DISCLAIMER,
    ];

    // Current condition description & benchmark categorization
    let currentDesc = "No current real-time telemetry available.";
    let observedCPCBLabel: string | undefined;
    let observedEPALabel: string | undefined;

    if (currentObservedValue != null) {
      const cpcb = classifyCPCBPM25Concentration(currentObservedValue);
      const epa = classifyUSEPAPM25Concentration(currentObservedValue);
      observedCPCBLabel = cpcb.categoryLabel;
      observedEPALabel = epa.categoryLabel;
      currentDesc = `Current observed PM2.5 is ${currentObservedValue.toFixed(1)} ${currentObservedUnit} (CPCB PM2.5 Sub-index Tier: ${cpcb.categoryLabel} [${cpcb.breakpointRange}]; US EPA: ${epa.categoryLabel} [${epa.breakpointRange}]).`;
    }

    // Trend summary
    const trendSummary = `Observed trend across past ${trend.timeWindowHours}h is classified as '${trend.trend}' (net relative change: ${trend.relativeChangePercent != null ? trend.relativeChangePercent.toFixed(1) + "%" : "N/A"}).`;

    // If forecast is missing or ineligible: indeterminate risk
    if (!forecast || !forecast.isEligible || forecast.predictedValue == null) {
      limitations.push(
        "Risk classification is marked indeterminate because observational coverage or data quality is insufficient to support a projected outcome."
      );

      return {
        id,
        forecastId: forecast?.id || null,
        locationId,
        geographicReference,
        assessmentTimestamp: nowIso,
        targetHorizon: horizon,
        targetTimestamp,
        observedAveragingPeriod: "1h_instantaneous",
        projectedAveragingPeriod: `${horizon}_point_projection`,
        cpcbAveragingEligibility: {
          isEligible: false,
          status: "ineligible_short_term",
          explanation:
            "CPCB 2014 NAQI PM2.5 breakpoints require 24-hour average concentrations. Instantaneous or short-term point estimates cannot be certified as official CPCB 24-hour sub-indices.",
        },
        riskClassification: "indeterminate",
        currentObservedCondition: currentDesc,
        observedCPCBPM25Category: observedCPCBLabel,
        observedUSEPAPM25Category: observedEPALabel,
        historicalTrendSummary: trendSummary,
        projectedConditionSummary: "Projected conditions cannot be calculated due to insufficient empirical evidence.",
        projectedCPCBPM25Category: undefined,
        projectedUSEPAPM25Category: undefined,
        potentialDeteriorationRisk: "indeterminate",
        confidenceClassification: "insufficient_evidence",
        methodology: RISK_METHODOLOGY_NAME,
        benchmarkCitation: `${CPCB_BENCHMARK_CITATION.source} (${CPCB_BENCHMARK_CITATION.versionOrYear}) & ${US_EPA_BENCHMARK_CITATION.source} (${US_EPA_BENCHMARK_CITATION.versionOrYear})`,
        singlePollutantDisclaimer: SINGLE_POLLUTANT_SUBINDEX_DISCLAIMER,
        explanation: "Risk evaluation cannot be reliably concluded without verified baseline trend and eligible near-term projections.",
        limitations,
        isDemo: forecast?.isDemo || false,
        assessedBy,
        createdAt: nowIso,
      };
    }

    // Forecast is eligible
    const predicted = forecast.predictedValue;
    const baseline = forecast.baselineValue || currentObservedValue || 0;
    const changePct = forecast.predictedChangePercent || 0;

    const projCPCB = classifyCPCBPM25Concentration(predicted);
    const projEPA = classifyUSEPAPM25Concentration(predicted);

    let riskClass: PredictiveRiskClassification = "moderate";
    let deterioration: DeteriorationRisk = "possible";
    let explanation = "";

    const projectedSummary = `Projected near-term (${horizon}) PM2.5 is approximately ${predicted.toFixed(1)} ${forecast.unit} (${changePct >= 0 ? "+" : ""}${changePct.toFixed(1)}% delta from baseline). CPCB Sub-Index Tier: ${projCPCB.categoryLabel} [${projCPCB.breakpointRange}]; US EPA Tier: ${projEPA.categoryLabel} [${projEPA.breakpointRange}].`;

    // Map into application-defined risk classification aligned with CPCB breakpoints:
    // CPCB tiers: Good (0-30), Satisfactory (31-60), Moderate (61-90), Poor (91-120), Very Poor (121-250), Severe (>250)
    if (projCPCB.category === "severe" || (projCPCB.category === "very_poor" && forecast.trendClassification === "increasing")) {
      riskClass = "critical";
      deterioration = changePct > 10 ? "imminent" : "likely";
      explanation = `Projected concentrations (${predicted.toFixed(1)} ${forecast.unit}) reach the CPCB ${projCPCB.categoryLabel} tier (${projCPCB.breakpointRange}) and exceed the severe threshold, indicating hazardous exposure conditions during the ${horizon} window.`;
    } else if (projCPCB.category === "very_poor" || (projCPCB.category === "poor" && forecast.trendClassification === "increasing")) {
      riskClass = "high";
      deterioration = changePct > 5 ? "likely" : "possible";
      explanation = `Projected concentrations (${predicted.toFixed(1)} ${forecast.unit}) fall in the CPCB ${projCPCB.categoryLabel} tier (${projCPCB.breakpointRange}) with an ongoing '${forecast.trendClassification}' trajectory.`;
    } else if (projCPCB.category === "poor" || projCPCB.category === "moderate") {
      riskClass = "moderate";
      deterioration = forecast.trendClassification === "increasing" ? "possible" : "unlikely";
      explanation = `Projected concentrations (${predicted.toFixed(1)} ${forecast.unit}) fall in the CPCB ${projCPCB.categoryLabel} tier (${projCPCB.breakpointRange}) with manageable exposure risk.`;
    } else {
      // Good or Satisfactory (<= 60 µg/m³)
      riskClass = "low";
      deterioration = "unlikely";
      explanation = `Projected concentrations (${predicted.toFixed(1)} ${forecast.unit}) remain in the CPCB ${projCPCB.categoryLabel} tier (${projCPCB.breakpointRange}).`;
    }

    // Volatility override for deterioration risk
    if (forecast.trendClassification === "volatile") {
      deterioration = "possible";
      explanation += ` High observational variance and directional fluctuations increase uncertainty in projected trajectory.`;
    }

    limitations.push(...forecast.limitations);

    return {
      id,
      forecastId: forecast.id,
      locationId,
      geographicReference,
      assessmentTimestamp: nowIso,
      targetHorizon: horizon,
      targetTimestamp,
      observedAveragingPeriod: "1h_instantaneous",
      projectedAveragingPeriod: `${horizon}_point_projection`,
      cpcbAveragingEligibility: {
        isEligible: false,
        status: "ineligible_short_term",
        explanation:
          `CPCB 2014 NAQI PM2.5 breakpoints require 24-hour average concentrations. Instantaneous or short-term point projections (${horizon}) cannot be certified as official CPCB 24-hour sub-indices.`,
      },
      riskClassification: riskClass,
      currentObservedCondition: currentDesc,
      observedCPCBPM25Category: observedCPCBLabel,
      observedUSEPAPM25Category: observedEPALabel,
      historicalTrendSummary: trendSummary,
      projectedConditionSummary: projectedSummary,
      projectedCPCBPM25Category: projCPCB.categoryLabel,
      projectedUSEPAPM25Category: projEPA.categoryLabel,
      potentialDeteriorationRisk: deterioration,
      confidenceClassification: forecast.confidenceClassification,
      methodology: RISK_METHODOLOGY_NAME,
      benchmarkCitation: `${CPCB_BENCHMARK_CITATION.source} (${CPCB_BENCHMARK_CITATION.versionOrYear}) & ${US_EPA_BENCHMARK_CITATION.source} (${US_EPA_BENCHMARK_CITATION.versionOrYear})`,
      singlePollutantDisclaimer: SINGLE_POLLUTANT_SUBINDEX_DISCLAIMER,
      explanation,
      limitations,
      isDemo: forecast.isDemo,
      assessedBy,
      createdAt: nowIso,
    };
  }
}
