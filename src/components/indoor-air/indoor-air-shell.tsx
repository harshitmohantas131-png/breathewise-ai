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
import { useIndoorAir } from "@/hooks/use-indoor-air";
import { MONITORED_URBAN_CENTERS } from "@/lib/aq/location-resolver";
import {
  ROOM_PROTECTION_GUIDES,
  AIR_PURIFIER_EDUCATION,
  SCIENTIFIC_ATTRIBUTIONS,
  CARBON_MONOXIDE_SAFETY,
} from "@/lib/indoor/knowledge-base";
import {
  HomeType,
  VentilationType,
  AirPurifierCount,
  IndoorConcern,
  CookingFrequency,
  CleaningFrequency,
  RoomType,
} from "@/types/indoor-air";
import {
  Home,
  Wind,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Info,
  Sparkles,
  RefreshCw,
  Sliders,
  ExternalLink,
  Flame,
  Droplets,
  Bed,
  Utensils,
  Bath,
  BookOpen,
  Building,
} from "lucide-react";

const ROOM_ICONS: Record<RoomType, React.ReactNode> = {
  living_room: <Home className="h-4 w-4" />,
  bedroom: <Bed className="h-4 w-4" />,
  kitchen: <Utensils className="h-4 w-4" />,
  bathroom: <Bath className="h-4 w-4" />,
  study_kids_room: <BookOpen className="h-4 w-4" />,
};

