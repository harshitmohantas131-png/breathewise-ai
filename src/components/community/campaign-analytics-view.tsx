"use client";

import { useCallback, useEffect, useState } from "react";
import { CampaignAnalytics } from "@/types/community-persistence";
import {
  Users,
  CheckCircle2,
  TrendingUp,
  ShieldCheck,
  Leaf,
  Layers,
  Calendar,
  AlertCircle,
  RefreshCw,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CampaignAnalyticsViewProps {
  campaignId: string;
}

export function CampaignAnalyticsView({ campaignId }: CampaignAnalyticsViewProps) {
  const [analytics, setAnalytics] = useState<CampaignAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/community/analytics/${campaignId}`);
      if (!res.ok) {
        throw new Error("Failed to load campaign analytics.");
      }
      const data = await res.json();
      setAnalytics(data.analytics);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error loading analytics.");
    } finally {
      setIsLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-500 text-xs">
        <RefreshCw className="w-4 h-4 animate-spin mr-2" />
        Computing campaign analytics and impact estimates...
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="p-4 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 text-red-700 text-xs flex items-center justify-between">
        <span>{error || "Analytics unavailable."}</span>
        <button
          type="button"
          onClick={fetchAnalytics}
          className="px-2.5 py-1 rounded bg-white text-red-700 border border-red-200 text-xs font-medium"
        >
          Retry
        </button>
      </div>
    );
  }

  const {
    totalRegisteredParticipants,
    totalActualContributors,
    totalContributionsCount,
    activitiesTotal,
    activitiesCompleted,
    activitiesPlanned,
    activitiesOngoing,
    activityCompletionRate,
    trendsByDate,
    contributionsByType,
    verificationBreakdown,
    environmentalImpact,
  } = analytics;

  return (
    <div className="space-y-6">
      {/* Top Level Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-sm space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Participation</span>
            <Users className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {totalActualContributors}{" "}
            <span className="text-xs font-normal text-slate-500">/ {totalRegisteredParticipants} members</span>
          </div>
          <div className="text-[11px] text-slate-500">
            {totalContributionsCount} recorded contributions
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-sm space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Activity Progress</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {activityCompletionRate}%
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mt-1.5">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all"
              style={{ width: `${Math.min(100, activityCompletionRate)}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-500">
            {activitiesCompleted} of {activitiesTotal} completed ({activitiesOngoing} ongoing)
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-sm space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Verification Status</span>
            <ShieldCheck className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-xs space-y-0.5 pt-1">
            <div className="flex justify-between text-slate-700 dark:text-slate-300">
              <span>Self-Reported:</span>
              <strong className="text-amber-600">{verificationBreakdown.selfReported}</strong>
            </div>
            <div className="flex justify-between text-slate-700 dark:text-slate-300">
              <span>Organizer-Recorded:</span>
              <strong className="text-blue-600">{verificationBreakdown.organizerRecorded}</strong>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Independently Verified:</span>
              <strong>0</strong>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-sm space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Data Completeness</span>
            <Clock className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {analytics.dataCompletenessScore}%
          </div>
          <div className="text-[11px] text-slate-500">
            Full date, quantity & metadata capture
          </div>
        </div>
      </div>

      {/* Participation Trends & Types */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Trends over time */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-sm space-y-3">
          <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-indigo-500" />
            <span>Participation Trends Over Time</span>
          </h4>

          {trendsByDate.length === 0 ? (
            <div className="text-center py-6 text-xs text-slate-500">No activity logged over time yet.</div>
          ) : (
            <div className="space-y-2">
              {trendsByDate.map((t) => (
                <div key={t.date} className="flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-500">{t.date}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">
                      {t.contributionsCount} contribution{t.contributionsCount > 1 ? "s" : ""}
                    </span>
                    <span className="text-[11px] text-slate-400">({t.contributorsCount} people)</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Contributions by type */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-sm space-y-3">
          <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-emerald-500" />
            <span>Contributions by Action Type</span>
          </h4>

          {contributionsByType.length === 0 ? (
            <div className="text-center py-6 text-xs text-slate-500">No contribution categories recorded yet.</div>
          ) : (
            <div className="space-y-2">
              {contributionsByType.map((c) => (
                <div key={c.type} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                  <span className="font-medium text-slate-800 dark:text-slate-200 capitalize">
                    {c.type.replace(/_/g, " ")}
                  </span>
                  <div className="text-right">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {c.totalQuantity != null ? `${c.totalQuantity} ${c.unit || ""}` : `${c.count} records`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Environmental Impact Breakdown (Strict Scope 1/2 vs Scope 3 Separation) */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Leaf className="w-4 h-4 text-emerald-600" />
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Deterministic Environmental Impact Breakdown
            </h4>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
            Unverified Estimate
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Scope 1/2 Direct Operational CO2 */}
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Scope 1 & 2 Direct Operational CO₂
            </div>
            <p className="text-[11px] text-slate-500">
              Direct fuel combustion displacement (ARAI tailpipe) and net grid generation (CEA v22 busbars).
            </p>
            <div className="pt-2 flex items-baseline justify-between">
              <div>
                <span className="text-xs text-slate-400">Modeled Potential: </span>
                <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {environmentalImpact.potentialOperationalCO2Kg != null
                    ? `${environmentalImpact.potentialOperationalCO2Kg} kg CO₂`
                    : "Qualitative"}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400">Recorded Actual: </span>
                <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                  {environmentalImpact.recordedOperationalCO2Kg != null
                    ? `${environmentalImpact.recordedOperationalCO2Kg} kg CO₂`
                    : "0.0 kg"}
                </span>
              </div>
            </div>
          </div>

          {/* Scope 3 Life-Cycle Packaging CO2e */}
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Scope 3 Life-Cycle Packaging CO₂e
            </div>
            <p className="text-[11px] text-slate-500">
              Upstream cradle-to-grave raw-material acquisition (EPA WARM v15: 18.5g PET & 5.5g HDPE).
            </p>
            <div className="pt-2 flex items-baseline justify-between">
              <div>
                <span className="text-xs text-slate-400">Modeled Potential: </span>
                <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {environmentalImpact.potentialLifecycleCO2eKg != null
                    ? `${environmentalImpact.potentialLifecycleCO2eKg} kg CO₂e`
                    : "Qualitative"}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400">Recorded Actual: </span>
                <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                  {environmentalImpact.recordedLifecycleCO2eKg != null
                    ? `${environmentalImpact.recordedLifecycleCO2eKg} kg CO₂e`
                    : "0.0 kg"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Accounting boundary & assumptions */}
        <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div>
            <strong>Accounting Boundary:</strong> {environmentalImpact.accountingBoundary}
          </div>
          <div>
            <strong>Methodology Standard:</strong> CEA v22 FY 2025-26 grid electricity factor (0.675 kg CO₂/kWh at busbars), ARAI/TERI 2022 tailpipe emissions, and EPA WARM v15 packaging. Self-reported records are uncertified.
          </div>
        </div>
      </div>
    </div>
  );
}
