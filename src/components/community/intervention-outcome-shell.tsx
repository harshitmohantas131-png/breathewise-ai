"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CommunityIntervention,
  EnvironmentalObservation,
  InterventionOutcomeAssessment,
  CommunityRecommendation,
  InterventionOverviewStats,
  OutcomeOverviewStats,
} from "@/types/community-intervention";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  HelpCircle,
  Info,
  Layers,
  Leaf,
  MapPin,
  Play,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

const DEMO_PERSONAS = [
  { id: "user-rwa-owner", name: "Priya Sharma (RWA President)", role: "owner", communityId: "comm-anand-vihar" },
  { id: "user-school-admin", name: "Sunil Verma (School Admin)", role: "organizer", communityId: "comm-central-delhi" },
  { id: "user-resident-contributor", name: "Amit Patel (Resident)", role: "contributor", communityId: "comm-anand-vihar" },
  { id: "user-community-viewer", name: "Neha Gupta (Public Resident)", role: "viewer", communityId: "comm-anand-vihar" },
];

export function InterventionOutcomeShell() {
  const [activePersona, setActivePersona] = useState(DEMO_PERSONAS[0]);
  const [interventions, setInterventions] = useState<CommunityIntervention[]>([]);
  const [selectedInterventionId, setSelectedInterventionId] = useState<string>("");
  const [overviewStats, setOverviewStats] = useState<InterventionOverviewStats | null>(null);
  const [outcomeStats, setOutcomeStats] = useState<OutcomeOverviewStats | null>(null);

  const [observations, setObservations] = useState<EnvironmentalObservation[]>([]);
  const [assessment, setAssessment] = useState<InterventionOutcomeAssessment | null>(null);
  const [recommendation, setRecommendation] = useState<CommunityRecommendation | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [evalSuccessNotice, setEvalSuccessNotice] = useState<string | null>(null);

  // Switch demo persona by updating cookie and local state
  const handlePersonaChange = async (personaId: string) => {
    const p = DEMO_PERSONAS.find((x) => x.id === personaId) || DEMO_PERSONAS[0];
    setActivePersona(p);
    try {
      await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: p.id }),
      });
      // Refresh interventions for community
      fetchInterventions(p.communityId);
    } catch (e) {
      console.error("Failed to switch persona:", e);
    }
  };

  const fetchInterventions = useCallback(async (communityId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/community/interventions?communityId=${communityId}`);
      if (!res.ok) {
        throw new Error(`Failed to load interventions: ${res.statusText}`);
      }
      const data = await res.json();
      setInterventions(data.interventions || []);
      setOverviewStats(data.overviewStats || null);

      if (data.interventions && data.interventions.length > 0) {
        setSelectedInterventionId((prev) => {
          const match = data.interventions.find((i: CommunityIntervention) => i.id === prev);
          return match ? match.id : data.interventions[0].id;
        });
      } else {
        setSelectedInterventionId("");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error fetching interventions.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchInterventionDetails = useCallback(async (intvId: string) => {
    if (!intvId) return;
    try {
      // 1. Fetch observations
      const obsRes = await fetch(`/api/community/interventions/${intvId}/observations`);
      if (obsRes.ok) {
        const obsData = await obsRes.json();
        setObservations(obsData.observations || []);
      }

      // 2. Fetch outcomes & recommendations
      const outRes = await fetch(`/api/community/interventions/${intvId}/outcomes`);
      if (outRes.ok) {
        const outData = await outRes.json();
        setAssessment(outData.latestAssessment || null);
        setRecommendation(outData.recommendation || null);
      }
    } catch (err) {
      console.error("Error fetching intervention details:", err);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchInterventions(activePersona.communityId);
  }, [activePersona.communityId, fetchInterventions]);

  // When selected intervention changes
  useEffect(() => {
    if (selectedInterventionId) {
      fetchInterventionDetails(selectedInterventionId);
      setEvalSuccessNotice(null);
    }
  }, [selectedInterventionId, fetchInterventionDetails]);

  // Run outcome evaluation trigger
  const handleRunEvaluation = async () => {
    if (!selectedInterventionId) return;
    setIsEvaluating(true);
    setEvalSuccessNotice(null);
    setError(null);

    try {
      const res = await fetch(`/api/community/interventions/${selectedInterventionId}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          comparisonMethodology: "standard_period_averaging",
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Evaluation failed.");
      }

      const resData = await res.json();
      setAssessment(resData.assessment);
      setRecommendation(resData.recommendation);
      setEvalSuccessNotice("Outcome evaluation completed with rigorous comparability checks.");
      // Refresh parent stats
      fetchInterventions(activePersona.communityId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Evaluation failed.");
    } finally {
      setIsEvaluating(false);
    }
  };

  const selectedIntervention = interventions.find((i) => i.id === selectedInterventionId);

  // Prepare chart data from observations
  const chartData = observations
    .slice()
    .sort((a, b) => new Date(a.observationTimestamp).getTime() - new Date(b.observationTimestamp).getTime())
    .map((obs) => ({
      timestamp: obs.observationTimestamp.substring(5, 16).replace("T", " "),
      value: obs.originalValue,
      period: obs.periodType,
      pollutant: obs.pollutant,
      unit: obs.originalUnit,
      provider: obs.providerName,
      scale: obs.originalScale,
    }));

  const canEvaluate = activePersona.role === "owner" || activePersona.role === "organizer";

  return (
    <div className="space-y-8">
      {/* Top Banner: Persona Switcher & Role Notice */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-4 rounded-xl border border-border/80 bg-offwhite-surface/80 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-forest-800 text-white">
            <UserCheck className="h-5 w-5 text-mint-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wider font-semibold text-charcoal-500">Active Persona</span>
              <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-forest-100 text-forest-800 capitalize">
                {activePersona.role}
              </span>
            </div>
            <p className="text-sm font-medium text-charcoal-800">{activePersona.name}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-charcoal-500 font-medium mr-1">Switch Persona:</span>
          {DEMO_PERSONAS.map((p) => (
            <button
              key={p.id}
              onClick={() => handlePersonaChange(p.id)}
              className={cn(
                "px-3 py-1.5 text-xs rounded-lg font-medium transition-all",
                activePersona.id === p.id
                  ? "bg-forest-800 text-white shadow-sm"
                  : "bg-surface text-charcoal-600 hover:bg-forest-50 border border-border"
              )}
            >
              {p.role.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-border/70 bg-surface shadow-sm">
          <div className="flex items-center justify-between text-charcoal-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Total Interventions</span>
            <Layers className="h-4 w-4 text-forest-600" />
          </div>
          <div className="text-2xl font-bold text-charcoal-900">
            {overviewStats?.totalInterventions ?? interventions.length}
          </div>
          <div className="text-xs text-charcoal-500 mt-1 flex items-center gap-1.5">
            <span className="text-forest-700 font-medium">{overviewStats?.activeInterventions ?? 0} Active</span>
            <span>•</span>
            <span>{overviewStats?.completedInterventions ?? 0} Completed</span>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border/70 bg-surface shadow-sm">
          <div className="flex items-center justify-between text-charcoal-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Telemetry Observations</span>
            <Activity className="h-4 w-4 text-teal-600" />
          </div>
          <div className="text-2xl font-bold text-charcoal-900">
            {observations.length}
          </div>
          <div className="text-xs text-charcoal-500 mt-1">
            {observations.filter((o) => o.periodType === "baseline").length} Baseline •{" "}
            {observations.filter((o) => o.periodType !== "baseline").length} Follow-up
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border/70 bg-surface shadow-sm">
          <div className="flex items-center justify-between text-charcoal-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Evaluation Status</span>
            <Scale className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-charcoal-900">
            {assessment ? (
              <span className="capitalize">{assessment.evaluationStatus.replace(/_/g, " ")}</span>
            ) : (
              <span className="text-charcoal-400">Unevaluated</span>
            )}
          </div>
          <div className="text-xs text-charcoal-500 mt-1">
            Quality: <span className="font-semibold text-charcoal-700 capitalize">{assessment?.evidenceQuality || "insufficient"}</span>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border/70 bg-surface shadow-sm">
          <div className="flex items-center justify-between text-charcoal-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Directional Shift</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-charcoal-900">
            {assessment?.directionalChange === "improved" && (
              <span className="text-emerald-700 flex items-center gap-1">
                <ArrowDownRight className="h-6 w-6" /> Improved
              </span>
            )}
            {assessment?.directionalChange === "similar" && (
              <span className="text-amber-700 flex items-center gap-1">
                <ArrowRight className="h-6 w-6" /> No Change
              </span>
            )}
            {assessment?.directionalChange === "worsened" && (
              <span className="text-rose-700 flex items-center gap-1">
                <ArrowUpRight className="h-6 w-6" /> Worsened
              </span>
            )}
            {(!assessment || assessment.directionalChange === "inconclusive") && (
              <span className="text-charcoal-400">Inconclusive</span>
            )}
          </div>
          <div className="text-xs text-charcoal-500 mt-1">
            {assessment?.numericalDelta?.percentageChange !== null && assessment?.numericalDelta?.percentageChange !== undefined ? (
              <span>{assessment.numericalDelta.percentageChange > 0 ? "+" : ""}{assessment.numericalDelta.percentageChange.toFixed(1)}% concentration delta</span>
            ) : (
              <span>Ordinal scale / categorical shift</span>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Layout: Intervention Selector + Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Intervention Selector Card */}
        <div className="lg:col-span-1 space-y-4">
          <div className="p-4 rounded-xl border border-border bg-surface shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-border/70">
              <h3 className="font-semibold text-charcoal-800 text-sm">Community Interventions</h3>
              <button
                onClick={() => fetchInterventions(activePersona.communityId)}
                className="p-1 rounded hover:bg-forest-50 text-charcoal-500 hover:text-forest-700"
                title="Refresh interventions"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", isLoading && "animate-spin")} />
              </button>
            </div>

            <div className="divide-y divide-border/60 mt-2 max-h-[500px] overflow-y-auto">
              {interventions.length === 0 ? (
                <div className="p-4 text-center text-xs text-charcoal-500">
                  No interventions registered for this community yet.
                </div>
              ) : (
                interventions.map((intv) => {
                  const isSelected = intv.id === selectedInterventionId;
                  return (
                    <button
                      key={intv.id}
                      onClick={() => setSelectedInterventionId(intv.id)}
                      className={cn(
                        "w-full text-left p-3 transition-colors rounded-lg my-1",
                        isSelected
                          ? "bg-forest-50 border border-forest-300/80 shadow-xs"
                          : "hover:bg-muted/60"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-muted text-charcoal-600 capitalize">
                            {intv.category.replace(/_/g, " ")}
                          </span>
                          {intv.isDemo && (
                            <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">
                              DEMO
                            </span>
                          )}
                        </div>
                        <span
                          className={cn(
                            "text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded",
                            intv.status === "active"
                              ? "bg-emerald-100 text-emerald-800"
                              : intv.status === "completed"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-charcoal-100 text-charcoal-700"
                          )}
                        >
                          {intv.status}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-charcoal-900 mt-2 line-clamp-1">{intv.title}</p>
                      <div className="flex items-center gap-2 text-xs text-charcoal-500 mt-1">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="line-clamp-1">{intv.geographicScope}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Columns: Selected Intervention Detail & Outcome Assessment */}
        <div className="lg:col-span-2 space-y-6">
          {selectedIntervention ? (
            <>
              {/* Header Card */}
              <div className="p-5 rounded-xl border border-border bg-surface shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold uppercase tracking-wider text-forest-700 bg-forest-50 px-2 py-0.5 rounded">
                        {selectedIntervention.category.replace(/_/g, " ")}
                      </span>
                      {selectedIntervention.isDemo && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded">
                          DEMO BENCHMARK
                        </span>
                      )}
                      <span className="text-xs text-charcoal-400">•</span>
                      <span className="text-xs text-charcoal-500">ID: {selectedIntervention.id}</span>
                    </div>
                    <h2 className="text-xl font-bold text-charcoal-900 mt-1">{selectedIntervention.title}</h2>
                  </div>

                  {/* Evaluation Trigger Button */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleRunEvaluation}
                      disabled={isEvaluating || !canEvaluate}
                      className={cn(
                        "flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg shadow-sm transition-all",
                        canEvaluate
                          ? "bg-forest-800 text-white hover:bg-forest-900"
                          : "bg-muted text-charcoal-400 cursor-not-allowed"
                      )}
                      title={canEvaluate ? "Execute deterministic outcome evaluation" : "Requires Organizer or Owner role"}
                    >
                      <Play className={cn("h-3.5 w-3.5", isEvaluating && "animate-spin")} />
                      {isEvaluating ? "Evaluating..." : "Run Outcome Assessment"}
                    </button>
                  </div>
                </div>

                <p className="text-sm text-charcoal-700 leading-relaxed">{selectedIntervention.description}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-border/60 text-xs">
                  <div>
                    <span className="font-semibold text-charcoal-500 block mb-0.5">Environmental Objective</span>
                    <p className="text-charcoal-800">{selectedIntervention.environmentalObjective}</p>
                  </div>
                  <div>
                    <span className="font-semibold text-charcoal-500 block mb-0.5">Geographic Perimeter</span>
                    <p className="text-charcoal-800">{selectedIntervention.geographicScope}</p>
                  </div>
                </div>

                {evalSuccessNotice && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{evalSuccessNotice}</span>
                  </div>
                )}
                {error && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                    <span>{error}</span>
                  </div>
                )}
              </div>

              {/* Baseline vs Follow-up Comparison Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-border bg-offwhite-surface/40 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-charcoal-600 mb-2">
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-forest-700" /> Baseline Observation Period
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-muted text-[10px]">Pre-Intervention</span>
                  </div>
                  <div className="text-xl font-bold text-charcoal-900">
                    {assessment?.baselineSummary && assessment.baselineSummary.mean != null ? (
                      <span>
                        {assessment.baselineSummary.mean.toFixed(1)}{" "}
                        <span className="text-xs font-normal text-charcoal-500">{assessment.baselineSummary.unit}</span>
                      </span>
                    ) : (
                      <span className="text-charcoal-400 text-sm">No baseline recorded</span>
                    )}
                  </div>
                  <div className="text-xs text-charcoal-500 mt-1">
                    Sample size: {assessment?.baselineSummary?.count ?? 0} observations
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-border bg-offwhite-surface/40 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-charcoal-600 mb-2">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" /> Follow-Up Period
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-muted text-[10px]">Post / Active</span>
                  </div>
                  <div className="text-xl font-bold text-charcoal-900">
                    {assessment?.followUpSummary && assessment.followUpSummary.mean != null ? (
                      <span>
                        {assessment.followUpSummary.mean.toFixed(1)}{" "}
                        <span className="text-xs font-normal text-charcoal-500">{assessment.followUpSummary.unit}</span>
                      </span>
                    ) : (
                      <span className="text-charcoal-400 text-sm">No follow-up recorded</span>
                    )}
                  </div>
                  <div className="text-xs text-charcoal-500 mt-1">
                    Sample size: {assessment?.followUpSummary?.count ?? 0} observations
                  </div>
                </div>
              </div>

              {/* Observation Timeline Visualization */}
              <div className="p-5 rounded-xl border border-border bg-surface shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-charcoal-900 text-sm">Chronological Telemetry Timeline</h3>
                    <p className="text-xs text-charcoal-500">Direct observations recorded across intervention lifecycle</p>
                  </div>
                  <div className="text-xs text-charcoal-500">
                    {observations.length} data points
                  </div>
                </div>

                {chartData.length > 0 ? (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="timestamp" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip
                          contentStyle={{ backgroundColor: "#ffffff", borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "11px" }}
                        />
                        <Legend wrapperStyle={{ fontSize: "11px" }} />
                        <Bar dataKey="value" fill="#93c5fd" name="Observed Value" barSize={14} />
                        <Line type="monotone" dataKey="value" stroke="#047857" strokeWidth={2} name="Trend" dot={{ r: 3 }} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="p-8 text-center border border-dashed border-border rounded-lg text-xs text-charcoal-500">
                    No telemetry observations recorded for this intervention yet.
                  </div>
                )}
              </div>

              {/* Scientific Non-Causality Disclaimer Banner */}
              <div className="p-4 rounded-xl border border-amber-300 bg-amber-50/80 text-amber-900 space-y-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
                  <span className="text-xs font-bold uppercase tracking-wider">Mandatory Scientific & Non-Causality Disclosure</span>
                </div>
                <p className="text-xs leading-relaxed text-amber-900">
                  {assessment?.causalityDisclaimer ||
                    "Temporal air quality improvement must not be interpreted as certified proof of intervention causality. Ambient particulate concentrations are strongly governed by regional meteorology (seasonal boundary-layer inversion, wind speed, and regional crop-residue transport). Local community interventions mitigate localized exposure but cannot singlehandedly reverse city-wide atmospheric airshed conditions."}
                </p>
                <div className="pt-2 border-t border-amber-200/80 text-[11px] text-amber-900">
                  <span className="font-semibold text-amber-950">Change Interpretation Protocol:</span>{" "}
                  {assessment?.changeInterpretationMethodology === "application_defined_change_tolerance"
                    ? `Application-Defined Change Tolerance (±${assessment?.changeTolerancePercentage ?? 5.0}%). This descriptive heuristic does not represent a scientifically proven boundary filtering out meteorological background noise.`
                    : "Descriptive observation comparison."}
                </div>
                {assessment && assessment.confoundingFactors.length > 0 && (
                  <div className="pt-2 border-t border-amber-200/80">
                    <span className="text-[11px] font-semibold text-amber-800 block mb-1">Identified Atmospheric Confounders:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {assessment.confoundingFactors.map((c, idx) => (
                        <span key={idx} className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Evidence-based Recommendations */}
              {recommendation && (
                <div className="p-5 rounded-xl border border-border bg-surface shadow-sm space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-border/70">
                    <Leaf className="h-4 w-4 text-forest-700" />
                    <h3 className="font-semibold text-charcoal-900 text-sm">Evidence-Driven Next Steps</h3>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-forest-900">{recommendation.headline || recommendation.actionTitle}</h4>
                    <p className="text-xs text-charcoal-700 mt-1 leading-relaxed">{recommendation.summary || recommendation.guidance}</p>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-charcoal-700 uppercase tracking-wider">Action Items</span>
                    <ul className="space-y-1.5 text-xs text-charcoal-800">
                      {(recommendation.actionItems || recommendation.nextSteps || []).map((item: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-forest-600 mt-0.5 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3 rounded-lg bg-muted/60 text-[11px] text-charcoal-600 italic">
                    {recommendation.scientificCaution || recommendation.causalityNote}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="p-8 text-center border border-dashed border-border rounded-xl text-charcoal-500">
              Select an intervention from the left panel to inspect outcome evaluations and recorded telemetry.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
