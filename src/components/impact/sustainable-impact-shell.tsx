"use client";

import React, { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSustainableImpact } from "@/hooks/use-sustainable-impact";
import { ActionCategory, SustainableAction } from "@/types/sustainable-impact";
import {
  calculateElectricityImpact,
  calculateTransportationImpact,
  calculateWasteImpact,
  formatEmissionsDisplay,
  METHODOLOGY_DISCLAIMER,
} from "@/lib/impact/impact-calculator";
import { FACTOR_SOURCES } from "@/lib/impact/factor-registry";
import {
  Leaf,
  Car,
  Zap,
  Trash2,
  Heart,
  Award,
  ArrowRight,
  CheckCircle2,
  Circle,
  RefreshCw,
  Sparkles,
  AlertCircle,
  Info,
  ExternalLink,
  Calculator,
  BookOpen,
  ShieldCheck,
  TrendingDown,
  Filter,
} from "lucide-react";

const CATEGORY_CONFIG: Record<
  ActionCategory,
  { label: string; icon: React.ReactNode; color: string }
> = {
  transportation: {
    label: "Transportation",
    icon: <Car className="h-4 w-4" />,
    color: "bg-blue-50 text-blue-700 border-blue-200",
  },
  household_energy: {
    label: "Household Energy",
    icon: <Zap className="h-4 w-4" />,
    color: "bg-amber-50 text-amber-700 border-amber-200",
  },
  waste_reduction: {
    label: "Waste Reduction",
    icon: <Trash2 className="h-4 w-4" />,
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  daily_lifestyle: {
    label: "Daily Lifestyle",
    icon: <Heart className="h-4 w-4" />,
    color: "bg-purple-50 text-purple-700 border-purple-200",
  },
};

const EFFORT_COLORS: Record<string, string> = {
  low: "bg-green-100 text-green-800 border-green-200",
  medium: "bg-amber-100 text-amber-800 border-amber-200",
  high: "bg-purple-100 text-purple-800 border-purple-200",
};

export function SustainableImpactShell() {
  const {
    loading,
    error,
    data,
    selectedActionIds,
    trackedActions,
    customTransportation,
    customElectricity,
    customWaste,
    setCustomTransportation,
    setCustomElectricity,
    setCustomWaste,
    toggleAction,
    toggleTracked,
    isActionSelected,
    isActionCompleted,
    refetch,
  } = useSustainableImpact();

  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [calculatorTab, setCalculatorTab] = useState<
    "transport" | "energy" | "waste"
  >("transport");
  const [expandedActionId, setExpandedActionId] = useState<string | null>(null);

  const actions = data?.actionLibrary || [];
  const impact = data?.deterministicImpact;
  const plan = data?.personalizedPlan;

  // Filter actions
  const filteredActions = actions.filter((action) => {
    const matchesCategory =
      activeCategoryFilter === "all" || action.category === activeCategoryFilter;
    const matchesSearch =
      action.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      action.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      action.environmentalRationale
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Calculator dynamic computations
  let calcTransportResult = null;
  try {
    calcTransportResult = calculateTransportationImpact(customTransportation);
  } catch {
    calcTransportResult = null;
  }

  let calcEnergyResult = null;
  try {
    calcEnergyResult = calculateElectricityImpact(customElectricity);
  } catch {
    calcEnergyResult = null;
  }

  let calcWasteResult = null;
  try {
    calcWasteResult = calculateWasteImpact(customWaste);
  } catch {
    calcWasteResult = null;
  }

  // Tracking counts
  const totalTrackedCount = trackedActions.length;
  const completedTrackedCount = trackedActions.filter((t) => t.completed).length;
  const progressPct =
    totalTrackedCount > 0
      ? Math.round((completedTrackedCount / totalTrackedCount) * 100)
      : 0;

  return (
    <div className="space-y-8">
      {/* Intro Header Card */}
      <div className="rounded-xl border border-border/80 bg-gradient-to-br from-forest-800 via-forest-900 to-forest-950 p-6 md:p-8 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-mint-500/20 text-mint-300 text-xs font-medium border border-mint-500/30">
              <Leaf className="h-3.5 w-3.5" />
              <span>Transparent Carbon & Lifecycle Accounting</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              Sustainable Impact Analyzer
            </h1>
            <p className="text-sm text-forest-100/90 leading-relaxed">
              Empirical calculation models for avoided greenhouse gas emissions (CO2 & CO2e)
              derived from verified Indian power grid baselines and automotive driving cycles.
              Breathe smarter. Live cleaner.
            </p>
          </div>
          <div className="flex items-center gap-3 self-start md:self-auto">
            <Button
              onClick={() => refetch()}
              disabled={loading}
              className="bg-mint-600 hover:bg-mint-700 text-forest-950 font-medium text-xs px-4 py-2 flex items-center gap-2 shadow-sm transition-all"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>{loading ? "Recomputing..." : "Recompute Ledger"}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Scientific Distinction Guard Banner */}
      <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 flex items-start gap-3">
        <AlertCircle className="h-4 w-4 text-amber-700 mt-0.5 shrink-0" />
        <div className="space-y-1">
          <p className="font-semibold text-amber-950">
            Crucial Scientific Distinction: Carbon Mitigation vs. Local Ambient Air Quality
          </p>
          <p className="text-amber-800 leading-relaxed">
            Reducing greenhouse gases (CO2 & CO2e) mitigates long-term cumulative global climate
            impact and community carbon intensity. However, personal low-emission choices do{" "}
            <strong>not immediately or directly alter local ambient PM2.5 or citywide AQI</strong>,
            which remain governed by regional meteorology, surface inversions, and multi-sectoral sources.
          </p>
        </div>
      </div>

      {/* SECTION A: Impact Overview */}
      <section aria-labelledby="impact-overview-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2
            id="impact-overview-heading"
            className="text-lg font-bold text-charcoal-900 flex items-center gap-2"
          >
            <TrendingDown className="h-5 w-5 text-forest-700" />
            <span>Impact Overview & Avoided Emissions Ledger</span>
          </h2>
          <span className="text-xs text-muted-foreground">
            {selectedActionIds.length} actions selected
          </span>
        </div>

        {/* Overview Stat Cards with Mandatory Accounting Boundary Separation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-blue-200 bg-gradient-to-br from-blue-50/60 to-white">
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-medium text-blue-800 flex items-center gap-1.5">
                <Car className="h-3.5 w-3.5" />
                <span>Operational Transport (Scope 1/2)</span>
              </CardDescription>
              <CardTitle className="text-xl font-bold text-blue-950">
                {impact && (impact.operationalTransportationKgCO2 > 0 || impact.transportationKgCO2e > 0)
                  ? `${(impact.operationalTransportationKgCO2 ?? impact.transportationKgCO2e).toFixed(2)} kg CO2`
                  : "0.00 kg CO2"}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground pt-0">
              Direct tailpipe (Scope 1) and traction electricity (Scope 2) avoided per passenger-km.
            </CardContent>
          </Card>

          <Card className="border-amber-200 bg-gradient-to-br from-amber-50/60 to-white">
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-medium text-amber-800 flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5" />
                <span>Operational Electricity (Scope 2)</span>
              </CardDescription>
              <CardTitle className="text-xl font-bold text-amber-950">
                {impact && (impact.operationalElectricityKgCO2 > 0 || impact.electricityKgCO2e > 0)
                  ? `${(impact.operationalElectricityKgCO2 ?? impact.electricityKgCO2e).toFixed(2)} kg CO2`
                  : "0.00 kg CO2"}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground pt-0">
              Generation-weighted grid emissions avoided at 0.675 kg CO2/kWh (CEA Version 22.0, FY 2025–26; excludes T&D losses).
            </CardContent>
          </Card>

          <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50/60 to-white">
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-medium text-emerald-800 flex items-center gap-1.5">
                <Trash2 className="h-3.5 w-3.5" />
                <span>Lifecycle Waste (Scope 3)</span>
              </CardDescription>
              <CardTitle className="text-xl font-bold text-emerald-950">
                {impact && (impact.lifecycleWasteKgCO2e > 0 || impact.wasteKgCO2e > 0)
                  ? `${(impact.lifecycleWasteKgCO2e ?? impact.wasteKgCO2e).toFixed(2)} kg CO2e`
                  : "0.00 kg CO2e"}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground pt-0">
              Resin source reduction via US EPA WARM v15 (illustrative 18.5g bottle / 5.5g bag benchmarks; avoided raw-material acquisition & manufacturing, does not add landfill/combustion credits).
            </CardContent>
          </Card>

          <Card className="border-forest-200 bg-gradient-to-br from-forest-50/60 to-white">
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-medium text-forest-800">
                Mixed-Boundary Aggregate (Indicative)
              </CardDescription>
              <CardTitle className="text-2xl font-extrabold text-forest-900 flex items-baseline gap-1">
                {impact && (impact.indicativeMixedBoundaryAggregateKg > 0 || impact.totalAvoidedKgCO2e > 0) ? (
                  <>
                    <span>{(impact.indicativeMixedBoundaryAggregateKg ?? impact.totalAvoidedKgCO2e).toFixed(2)}</span>
                    <span className="text-xs font-normal text-muted-foreground">
                      kg (Mixed)
                    </span>
                  </>
                ) : (
                  <span className="text-lg font-medium text-muted-foreground">
                    0.00 kg (Mixed)
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground pt-0">
              Educational reference combining direct CO2 with lifecycle CO2e; not suitable for formal carbon accounting.
            </CardContent>
          </Card>
        </div>

        {/* Honest Empty State when no impact has been calculated */}
        {(!impact ||
          (impact.totalAvoidedKgCO2e === 0 && selectedActionIds.length === 0)) && (
          <div className="rounded-lg border border-dashed border-border p-6 text-center bg-offwhite-surface/40 space-y-2">
            <Info className="h-6 w-6 text-muted-foreground mx-auto" />
            <p className="text-sm font-semibold text-charcoal-800">
              No Active Sustainable Actions Tracked Yet
            </p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Select actions from the Action Explorer below or configure the
              Interactive Comparison Calculator to compute your personal avoided emissions.
            </p>
          </div>
        )}

        {/* Methodology Disclosure Card */}
        <Card className="border-border/70 bg-offwhite-surface/40">
          <CardContent className="p-4 text-xs text-muted-foreground space-y-2">
            <div className="flex items-center gap-2 font-medium text-charcoal-800">
              <ShieldCheck className="h-4 w-4 text-forest-700" />
              <span>Calculation Methodology & Provenance Disclosure</span>
            </div>
            <p className="leading-relaxed">{METHODOLOGY_DISCLAIMER}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              <span className="font-semibold text-charcoal-700">Verified Registries:</span>
              <a
                href={FACTOR_SOURCES.CEA_2026.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-forest-700 underline inline-flex items-center gap-0.5"
              >
                CEA Power Baseline v22.0 (FY 2025–26)
                <ExternalLink className="h-3 w-3" />
              </a>
              <span>•</span>
              <a
                href={FACTOR_SOURCES.ARAI_TERI_2022.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-forest-700 underline inline-flex items-center gap-0.5"
              >
                ARAI Driving Cycles
                <ExternalLink className="h-3 w-3" />
              </a>
              <span>•</span>
              <a
                href={FACTOR_SOURCES.BEE_2023.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-forest-700 underline inline-flex items-center gap-0.5"
              >
                BEE Appliance Standards
                <ExternalLink className="h-3 w-3" />
              </a>
              <span>•</span>
              <a
                href={FACTOR_SOURCES.EPA_WARM_2023.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-forest-700 underline inline-flex items-center gap-0.5"
              >
                US EPA WARM v15
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* SECTION B: Action Explorer */}
      <section aria-labelledby="action-explorer-heading" className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2
              id="action-explorer-heading"
              className="text-lg font-bold text-charcoal-900 flex items-center gap-2"
            >
              <BookOpen className="h-5 w-5 text-forest-700" />
              <span>Sustainable Action Library</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Practical alternatives with empirical benefits, implementation steps, and transparent assumptions.
            </p>
          </div>

          {/* Search bar */}
          <div className="w-full md:w-64">
            <input
              type="text"
              placeholder="Search actions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs rounded-lg border border-border px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-forest-600"
              aria-label="Search sustainable actions"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            variant={activeCategoryFilter === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveCategoryFilter("all")}
            className="text-xs h-8"
          >
            All Categories ({actions.length})
          </Button>
          {(
            [
              "transportation",
              "household_energy",
              "waste_reduction",
              "daily_lifestyle",
            ] as ActionCategory[]
          ).map((cat) => {
            const cfg = CATEGORY_CONFIG[cat];
            const count = actions.filter((a) => a.category === cat).length;
            return (
              <Button
                key={cat}
                variant={activeCategoryFilter === cat ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveCategoryFilter(cat)}
                className="text-xs h-8 flex items-center gap-1.5"
              >
                {cfg.icon}
                <span>{cfg.label}</span>
                <span className="opacity-70 text-[10px]">({count})</span>
              </Button>
            );
          })}
        </div>

        {/* Action Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredActions.map((action) => {
            const isSelected = isActionSelected(action.id);
            const isCompleted = isActionCompleted(action.id);
            const isExpanded = expandedActionId === action.id;
            const categoryCfg = CATEGORY_CONFIG[action.category];

            return (
              <Card
                key={action.id}
                className={`transition-all border ${
                  isSelected
                    ? "border-forest-600 bg-forest-50/20 shadow-sm"
                    : "border-border hover:border-forest-300 bg-white"
                }`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border ${categoryCfg.color}`}
                      >
                        {categoryCfg.icon}
                        <span>{categoryCfg.label}</span>
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase tracking-wider border ${
                          EFFORT_COLORS[action.effortLevel]
                        }`}
                      >
                        {action.effortLevel} effort
                      </span>
                    </div>

                    {action.hasCalculableImpact ? (
                      <Badge variant="outline" className="text-[10px] bg-mint-50 text-mint-800 border-mint-200">
                        Calculable
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] bg-slate-50 text-slate-600 border-slate-200">
                        Qualitative
                      </Badge>
                    )}
                  </div>

                  <CardTitle className="text-base font-semibold text-charcoal-900 pt-1">
                    {action.title}
                  </CardTitle>
                  <CardDescription className="text-xs text-charcoal-600 leading-relaxed">
                    {action.description}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-3 pt-0">
                  {/* Environmental Rationale */}
                  <div className="text-xs bg-offwhite-surface/60 rounded p-2.5 border border-border/60 text-charcoal-700">
                    <span className="font-semibold text-charcoal-900 block mb-0.5">
                      Environmental Rationale:
                    </span>
                    <p className="leading-relaxed">{action.environmentalRationale}</p>
                  </div>

                  {/* Expandable practical steps */}
                  {isExpanded && (
                    <div className="space-y-2 text-xs border-t border-border/70 pt-2.5 text-charcoal-700">
                      <span className="font-semibold text-charcoal-900 block">
                        Practical Implementation Steps:
                      </span>
                      <ul className="space-y-1 pl-4 list-disc text-muted-foreground">
                        {action.practicalSteps.map((step, idx) => (
                          <li key={idx} className="leading-relaxed">
                            {step}
                          </li>
                        ))}
                      </ul>

                      {action.assumptions && action.assumptions.length > 0 && (
                        <div className="pt-1 text-[11px] text-muted-foreground">
                          <span className="font-medium text-charcoal-800">
                            Key Assumptions:
                          </span>{" "}
                          {action.assumptions.join("; ")}
                        </div>
                      )}

                      {action.sourceReferences && action.sourceReferences.length > 0 && (
                        <div className="pt-1 text-[11px] text-forest-800">
                          <span className="font-medium">Sources: </span>
                          {action.sourceReferences.map((s, idx) => (
                            <span key={s.id}>
                              {idx > 0 && ", "}
                              <a
                                href={s.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline hover:text-forest-950 inline-flex items-center gap-0.5"
                              >
                                {s.publisher} ({s.publicationYear})
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Card Action Buttons */}
                  <div className="flex items-center justify-between pt-2 border-t border-border/50">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setExpandedActionId(isExpanded ? null : action.id)
                      }
                      className="text-xs text-forest-700 hover:text-forest-900 h-7 px-2"
                    >
                      {isExpanded ? "Hide Steps" : "View Steps & Sources"}
                    </Button>

                    <div className="flex items-center gap-2">
                      <Button
                        variant={isSelected ? "default" : "outline"}
                        size="sm"
                        onClick={() => toggleAction(action.id)}
                        className={`text-xs h-7 px-2.5 ${
                          isSelected
                            ? "bg-forest-800 hover:bg-forest-900 text-white"
                            : "border-border"
                        }`}
                      >
                        {isSelected ? "Selected" : "Add to Plan"}
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleTracked(action.id)}
                        className={`text-xs h-7 px-2 flex items-center gap-1 ${
                          isCompleted
                            ? "text-green-700 bg-green-50 hover:bg-green-100"
                            : "text-muted-foreground hover:text-charcoal-900"
                        }`}
                        title="Mark completion in personal tracking ledger"
                      >
                        {isCompleted ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                            <span>Done</span>
                          </>
                        ) : (
                          <>
                            <Circle className="h-3.5 w-3.5" />
                            <span>Track</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* SECTION C: Interactive Comparison Calculator */}
      <section aria-labelledby="calculator-heading" className="space-y-4">
        <div>
          <h2
            id="calculator-heading"
            className="text-lg font-bold text-charcoal-900 flex items-center gap-2"
          >
            <Calculator className="h-5 w-5 text-forest-700" />
            <span>Interactive Comparison Calculator</span>
          </h2>
          <p className="text-xs text-muted-foreground">
            Test custom scenarios to observe deterministic emissions differences between conventional and sustainable options.
          </p>
        </div>

        <Card className="border-border">
          <CardHeader className="pb-3 border-b border-border/70">
            <div className="flex flex-wrap gap-2">
              <Button
                variant={calculatorTab === "transport" ? "default" : "outline"}
                size="sm"
                onClick={() => setCalculatorTab("transport")}
                className="text-xs h-8 flex items-center gap-1.5"
              >
                <Car className="h-3.5 w-3.5" />
                <span>Commute Transit</span>
              </Button>
              <Button
                variant={calculatorTab === "energy" ? "default" : "outline"}
                size="sm"
                onClick={() => setCalculatorTab("energy")}
                className="text-xs h-8 flex items-center gap-1.5"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>Household Electricity</span>
              </Button>
              <Button
                variant={calculatorTab === "waste" ? "default" : "outline"}
                size="sm"
                onClick={() => setCalculatorTab("waste")}
                className="text-xs h-8 flex items-center gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Waste & Packaging</span>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="p-6 space-y-6">
            {/* 1. Commute Transit Calculator */}
            {calculatorTab === "transport" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-charcoal-900">
                    Commute Parameters
                  </h3>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-charcoal-700">
                      One-way Distance (km)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={customTransportation.distanceKm}
                      onChange={(e) =>
                        setCustomTransportation({
                          ...customTransportation,
                          distanceKm: Math.max(0, parseFloat(e.target.value) || 0),
                        })
                      }
                      className="w-full text-xs rounded border border-border p-2 bg-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-charcoal-700">
                      Commuter Trips per Week
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="14"
                      value={customTransportation.tripsPerWeek}
                      onChange={(e) =>
                        setCustomTransportation({
                          ...customTransportation,
                          tripsPerWeek: Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className="w-full text-xs rounded border border-border p-2 bg-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-charcoal-700">
                      Baseline Mode (Conventional)
                    </label>
                    <select
                      value={customTransportation.baselineMode}
                      onChange={(e) =>
                        setCustomTransportation({
                          ...customTransportation,
                          baselineMode: e.target.value as any,
                        })
                      }
                      className="w-full text-xs rounded border border-border p-2 bg-white"
                    >
                      <option value="petrol_car">Private Petrol Car (Solo, BS-VI: 142 g CO2/km)</option>
                      <option value="diesel_car">Private Diesel Car (Solo, BS-VI: 138 g CO2/km)</option>
                      <option value="cab_solo">Urban Taxi / Ride-Hail (155 g CO2/km)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-charcoal-700">
                      Alternative Mode (Sustainable)
                    </label>
                    <select
                      value={customTransportation.alternativeMode}
                      onChange={(e) =>
                        setCustomTransportation({
                          ...customTransportation,
                          alternativeMode: e.target.value as any,
                        })
                      }
                      className="w-full text-xs rounded border border-border p-2 bg-white"
                    >
                      <option value="metro_transit">Electric Metro Rail (DMRC: 18 g CO2/p-km)</option>
                      <option value="city_bus">Municipal City Bus (CNG fleet: 45 g CO2/p-km)</option>
                      <option value="electric_2w">Electric Two-Wheeler (EV Scooter: 24 g CO2/km)</option>
                      <option value="carpool_2p">Carpooling (2 Occupants: 71 g CO2/p-km)</option>
                      <option value="active_mobility">Active Walking / Bicycling (0 g CO2/km direct tailpipe)</option>
                      <option value="remote_work">Remote Work / Telecommute (Avoids vehicular commute travel)</option>
                    </select>
                  </div>
                </div>

                {/* Calculation breakdown */}
                <div className="rounded-lg bg-offwhite-surface/80 border border-border p-4 space-y-3">
                  <h3 className="text-xs font-bold text-charcoal-800 uppercase tracking-wider">
                    Deterministic Output & Steps
                  </h3>

                  {calcTransportResult ? (
                    <div className="space-y-3 text-xs">
                      <div className="p-3 bg-white rounded border border-border space-y-1">
                        <span className="text-[11px] text-muted-foreground block">
                          Avoided Weekly Emissions
                        </span>
                        <span className="text-2xl font-black text-forest-800">
                          {calcTransportResult.displayAvoided}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-charcoal-700">
                        {calcTransportResult.steps.map((step, idx) => (
                          <div key={idx} className="flex justify-between items-center text-[11px] border-b border-border/40 pb-1">
                            <span className="text-muted-foreground">{step.description}:</span>
                            <span className="font-semibold text-charcoal-900">
                              {step.resultValue} {step.resultUnit}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="text-[10px] text-muted-foreground pt-1">
                        <strong>Source Provenance: </strong>
                        {calcTransportResult.factorsUsed.map((f) => f.source.publisher).join(" & ")}.
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Enter valid non-negative distance and trip values to evaluate emissions.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* 2. Household Energy Calculator */}
            {calculatorTab === "energy" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-charcoal-900">
                    Energy Conservation Parameters
                  </h3>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-charcoal-700">
                      Estimated Monthly Electricity Saved (kWh)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="1000"
                      value={customElectricity.electricitySavedKwh}
                      onChange={(e) =>
                        setCustomElectricity({
                          ...customElectricity,
                          electricitySavedKwh: Math.max(0, parseFloat(e.target.value) || 0),
                        })
                      }
                      className="w-full text-xs rounded border border-border p-2 bg-white"
                    />
                    <span className="text-[11px] text-muted-foreground">
                      Tip: Raising AC thermostat from 20°C to 24°C saves ~6%/°C (~45 kWh/month engineering estimate; varies by room insulation and climate). Replacing 5 incandescent bulbs with LEDs saves ~20-38 kWh/month.
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-charcoal-700">
                      Applicable Grid Emission Factor
                    </label>
                    <div className="p-2.5 rounded bg-white border border-border text-xs text-charcoal-800">
                      <span className="font-semibold">0.675 kg CO2/kWh</span> (CEA India Power Sector Baseline Database v22.0, Generation-Weighted Average including RES for FY 2025–26; excludes T&D losses)
                    </div>
                  </div>
                </div>

                {/* Calculation breakdown */}
                <div className="rounded-lg bg-offwhite-surface/80 border border-border p-4 space-y-3">
                  <h3 className="text-xs font-bold text-charcoal-800 uppercase tracking-wider">
                    Deterministic Output & Steps
                  </h3>

                  {calcEnergyResult ? (
                    <div className="space-y-3 text-xs">
                      <div className="p-3 bg-white rounded border border-border space-y-1">
                        <span className="text-[11px] text-muted-foreground block">
                          Avoided Monthly Grid Generation Emissions
                        </span>
                        <span className="text-2xl font-black text-amber-700">
                          {calcEnergyResult.displayAvoided}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-charcoal-700">
                        {calcEnergyResult.steps.map((step, idx) => (
                          <div key={idx} className="flex justify-between items-center text-[11px] border-b border-border/40 pb-1">
                            <span className="text-muted-foreground">{step.description}:</span>
                            <span className="font-semibold text-charcoal-900">
                              {step.resultValue} {step.resultUnit}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="text-[10px] text-muted-foreground pt-1">
                        <strong>Source Provenance: </strong>
                        Central Electricity Authority (CEA), Ministry of Power, Government of India.
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Enter a non-negative electricity savings amount.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* 3. Waste Calculator */}
            {calculatorTab === "waste" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-charcoal-900">
                    Waste Diversion Parameters
                  </h3>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-charcoal-700">
                      Item Category
                    </label>
                    <select
                      value={customWaste.itemType}
                      onChange={(e) =>
                        setCustomWaste({
                          ...customWaste,
                          itemType: e.target.value as any,
                        })
                      }
                      className="w-full text-xs rounded border border-border p-2 bg-white"
                    >
                      <option value="reusable_water_bottle">
                        Single-Use 500ml PET Water Bottles (~0.044 kg CO2e / bottle, illustrative 18.5g benchmark, EPA WARM v15 resin factor)
                      </option>
                      <option value="reusable_shopping_bag">
                        Single-Use HDPE Plastic Carry Bags (~0.009 kg CO2e / bag, illustrative 5.5g benchmark, EPA WARM v15 current mix)
                      </option>
                      <option value="composting_organic">
                        Kitchen Organic Scraps Composting (Qualitative Methane Prevention)
                      </option>
                      <option value="general_waste_reduction">
                        General Waste Minimization (Qualitative Resource Conservation)
                      </option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-charcoal-700">
                      Number of Items Avoided (Per Month)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="1000"
                      value={customWaste.countAvoided}
                      onChange={(e) =>
                        setCustomWaste({
                          ...customWaste,
                          countAvoided: Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className="w-full text-xs rounded border border-border p-2 bg-white"
                    />
                  </div>
                </div>

                {/* Calculation breakdown */}
                <div className="rounded-lg bg-offwhite-surface/80 border border-border p-4 space-y-3">
                  <h3 className="text-xs font-bold text-charcoal-800 uppercase tracking-wider">
                    Deterministic Output & Steps
                  </h3>

                  {calcWasteResult ? (
                    <div className="space-y-3 text-xs">
                      <div className="p-3 bg-white rounded border border-border space-y-1">
                        <span className="text-[11px] text-muted-foreground block">
                          Avoided Packaging Carbon Footprint
                        </span>
                        <span className="text-2xl font-black text-emerald-700">
                          {calcWasteResult.displayAvoided}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-charcoal-700">
                        {calcWasteResult.steps.map((step, idx) => (
                          <div key={idx} className="flex justify-between items-center text-[11px] border-b border-border/40 pb-1">
                            <span className="text-muted-foreground">{step.description}:</span>
                            <span className="font-semibold text-charcoal-900">
                              {step.resultValue} {step.resultUnit}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="text-[10px] text-muted-foreground pt-1 space-y-0.5">
                        <p>
                          <strong>Source Provenance: </strong>
                          {calcWasteResult.isQualitativeOnly
                            ? "Qualitative ecological best practice (zero fabricated numerical factor)."
                            : "US EPA Waste Reduction Model (WARM) v15 resin factor × illustrative item mass (avoided raw-material acquisition & manufacturing; conversion emissions not separately quantified; US model baseline)."}
                        </p>
                        {!calcWasteResult.isQualitativeOnly && (
                          <p className="text-[9.5px] text-muted-foreground/90 italic">
                            Mass assumption: 18.5g (PET) / 5.5g (HDPE) is an illustrative project benchmark, not an externally verified or certified industry average.
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Enter non-negative item count to evaluate.
                    </p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* SECTION D: Personalized Sustainability Plan */}
      <section aria-labelledby="personalized-plan-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2
              id="personalized-plan-heading"
              className="text-lg font-bold text-charcoal-900 flex items-center gap-2"
            >
              <Sparkles className="h-5 w-5 text-mint-600" />
              <span>Personalized Sustainability Plan</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Structured recommendations generated by Gemini AI with verified deterministic fallback.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {data?.isAiGenerated ? (
              <Badge className="bg-mint-100 text-mint-900 border-mint-300 text-[11px]">
                <Sparkles className="h-3 w-3 mr-1 text-mint-600" />
                AI-Personalized
              </Badge>
            ) : (
              <Badge variant="outline" className="text-[11px] bg-slate-50 text-slate-700 border-slate-300">
                <ShieldCheck className="h-3 w-3 mr-1 text-slate-600" />
                Verified Deterministic Plan
              </Badge>
            )}
          </div>
        </div>

        {plan ? (
          <div className="space-y-4">
            {/* Executive Summary */}
            <Card className="border-forest-200 bg-forest-50/30">
              <CardContent className="p-4 space-y-2 text-xs">
                <span className="font-semibold text-forest-950 block text-sm">
                  Executive Assessment:
                </span>
                <p className="text-charcoal-800 leading-relaxed">{plan.summary}</p>
              </CardContent>
            </Card>

            {/* Quick Wins & Long-Term Habits */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="border-border">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-bold text-forest-800 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-forest-700" />
                    <span>Immediate Quick Wins</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-charcoal-700 space-y-2 pt-0">
                  <ul className="space-y-1.5 pl-4 list-disc">
                    {plan.quickWins.map((win, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {win}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              <Card className="border-border">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-bold text-blue-800 uppercase tracking-wider flex items-center gap-1.5">
                    <TrendingDown className="h-4 w-4 text-blue-700" />
                    <span>Long-Term Habits</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-charcoal-700 space-y-2 pt-0">
                  <ul className="space-y-1.5 pl-4 list-disc">
                    {plan.longTermHabits.map((habit, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {habit}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>

            {/* Plan Recommendations Grid */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-charcoal-800 uppercase tracking-wider">
                Tailored Action Recommendations
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {plan.recommendations.map((rec, idx) => (
                  <Card key={idx} className="border-border bg-white">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {rec.category.replace("_", " ")}
                        </span>
                        {rec.isCalculated && typeof rec.estimatedAvoidedKgCO2e === "number" ? (
                          <Badge variant="outline" className="text-[10px] bg-forest-50 text-forest-800 border-forest-200">
                            ~{rec.estimatedAvoidedKgCO2e.toFixed(2)} kg CO2e avoided
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] bg-slate-50 text-slate-600 border-slate-200">
                            Qualitative Benefit
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-sm font-semibold text-charcoal-900 pt-1">
                        {rec.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs space-y-2 pt-0 text-charcoal-700">
                      <p className="leading-relaxed">{rec.practicalGuidance}</p>
                      <div className="text-[11px] text-muted-foreground pt-1 border-t border-border/50">
                        <span className="font-medium text-charcoal-800">Benefit: </span>
                        {rec.environmentalBenefit}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            {/* Plan Distinction Note */}
            <div className="rounded-lg border border-border bg-offwhite-surface/60 p-4 text-xs text-charcoal-700 space-y-1.5">
              <span className="font-semibold text-charcoal-900 block">
                Atmospheric & Scientific Distinction:
              </span>
              <p className="leading-relaxed">{plan.distinctionNote}</p>
            </div>

            {/* Scientific Limitations */}
            <div className="rounded-lg border border-border/60 bg-offwhite-surface/40 p-4 text-[11px] text-muted-foreground space-y-1">
              <span className="font-semibold text-charcoal-800 block">
                Scientific Assumptions & Estimation Boundaries:
              </span>
              <ul className="list-disc pl-4 space-y-0.5">
                {plan.limitations.map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-border p-6 text-center text-xs text-muted-foreground">
            Plan generation is loading or offline. Click Recompute Ledger to refresh.
          </div>
        )}
      </section>

      {/* SECTION E: Progress Tracking */}
      <section aria-labelledby="progress-tracking-heading" className="space-y-4">
        <div>
          <h2
            id="progress-tracking-heading"
            className="text-lg font-bold text-charcoal-900 flex items-center gap-2"
          >
            <CheckCircle2 className="h-5 w-5 text-forest-700" />
            <span>Progress Tracking & Habit Ledger</span>
          </h2>
          <p className="text-xs text-muted-foreground">
            Personal self-tracking ledger. Tracked activities represent self-reported habits and do not constitute certified carbon credits or independently verified reductions.
          </p>
        </div>

        <Card className="border-border">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <CardTitle className="text-sm font-semibold text-charcoal-900">
                Action Completion Status
              </CardTitle>
              <div className="text-xs font-medium text-forest-800">
                {completedTrackedCount} of {actions.length} catalog actions completed ({progressPct}%)
              </div>
            </div>

            {/* Accessible Progress Bar */}
            <div
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Sustainable action completion percentage"
              className="w-full bg-slate-100 rounded-full h-2.5 mt-2 overflow-hidden border border-border/40"
            >
              <div
                className="bg-forest-700 h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </CardHeader>

          <CardContent className="space-y-3 pt-0">
            <div className="divide-y divide-border/60">
              {actions.map((action) => {
                const isCompleted = isActionCompleted(action.id);
                return (
                  <div
                    key={action.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        onClick={() => toggleTracked(action.id)}
                        className="text-forest-700 hover:text-forest-900 shrink-0 focus:outline-none focus:ring-1 focus:ring-forest-600 rounded"
                        aria-label={`Toggle ${action.title} completion`}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="h-4 w-4 text-green-600" />
                        ) : (
                          <Circle className="h-4 w-4 text-muted-foreground" />
                        )}
                      </button>
                      <span
                        className={`truncate font-medium ${
                          isCompleted
                            ? "line-through text-muted-foreground"
                            : "text-charcoal-800"
                        }`}
                      >
                        {action.title}
                      </span>
                    </div>

                    <span className="text-[10px] text-muted-foreground uppercase shrink-0">
                      {action.category.replace("_", " ")}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

// Re-export alias for backward compatibility
export const ImpactShell = SustainableImpactShell;
