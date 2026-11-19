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
import {
  CalendarDays,
  Sparkles,
  RefreshCw,
  AlertTriangle,
  MapPin,
  Shield,
  Info,
  CheckCircle2,
  XCircle,
  Home,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  Train,
  Leaf,
  SlidersHorizontal,
  Clock,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import { useDailyRoutine } from "@/hooks/use-daily-routine";
import { MONITORED_URBAN_CENTERS } from "@/lib/aq/location-resolver";
import { DailyPeriod, PeriodRoutinePlan } from "@/types/routine";
import { HouseholdType, CommuteMode, OutdoorActivityFrequency } from "@/types/assistant";

export function RoutineShell() {
  const {
    routine,
    isLoading,
    error,
    errorCode,
    selectedLocation,
    setSelectedLocation,
    preferences,
    setPreferences,
    generateRoutine,
    retry,
    reset,
  } = useDailyRoutine();

  const [showPreferences, setShowPreferences] = useState(false);

  const handleLocationChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const found = MONITORED_URBAN_CENTERS.find((c) => c.id === e.target.value);
    if (found) {
      setSelectedLocation({
        id: found.id,
        label: found.label,
        city: found.city || found.label,
        latitude: found.latitude,
        longitude: found.longitude,
      });
    }
  };

  const getPeriodIcon = (period: DailyPeriod) => {
    switch (period) {
      case "morning":
        return <Sunrise className="h-5 w-5 text-amber-600" />;
      case "afternoon":
        return <Sun className="h-5 w-5 text-amber-500" />;
      case "evening":
        return <Sunset className="h-5 w-5 text-rose-500" />;
      case "night":
        return <Moon className="h-5 w-5 text-indigo-600" />;
    }
  };

  const getPeriodBadge = (period: DailyPeriod) => {
    switch (period) {
      case "morning":
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded text-xs border border-amber-200">
            <Sunrise className="h-3 w-3" /> Morning (06:00 – 12:00)
          </span>
        );
      case "afternoon":
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded text-xs border border-amber-200">
            <Sun className="h-3 w-3" /> Afternoon (12:00 – 17:00)
          </span>
        );
      case "evening":
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-rose-800 bg-rose-50 px-2 py-0.5 rounded text-xs border border-rose-200">
            <Sunset className="h-3 w-3" /> Evening (17:00 – 21:00)
          </span>
        );
      case "night":
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded text-xs border border-indigo-200">
            <Moon className="h-3 w-3" /> Night (21:00 – 06:00)
          </span>
        );
    }
  };

  const getConfidenceBadge = (confidence: string) => {
    switch (confidence) {
      case "high":
        return (
          <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-800 border-emerald-200">
            High Confidence
          </Badge>
        );
      case "moderate":
        return (
          <Badge variant="outline" className="text-xs bg-amber-50 text-amber-800 border-amber-200">
            Moderate Confidence
          </Badge>
        );
      case "low":
        return (
          <Badge variant="outline" className="text-xs bg-rose-50 text-rose-800 border-rose-200">
            Low (Heuristic / General)
          </Badge>
        );
      default:
        return null;
    }
  };

  const getDataAvailabilityBadge = (status: string) => {
    switch (status) {
      case "full_forecast":
        return (
          <Badge className="bg-emerald-600 text-white hover:bg-emerald-700 text-xs gap-1">
            <CheckCircle2 className="h-3 w-3" /> 24-Hour Forecast Verified
          </Badge>
        );
      case "current_only":
        return (
          <Badge className="bg-amber-600 text-white hover:bg-amber-700 text-xs gap-1">
            <AlertTriangle className="h-3 w-3" /> Instantaneous Only (Forecast Absent)
          </Badge>
        );
      case "telemetry_unavailable":
        return (
          <Badge className="bg-rose-600 text-white hover:bg-rose-700 text-xs gap-1">
            <Info className="h-3 w-3" /> Educational Fallback (Offline)
          </Badge>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Configuration & Trigger Bar */}
      <Card className="border-forest-200 shadow-sm">
        <CardContent className="p-4 md:p-6 space-y-4">
          <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
            {/* Grounded Location Selector */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 bg-offwhite-surface border border-forest-200 rounded-lg px-3 py-2 text-sm shadow-sm">
                <MapPin className="h-4 w-4 text-forest-700 shrink-0" />
                <span className="font-semibold text-forest-950 text-xs md:text-sm">
                  Grounded Location:
                </span>
                <select
                  aria-label="Select grounded city for daily routine"
                  value={selectedLocation.id}
                  onChange={handleLocationChange}
                  disabled={isLoading}
                  className="bg-transparent font-medium text-forest-900 border-none outline-none focus:ring-1 focus:ring-forest-600 cursor-pointer text-xs md:text-sm"
                >
                  {MONITORED_URBAN_CENTERS.map((center) => (
                    <option key={center.id} value={center.id}>
                      {center.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Preferences Toggle */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowPreferences((prev) => !prev)}
                className="gap-1.5 border-forest-300 text-forest-800 hover:bg-forest-50"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-forest-700" />
                <span>{showPreferences ? "Hide Profile" : "Personalize Routine"}</span>
              </Button>
            </div>

            {/* Action Button */}
            <div className="flex items-center gap-2">
              {routine && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={reset}
                  disabled={isLoading}
                  className="text-xs text-muted-foreground hover:text-forest-900"
                >
                  Clear Plan
                </Button>
              )}
              <Button
                onClick={generateRoutine}
                disabled={isLoading}
                className="bg-forest-800 hover:bg-forest-900 text-white gap-2 font-medium shadow-sm transition-all"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Analyzing Forecast & Planning...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-mint-300" />
                    <span>Generate Daily Plan</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Collapsible Preferences Panel */}
          {showPreferences && (
            <div className="pt-4 border-t border-forest-100 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs bg-forest-50/50 p-4 rounded-lg">
              <div>
                <label className="font-semibold text-forest-950 block mb-1">
                  Household Structure
                </label>
                <select
                  value={preferences.householdType || "family"}
                  onChange={(e) =>
                    setPreferences((prev) => ({
                      ...prev,
                      householdType: e.target.value as HouseholdType,
                    }))
                  }
                  className="w-full bg-white border border-forest-200 rounded px-2.5 py-1.5 text-forest-900 focus:outline-none focus:ring-1 focus:ring-forest-600"
                >
                  <option value="family">Family with Children</option>
                  <option value="elderly_household">Elderly / Vulnerable Household</option>
                  <option value="individual">Solo Adult / Individual</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-forest-950 block mb-1">
                  Primary Commute Mode
                </label>
                <select
                  value={preferences.commuteMode || "public_transport"}
                  onChange={(e) =>
                    setPreferences((prev) => ({
                      ...prev,
                      commuteMode: e.target.value as CommuteMode,
                    }))
                  }
                  className="w-full bg-white border border-forest-200 rounded px-2.5 py-1.5 text-forest-900 focus:outline-none focus:ring-1 focus:ring-forest-600"
                >
                  <option value="public_transport">Metro / Public Transit</option>
                  <option value="car">Car (Single Occupancy / Cab)</option>
                  <option value="walking">Walking / Active Commuter</option>
                  <option value="cycling">Cycling</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-forest-950 block mb-1">
                  Outdoor Activity Frequency
                </label>
                <select
                  value={preferences.outdoorActivityFrequency || "occasional"}
                  onChange={(e) =>
                    setPreferences((prev) => ({
                      ...prev,
                      outdoorActivityFrequency: e.target.value as OutdoorActivityFrequency,
                    }))
                  }
                  className="w-full bg-white border border-forest-200 rounded px-2.5 py-1.5 text-forest-900 focus:outline-none focus:ring-1 focus:ring-forest-600"
                >
                  <option value="daily">Daily Outdoor Fitness / Runs</option>
                  <option value="occasional">Occasional Outdoor Walks</option>
                  <option value="rare">Rare / Mostly Indoor Activity</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="font-semibold text-forest-950 block mb-1">
                  Specific Household Conditions (Optional, max 200 chars)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  placeholder="e.g., Toddler at home, morning school run, asthma history..."
                  value={preferences.notes || ""}
                  onChange={(e) =>
                    setPreferences((prev) => ({
                      ...prev,
                      notes: e.target.value,
                    }))
                  }
                  className="w-full bg-white border border-forest-200 rounded px-3 py-1.5 text-forest-900 focus:outline-none focus:ring-1 focus:ring-forest-600"
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ERROR STATE */}
      {error && (
        <Card className="border-rose-300 bg-rose-50/70">
          <CardContent className="p-4 md:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-semibold text-rose-950 text-sm">
                  Daily Routine Generation Failed
                </h4>
                <p className="text-xs text-rose-800 mt-0.5">{error}</p>
                {errorCode && (
                  <span className="inline-block font-mono text-[10px] text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded mt-1.5">
                    Code: {errorCode}
                  </span>
                )}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={retry}
              className="border-rose-300 text-rose-900 hover:bg-rose-100 shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Try Again
            </Button>
          </CardContent>
        </Card>
      )}

      {/* LOADING SKELETON */}
      {isLoading && (
        <div className="space-y-4 animate-pulse">
          <div className="h-28 bg-forest-100/60 rounded-xl border border-forest-200" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-64 bg-forest-100/40 rounded-xl border border-forest-200" />
            <div className="h-64 bg-forest-100/40 rounded-xl border border-forest-200" />
            <div className="h-64 bg-forest-100/40 rounded-xl border border-forest-200" />
            <div className="h-64 bg-forest-100/40 rounded-xl border border-forest-200" />
          </div>
          <div className="h-36 bg-forest-100/40 rounded-xl border border-forest-200" />
        </div>
      )}

      {/* EMPTY STATE */}
      {!routine && !isLoading && !error && (
        <Card className="border-dashed border-2 border-forest-200 bg-offwhite-surface/40">
          <CardContent className="p-8 md:p-12 text-center max-w-xl mx-auto space-y-4">
            <div className="h-12 w-12 rounded-full bg-forest-100 text-forest-800 flex items-center justify-center mx-auto">
              <CalendarDays className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-semibold text-lg text-forest-950">
                Personalized Diurnal Smog Schedule
              </h3>
              <p className="text-sm text-muted-foreground">
                Generate an optimized daily plan aligning your commute, workouts,
                indoor filtration, and errands with predictive clean-air windows in{" "}
                <span className="font-medium text-forest-900">
                  {selectedLocation.label}
                </span>.
              </p>
            </div>
            <div className="pt-2">
              <Button
                onClick={generateRoutine}
                className="bg-forest-800 hover:bg-forest-900 text-white gap-2 font-medium shadow-sm"
              >
                <Sparkles className="h-4 w-4 text-mint-300" />
                Generate Daily Routine
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ROUTINE RESULT PRESENTATION */}
      {routine && !isLoading && (
        <div className="space-y-6">
          {/* Executive Summary & Header */}
          <Card className="border-forest-300 shadow-sm bg-gradient-to-r from-forest-50/60 to-white">
            <CardHeader className="pb-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-xl font-bold text-forest-950">
                      Daily Routine: {routine.locationLabel}
                    </CardTitle>
                    {getDataAvailabilityBadge(routine.dataAvailability)}
                  </div>
                  <CardDescription className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-forest-700" />
                    <span>Plan for {routine.date}</span>
                    <span>•</span>
                    <span>Generated {new Date(routine.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="p-4 bg-white rounded-lg border border-forest-200 text-sm text-forest-900 leading-relaxed shadow-xs">
                {routine.overallSummary}
              </div>
            </CardContent>
          </Card>

          {/* Diurnal Windows (Morning, Afternoon, Evening, Night) */}
          <div>
            <h3 className="text-base font-bold text-forest-950 mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4 text-forest-700" />
              Diurnal Exposure Windows
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(["morning", "afternoon", "evening", "night"] as DailyPeriod[]).map(
                (periodKey) => {
                  const plan: PeriodRoutinePlan = routine[periodKey];
                  if (!plan) return null;

                  return (
                    <Card
                      key={periodKey}
                      className="border-forest-200 shadow-sm hover:border-forest-300 transition-all flex flex-col justify-between"
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {getPeriodIcon(periodKey)}
                            {getPeriodBadge(periodKey)}
                          </div>
                          {getConfidenceBadge(plan.confidence)}
                        </div>
                        <div className="mt-2 text-xs font-medium text-forest-900 bg-forest-50/70 p-2 rounded border border-forest-100">
                          {plan.airQualityContext}
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-3.5 text-xs flex-1">
                        {/* Recommended Activities */}
                        <div>
                          <span className="font-semibold text-emerald-900 flex items-center gap-1 mb-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            Recommended Activities:
                          </span>
                          <ul className="space-y-1 pl-4 list-disc text-forest-900">
                            {plan.recommendedActivities.map((act, i) => (
                              <li key={i}>{act}</li>
                            ))}
                          </ul>
                        </div>

                        {/* Activities to Avoid */}
                        <div>
                          <span className="font-semibold text-rose-900 flex items-center gap-1 mb-1.5">
                            <XCircle className="h-3.5 w-3.5 text-rose-600" />
                            Activities to Avoid:
                          </span>
                          <ul className="space-y-1 pl-4 list-disc text-rose-900">
                            {plan.activitiesToAvoid.map((act, i) => (
                              <li key={i}>{act}</li>
                            ))}
                          </ul>
                        </div>

                        {/* Indoor vs Outdoor Guidance Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-forest-100">
                          <div className="bg-offwhite-surface p-2.5 rounded border border-border">
                            <span className="font-semibold text-forest-950 flex items-center gap-1 mb-1">
                              <Home className="h-3 w-3 text-forest-700" />
                              Indoor Actions:
                            </span>
                            <ul className="space-y-0.5 text-[11px] text-muted-foreground list-disc pl-3">
                              {plan.indoorActions.map((act, i) => (
                                <li key={i}>{act}</li>
                              ))}
                            </ul>
                          </div>

                          <div className="bg-offwhite-surface p-2.5 rounded border border-border">
                            <span className="font-semibold text-forest-950 flex items-center gap-1 mb-1">
                              <Shield className="h-3 w-3 text-forest-700" />
                              Outdoor Actions:
                            </span>
                            <ul className="space-y-0.5 text-[11px] text-muted-foreground list-disc pl-3">
                              {plan.outdoorActions.map((act, i) => (
                                <li key={i}>{act}</li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {/* Scientific Rationale */}
                        <div className="pt-2 text-[11px] text-muted-foreground italic border-t border-dashed border-border">
                          <span className="font-semibold not-italic text-forest-950">
                            Scientific Reasoning:{" "}
                          </span>
                          {plan.reasoning}
                        </div>
                      </CardContent>
                    </Card>
                  );
                }
              )}
            </div>
          </div>

          {/* Commute Recommendations & Indoor Action Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Commute Recommendations */}
            <Card className="border-forest-200 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold text-forest-950 flex items-center gap-2">
                  <Train className="h-4 w-4 text-forest-700" />
                  Commute & Mobility Strategy
                </CardTitle>
                <CardDescription className="text-xs">
                  Travel precautions, transit choices, and timing to reduce inhaled smog.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-xs text-forest-900">
                  {routine.commuteRecommendations.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <ChevronRight className="h-3.5 w-3.5 text-forest-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {/* Indoor Recommendations */}
            <Card className="border-forest-200 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold text-forest-950 flex items-center gap-2">
                  <Home className="h-4 w-4 text-forest-700" />
                  Indoor Air Quality & Ventilation
                </CardTitle>
                <CardDescription className="text-xs">
                  HEPA purification windows, door sealing, and humidity management.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-xs text-forest-900">
                  {routine.indoorRecommendations.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <ChevronRight className="h-3.5 w-3.5 text-forest-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* Sustainable Alternatives Card */}
          <Card className="border-mint-300 bg-mint-50/40 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold text-emerald-950 flex items-center gap-2">
                <Leaf className="h-4 w-4 text-emerald-700" />
                Sustainable Low-Emission Alternatives
              </CardTitle>
              <CardDescription className="text-xs text-emerald-800">
                Qualitative lifestyle choices that protect individual health while reducing community smog emissions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-emerald-950">
                {routine.sustainableAlternatives.map((alt, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-white rounded-lg border border-mint-200 flex items-start gap-2 shadow-2xs"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{alt}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Provenance, Data Sources & Scientific Limitations Footer */}
          <Card className="border-forest-200 bg-offwhite-surface text-xs text-muted-foreground">
            <CardContent className="p-4 md:p-5 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <Info className="h-4 w-4 text-forest-700 shrink-0" />
                  <span className="font-semibold text-forest-950">Data Provenance:</span>
                  <span>{routine.dataSources.join(", ")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-forest-950">Geographic Grounding:</span>
                  <span>{routine.locationLabel}</span>
                </div>
              </div>

              <div>
                <span className="font-semibold text-forest-950 block mb-1">
                  Scientific Rigor & Sensor Boundaries:
                </span>
                <ul className="space-y-1 list-disc pl-4 text-[11px] text-muted-foreground">
                  {routine.scientificLimitations.map((lim, idx) => (
                    <li key={idx}>{lim}</li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