export function IndoorAirShell() {
  const {
    data,
    isLoading,
    error,
    errorCode,
    selectedLocation,
    preferences,
    fetchIndoorGuide,
    retry,
    setSelectedLocation,
    setPreferences,
  } = useIndoorAir();

  const [activeRoomTab, setActiveRoomTab] = useState<RoomType>("living_room");

  const roomGuides = data?.roomGuides || ROOM_PROTECTION_GUIDES;
  const purifierEdu = data?.purifierEducation || AIR_PURIFIER_EDUCATION;
  const attributions = data?.scientificAttributions || SCIENTIFIC_ATTRIBUTIONS;
  const ventRec = data?.ventilationRecommendation;
  const personalizedPlan = data?.personalizedPlan;

  return (
    <div className="space-y-8">
      {/* 1. Header Control Panel */}
      <Card className="border-forest-200 bg-white shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Home className="h-6 w-6 text-forest-700" />
                <CardTitle className="text-xl font-bold text-forest-950">
                  Indoor Air Quality & Protection Guide
                </CardTitle>
              </div>
              <CardDescription className="mt-1 text-sm text-forest-700">
                Scientifically grounded indoor exposure reduction, deterministic ventilation advice, and room-by-room source control.
              </CardDescription>
            </div>

            {/* City Selector & Action Button */}
            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Select Monitored Urban Center"
                className="rounded-md border border-forest-200 bg-white px-3 py-2 text-sm text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-500"
                value={selectedLocation.id}
                onChange={(e) => {
                  const target = MONITORED_URBAN_CENTERS.find(
                    (c) => c.id === e.target.value
                  );
                  if (target) {
                    setSelectedLocation({
                      id: target.id,
                      label: target.label,
                      city: target.city || target.label,
                      latitude: target.latitude,
                      longitude: target.longitude,
                    });
                  }
                }}
              >
                {MONITORED_URBAN_CENTERS.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.label}
                  </option>
                ))}
              </select>

              <Button
                onClick={() => fetchIndoorGuide()}
                disabled={isLoading}
                className="bg-forest-700 hover:bg-forest-800 text-white flex items-center gap-2 text-sm"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Analyzing Telemetry...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate Personalized Guide
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Error Banner */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold">Unable to Generate Indoor Guide ({errorCode})</p>
            <p className="mt-1 text-red-700">{error}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={retry}
              className="mt-3 border-red-300 text-red-800 hover:bg-red-100"
            >
              Retry Generation
            </Button>
          </div>
        </div>
      )}

      {/* 2. Deterministic Ventilation Decision Engine Output */}
      {ventRec && (
        <Card
          className={`border-2 shadow-sm ${
            ventRec.status === "ventilate_when_appropriate"
              ? "border-emerald-500 bg-emerald-50/40"
              : ventRec.status === "use_filtered_ventilation_if_available"
              ? "border-cyan-500 bg-cyan-50/40"
              : ventRec.status === "keep_windows_closed_during_high_pollution"
              ? "border-amber-500 bg-amber-50/40"
              : "border-slate-400 bg-slate-50/40"
          }`}
        >
          <CardHeader className="pb-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wind
                  className={`h-5 w-5 ${
                    ventRec.status === "ventilate_when_appropriate"
                      ? "text-emerald-700"
                      : ventRec.status === "use_filtered_ventilation_if_available"
                      ? "text-cyan-700"
                      : ventRec.status === "keep_windows_closed_during_high_pollution"
                      ? "text-amber-700"
                      : "text-slate-700"
                  }`}
                />
                <CardTitle className="text-lg font-bold text-forest-950">
                  {ventRec.headline}
                </CardTitle>
              </div>
              <Badge
                className={`${
                  ventRec.status === "ventilate_when_appropriate"
                    ? "bg-emerald-600 text-white"
                    : ventRec.status === "use_filtered_ventilation_if_available"
                    ? "bg-cyan-600 text-white"
                    : ventRec.status === "keep_windows_closed_during_high_pollution"
                    ? "bg-amber-600 text-white"
                    : "bg-slate-600 text-white"
                }`}
              >
                {ventRec.status.replace(/_/g, " ").toUpperCase()}
              </Badge>
            </div>
            <p className="text-sm font-medium text-forest-800 mt-1">
              {ventRec.summary}
            </p>
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            <div className="rounded-md border border-forest-100 bg-white/80 p-3 text-xs text-forest-800">
              <span className="font-semibold text-forest-950">Grounded Rationale: </span>
              {ventRec.rationale}
            </div>

            <div className="rounded-md border border-forest-100 bg-white/80 p-3 text-xs text-forest-800">
              <span className="font-semibold text-forest-950">Outdoor Context: </span>
              {ventRec.outdoorConditionSummary}
            </div>

            {ventRec.cautions.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-forest-900 mb-1.5">
                  Critical Ventilation Cautions
                </h4>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-forest-800">
                  {ventRec.cautions.map((caution, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 bg-white/60 p-2 rounded border border-forest-100"
                    >
                      <Info className="h-4 w-4 text-forest-600 flex-shrink-0 mt-0.5" />
                      <span>{caution}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Crucial Indoor Buildup Warning */}
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-700 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Mandatory Source Exhaust Warning: </span>
                {ventRec.indoorBuildupWarning}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 3. Household Profile & Preferences (Privacy Preserving) */}
      <Card className="border-forest-200 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-forest-700" />
            <CardTitle className="text-base font-bold text-forest-950">
              Household Profile & Practical Configuration
            </CardTitle>
          </div>
          <CardDescription className="text-xs text-forest-600">
            Customize recommendations based on practical housing factors. Zero health or medical history is requested or collected.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            {/* Home Type */}
            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">
                Housing Type
              </label>
              <select
                aria-label="Housing Type"
                value={preferences.homeType || "apartment"}
                onChange={(e) =>
                  setPreferences((prev) => ({
                    ...prev,
                    homeType: e.target.value as HomeType,
                  }))
                }
                className="w-full rounded-md border border-forest-200 bg-white px-3 py-2 text-xs text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-500"
              >
                <option value="apartment">Apartment / High-rise</option>
                <option value="independent_house">Independent House / Villa</option>
                <option value="other">Other Living Structure</option>
              </select>
            </div>

            {/* Ventilation Type */}
            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">
                Ventilation Configuration
              </label>
              <select
                aria-label="Ventilation Configuration"
                value={preferences.ventilationType || "windows_only"}
                onChange={(e) =>
                  setPreferences((prev) => ({
                    ...prev,
                    ventilationType: e.target.value as VentilationType,
                  }))
                }
                className="w-full rounded-md border border-forest-200 bg-white px-3 py-2 text-xs text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-500"
              >
                <option value="windows_only">Windows Only (Natural)</option>
                <option value="exhaust_fans">Windows + Local Exhaust Fans</option>
                <option value="mechanical_ventilation">Mechanical Ventilation (HVAC/TFA)</option>
                <option value="mixed">Mixed System</option>
              </select>
            </div>

            {/* Air Purifier Count */}
            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">
                Air Purifiers in Home
              </label>
              <select
                aria-label="Air Purifiers in Home"
                value={preferences.airPurifierCount || "none"}
                onChange={(e) =>
                  setPreferences((prev) => ({
                    ...prev,
                    airPurifierCount: e.target.value as AirPurifierCount,
                  }))
                }
                className="w-full rounded-md border border-forest-200 bg-white px-3 py-2 text-xs text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-500"
              >
                <option value="none">None (No Air Purifiers)</option>
                <option value="one">One Portable Purifier</option>
                <option value="multiple">Multiple Purifiers</option>
              </select>
            </div>

            {/* Primary Concern */}
            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">
                Primary Indoor Concern
              </label>
              <select
                aria-label="Primary Indoor Concern"
                value={preferences.primaryConcern || "general_iaq"}
                onChange={(e) =>
                  setPreferences((prev) => ({
                    ...prev,
                    primaryConcern: e.target.value as IndoorConcern,
                  }))
                }
                className="w-full rounded-md border border-forest-200 bg-white px-3 py-2 text-xs text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-500"
              >
                <option value="outdoor_infiltration">Outdoor Smog Infiltration</option>
                <option value="cooking_smoke">Cooking Smoke & Oil Aerosols</option>
                <option value="dust">Dust & Resuspension</option>
                <option value="general_iaq">General Indoor Air Quality</option>
              </select>
            </div>

            {/* Cooking Frequency */}
            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">
                Cooking Frequency (Tadka / Frying)
              </label>
              <select
                aria-label="Cooking Frequency"
                value={preferences.cookingFrequency || "moderate"}
                onChange={(e) =>
                  setPreferences((prev) => ({
                    ...prev,
                    cookingFrequency: e.target.value as CookingFrequency,
                  }))
                }
                className="w-full rounded-md border border-forest-200 bg-white px-3 py-2 text-xs text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-500"
              >
                <option value="light">Light (Boiling / Steaming / Minimal Oil)</option>
                <option value="moderate">Moderate (Daily Frying / Tadka)</option>
                <option value="heavy">Heavy (Frequent High-Heat Frying)</option>
              </select>
            </div>

            {/* Cleaning Frequency */}
            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">
                Flooring Cleaning Routine
              </label>
              <select
                aria-label="Flooring Cleaning Routine"
                value={preferences.cleaningFrequency || "daily"}
                onChange={(e) =>
                  setPreferences((prev) => ({
                    ...prev,
                    cleaningFrequency: e.target.value as CleaningFrequency,
                  }))
                }
                className="w-full rounded-md border border-forest-200 bg-white px-3 py-2 text-xs text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-500"
              >
                <option value="daily">Daily Wet Mopping</option>
                <option value="few_times_week">2-3 Times a Week</option>
                <option value="weekly">Weekly Cleaning</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4. Personalized AI Protection Plan (when available) */}
      {personalizedPlan && (
        <Card className="border-forest-400 bg-forest-50/30 shadow-md">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-forest-800" />
              <CardTitle className="text-lg font-bold text-forest-950">
                Personalized Indoor Protection Plan
              </CardTitle>
            </div>
            <CardDescription className="text-xs text-forest-700">
              Generated by Gemini 3.8 Flash • Grounded strictly in verified telemetry and household configuration.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Executive Summary */}
            <div className="rounded-lg border border-forest-200 bg-white p-4 text-sm text-forest-900">
              <p className="font-semibold text-forest-950 mb-1">Protection Strategy Overview:</p>
              <p>{personalizedPlan.summary}</p>
            </div>

            {/* Priority Actions */}
            <div>
              <h4 className="text-sm font-bold text-forest-950 mb-3 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Immediate Priority Actions
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {personalizedPlan.priorityActions.map((action, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 rounded-md border border-emerald-100 bg-emerald-50/50 p-3 text-xs text-forest-900"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <span>{action}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Room-Specific Tailored Advice */}
            {personalizedPlan.roomSpecificAdvice.length > 0 && (
              <div>
                <h4 className="text-sm font-bold text-forest-950 mb-3 flex items-center gap-2">
                  <Building className="h-4 w-4 text-forest-700" />
                  Targeted Room-by-Room Recommendations
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {personalizedPlan.roomSpecificAdvice.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-md border border-forest-200 bg-white p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-forest-900">
                        {ROOM_ICONS[item.room] || <Home className="h-4 w-4" />}
                        <span>{item.roomName}</span>
                      </div>
                      <p className="text-xs text-forest-700 leading-relaxed">
                        {item.advice}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Purifier Optimization & Maintenance Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Purifier Optimization */}
              <div className="rounded-lg border border-forest-200 bg-white p-4 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-forest-950 flex items-center gap-1.5">
                  <Wind className="h-4 w-4 text-forest-700" />
                  Purifier Runtime & Placement Strategy
                </h4>
                <ul className="space-y-1.5 text-xs text-forest-800">
                  {personalizedPlan.purifierOptimizationPlan.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-forest-500">•</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Maintenance Checklist */}
              <div className="rounded-lg border border-forest-200 bg-white p-4 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-forest-950 flex items-center gap-1.5">
                  <Sliders className="h-4 w-4 text-forest-700" />
                  Household Filtration Maintenance Checklist
                </h4>
                <ul className="space-y-1.5 text-xs text-forest-800">
                  {personalizedPlan.maintenanceChecklist.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-forest-500">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Limitations & Scientific Disclaimers */}
            <div className="rounded-md border border-forest-200 bg-forest-50/70 p-3 text-xs text-forest-800">
              <span className="font-semibold text-forest-950">Scientific Boundaries & Telemetry Scope: </span>
              <ul className="list-disc list-inside mt-1 space-y-1">
                {personalizedPlan.limitations.map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 5. Comprehensive Room-by-Room Protection Reference Guide */}
      <Card className="border-forest-200 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Building className="h-5 w-5 text-forest-700" />
            <CardTitle className="text-lg font-bold text-forest-950">
              Room-by-Room Indoor Protection Reference
            </CardTitle>
          </div>
          <CardDescription className="text-xs text-forest-600">
            Actionable pollution source control, ventilation management, and maintenance protocols for every living zone.
          </CardDescription>

          {/* Room Navigation Tabs */}
          <div className="flex flex-wrap gap-2 pt-2">
            {roomGuides.map((guide) => (
              <button
                key={guide.room}
                onClick={() => setActiveRoomTab(guide.room)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeRoomTab === guide.room
                    ? "bg-forest-700 text-white"
                    : "bg-forest-50 text-forest-800 hover:bg-forest-100 border border-forest-200"
                }`}
              >
                {ROOM_ICONS[guide.room]}
                <span>{guide.roomName}</span>
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent>
          {(() => {
            const currentGuide =
              roomGuides.find((g) => g.room === activeRoomTab) || roomGuides[0];
            return (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Sources of Pollution */}
                  <div className="rounded-md border border-red-100 bg-red-50/40 p-3.5 space-y-2">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-red-900 flex items-center gap-1.5">
                      <Flame className="h-4 w-4 text-red-600" />
                      Primary Pollution Sources in this Room
                    </h5>
                    <ul className="space-y-1 text-xs text-red-950">
                      {currentGuide.commonPollutionSources.map((source, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-red-500 font-bold">•</span>
                          <span>{source}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Actions to Avoid */}
                  <div className="rounded-md border border-amber-100 bg-amber-50/40 p-3.5 space-y-2">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                      <ShieldAlert className="h-4 w-4 text-amber-600" />
                      High-Exposure Actions to Avoid
                    </h5>
                    <ul className="space-y-1 text-xs text-amber-950">
                      {currentGuide.actionsToAvoid.map((avoid, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-amber-500 font-bold">•</span>
                          <span>{avoid}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Recommended Actions */}
                  <div className="rounded-md border border-forest-100 bg-forest-50/40 p-3.5 space-y-2">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-forest-900 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-forest-600" />
                      Recommended Source Control
                    </h5>
                    <ul className="space-y-1 text-xs text-forest-950">
                      {currentGuide.recommendedActions.map((action, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-forest-600">•</span>
                          <span>{action}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Ventilation Considerations */}
                  <div className="rounded-md border border-cyan-100 bg-cyan-50/40 p-3.5 space-y-2">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-cyan-900 flex items-center gap-1.5">
                      <Wind className="h-4 w-4 text-cyan-600" />
                      Ventilation Considerations
                    </h5>
                    <ul className="space-y-1 text-xs text-cyan-950">
                      {currentGuide.ventilationConsiderations.map((vent, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-cyan-600">•</span>
                          <span>{vent}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Maintenance Checklist */}
                  <div className="rounded-md border border-purple-100 bg-purple-50/40 p-3.5 space-y-2">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-purple-900 flex items-center gap-1.5">
                      <Sliders className="h-4 w-4 text-purple-600" />
                      Maintenance Checklist
                    </h5>
                    <ul className="space-y-1 text-xs text-purple-950">
                      {currentGuide.maintenanceChecklist.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-purple-600">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })()}
        </CardContent>
      </Card>

      {/* 6. Air Purifier Technical Education & Critical Ozone Warning */}
      <Card className="border-forest-200 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-forest-700" />
            <CardTitle className="text-lg font-bold text-forest-950">
              Air Purifier Science & Technology Guide
            </CardTitle>
          </div>
          <CardDescription className="text-xs text-forest-600">
            Authoritative standards on mechanical filtration, sizing, carbon adsorption, and ozone avoidance.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* HEPA Explanation */}
            <div className="rounded-md border border-forest-100 bg-offwhite-surface p-3.5 space-y-1">
              <h5 className="text-xs font-bold text-forest-950">
                True HEPA Mechanical Filtration
              </h5>
              <p className="text-xs text-forest-700 leading-relaxed">
                {purifierEdu.hepaExplanation}
              </p>
            </div>

            {/* CADR & ACH */}
            <div className="rounded-md border border-forest-100 bg-offwhite-surface p-3.5 space-y-1">
              <h5 className="text-xs font-bold text-forest-950">
                CADR (Clean Air Delivery Rate) & Sizing (ACH)
              </h5>
              <p className="text-xs text-forest-700 leading-relaxed">
                {purifierEdu.cadrAndAchGuide}
              </p>
            </div>

            {/* Filter Maintenance */}
            <div className="rounded-md border border-forest-100 bg-offwhite-surface p-3.5 space-y-1">
              <h5 className="text-xs font-bold text-forest-950">
                Filter Maintenance & Replacement Cycles
              </h5>
              <p className="text-xs text-forest-700 leading-relaxed">
                {purifierEdu.filterMaintenanceAndReplacement}
              </p>
            </div>

            {/* Activated Carbon Limits */}
            <div className="rounded-md border border-forest-100 bg-offwhite-surface p-3.5 space-y-1">
              <h5 className="text-xs font-bold text-forest-950">
                Activated Carbon Capabilities & Adsorption Limits
              </h5>
              <p className="text-xs text-forest-700 leading-relaxed">
                {purifierEdu.activatedCarbonCapabilitiesAndLimits}
              </p>
            </div>
          </div>

          {/* CRITICAL OZONE GENERATOR DANGER WARNING */}
          <div className="rounded-lg border-2 border-red-500 bg-red-50 p-4 text-xs text-red-950 space-y-2 shadow-sm">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-red-600" />
              <h5 className="font-bold text-red-900 text-sm">
                CRITICAL HEALTH WARNING: Prohibit Ozone Generators in Residential Spaces
              </h5>
            </div>
            <p className="leading-relaxed text-red-900">
              {purifierEdu.ozoneGeneratorWarning}
            </p>
          </div>

          {/* CARBON MONOXIDE (CO) SAFETY & EMERGENCY PROTOCOL */}
          <div className="rounded-lg border-2 border-amber-500 bg-amber-50/60 p-4 text-xs text-amber-950 space-y-3 shadow-sm">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-700" />
              <h5 className="font-bold text-amber-950 text-sm">
                Combustion Appliance Safety & Carbon Monoxide (CO) Protocol
              </h5>
            </div>
            <p className="leading-relaxed text-amber-900">
              {CARBON_MONOXIDE_SAFETY.properties}{" "}
              <span className="font-semibold text-amber-950">{CARBON_MONOXIDE_SAFETY.odorantClarification}</span>
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              <div className="rounded border border-amber-200 bg-white p-2.5 space-y-1">
                <span className="font-bold text-amber-950 block">Gas Water Heaters (Geysers)</span>
                <span className="text-[11px] text-amber-900 leading-snug block">
                  {CARBON_MONOXIDE_SAFETY.applianceDistinctions.gasWaterHeaters}
                </span>
              </div>
              <div className="rounded border border-amber-200 bg-white p-2.5 space-y-1">
                <span className="font-bold text-amber-950 block">Gas Stoves & Cooktops</span>
                <span className="text-[11px] text-amber-900 leading-snug block">
                  {CARBON_MONOXIDE_SAFETY.applianceDistinctions.gasStovesAndCooktops}
                </span>
              </div>
              <div className="rounded border border-amber-200 bg-white p-2.5 space-y-1">
                <span className="font-bold text-amber-950 block">Unvented Space Heaters</span>
                <span className="text-[11px] text-amber-900 leading-snug block">
                  {CARBON_MONOXIDE_SAFETY.applianceDistinctions.unventedCombustionHeaters}
                </span>
              </div>
            </div>
            <div className="rounded border border-red-300 bg-red-50 p-2.5 text-xs text-red-950">
              <span className="font-bold text-red-900 block mb-0.5">Life-Safety Emergency Action:</span>
              <p className="text-[11px] leading-relaxed text-red-900">
                {CARBON_MONOXIDE_SAFETY.emergencyAction}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 7. Scientific Attributions & External References */}
      <Card className="border-forest-200 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <ExternalLink className="h-5 w-5 text-forest-700" />
            <CardTitle className="text-base font-bold text-forest-950">
              Authoritative Scientific Citations & Public Guidelines
            </CardTitle>
          </div>
          <CardDescription className="text-xs text-forest-600">
            All guidance is mapped to official standards published by international health organizations and regulatory authorities.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {attributions.map((cite, idx) => (
              <a
                key={idx}
                href={cite.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-md border border-forest-100 bg-forest-50/30 p-3 hover:bg-forest-100/50 hover:border-forest-300 transition-colors block"
              >
                <div className="flex items-center justify-between font-semibold text-forest-900 group-hover:text-forest-950">
                  <span>{cite.sourceName}</span>
                  <ExternalLink className="h-3.5 w-3.5 text-forest-600 group-hover:text-forest-900" />
                </div>
                <div className="text-[11px] font-medium text-forest-700 mt-0.5">
                  {cite.organization}
                </div>
                <p className="text-[11px] text-forest-600 mt-1 line-clamp-2">
                  {cite.scope}
                </p>
              </a>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
