import {
  PredictiveForecast,
  PredictiveRiskAssessment,
  PredictiveRiskClassification,
  DeteriorationRisk,
  TrendAnalysisResult,
} from "@/types/predictive";

export const RISK_METHODOLOGY_NAME = "Application-Defined Air Quality Risk Matrix v1.0";

export const STATUTORY_PRECAUTION_DISCLOSURE =
  "Application-defined predictive risk heuristic. This assessment does not represent statutory CPCB or state pollution control board emergency declarations, official GRAP enforcement stages, or clinical medical diagnoses. Official government health advisories and statutory orders take precedence at all times.";

/**
 * PredictiveRiskEngine
 *
 * Evaluates current observations, historical trends, and near-term projections
 * to synthesize an actionable risk posture with explicit uncertainty disclosures.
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
    ];

    // Current condition description
    let currentDesc = "No current real-time telemetry available.";
    if (currentObservedValue != null) {
      currentDesc = `Current observed concentration is ${currentObservedValue.toFixed(1)} ${currentObservedUnit}.`;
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
        riskClassification: "indeterminate",
        currentObservedCondition: currentDesc,
        historicalTrendSummary: trendSummary,
        projectedConditionSummary: "Projected conditions cannot be calculated due to insufficient empirical evidence.",
        potentialDeteriorationRisk: "indeterminate",
        confidenceClassification: "insufficient_evidence",
        methodology: RISK_METHODOLOGY_NAME,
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

    let riskClass: PredictiveRiskClassification = "moderate";
    let deterioration: DeteriorationRisk = "possible";
    let explanation = "";

    const projectedSummary = `Projected near-term (${horizon}) concentration is approximately ${predicted.toFixed(1)} ${forecast.unit} (${changePct >= 0 ? "+" : ""}${changePct.toFixed(1)}% delta from baseline).`;

    // PM2.5 / general concentration risk classification
    if (predicted > 120 || (predicted > 90 && forecast.trendClassification === "increasing")) {
      riskClass = "critical";
      deterioration = changePct > 10 ? "imminent" : "likely";
      explanation = `Projected concentrations (${predicted.toFixed(1)} ${forecast.unit}) exceed the severe threshold, indicating high probability of hazardous exposure during the ${horizon} window.`;
    } else if (predicted > 60 || (predicted > 45 && forecast.trendClassification === "increasing")) {
      riskClass = "high";
      deterioration = changePct > 5 ? "likely" : "possible";
      explanation = `Projected concentrations (${predicted.toFixed(1)} ${forecast.unit}) fall in the elevated/poor tier with an ongoing '${forecast.trendClassification}' trajectory.`;
    } else if (predicted > 30) {
      riskClass = "moderate";
      deterioration = forecast.trendClassification === "increasing" ? "possible" : "unlikely";
      explanation = `Projected concentrations (${predicted.toFixed(1)} ${forecast.unit}) remain in the moderate range with manageable exposure risk.`;
    } else {
      riskClass = "low";
      deterioration = "unlikely";
      explanation = `Projected concentrations (${predicted.toFixed(1)} ${forecast.unit}) remain in the clean/satisfactory tier.`;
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
      riskClassification: riskClass,
      currentObservedCondition: currentDesc,
      historicalTrendSummary: trendSummary,
      projectedConditionSummary: projectedSummary,
      potentialDeteriorationRisk: deterioration,
      confidenceClassification: forecast.confidenceClassification,
      methodology: RISK_METHODOLOGY_NAME,
      explanation,
      limitations,
      isDemo: forecast.isDemo,
      assessedBy,
      createdAt: nowIso,
    };
  }
}
