"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ActionCategory,
  CampaignStatus,
  IntendedParticipantGroup,
} from "@/types/community-action";
import { useCommunityActions } from "@/hooks/use-community-actions";
import {
  COMMUNITY_ACTIONS,
  getCommunityActionById,
} from "@/lib/community/action-library";
import {
  CampaignActivity,
  ParticipationRecord,
  CommunityRole,
} from "@/types/community-persistence";
import { CommunityPersistenceToolbar } from "./community-persistence-toolbar";
import { CampaignActivitiesView } from "./campaign-activities-view";
import { ParticipationLedgerView } from "./participation-ledger-view";
import { CampaignAnalyticsView } from "./campaign-analytics-view";
import { CommunityMembersView } from "./community-members-view";
import {
  Megaphone,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  Calendar,
  Users,
  Building,
  GraduationCap,
  Briefcase,
  User,
  Sparkles,
  RefreshCw,
  Clock,
  Layers,
  Leaf,
  PlusCircle,
  FileText,
  AlertCircle,
  Info,
  BarChart3,
  Shield,
} from "lucide-react";
import { cn } from "@/lib/utils";

type ActiveTab = "catalog" | "ai_advisor" | "campaigns";
type CampaignSubTab = "overview" | "activities" | "participations" | "analytics" | "members";

export function CommunityActionShell() {
  const {
    locations,
    selectedLocationId,
    setSelectedLocationId,
    activeObservation,
    isLoadingObservation,
    responseClassification,
    recommendedActions,
    actionPlan,
    isGeneratingPlan,
    planError,
    fetchActionPlan,
    campaigns,
    createCampaign,
    updateCampaignStatus,
    userRole,
    currentUserId,
    currentUserName,
    activeCommunityId,
    activeCommunityName,
    storageMode,
    switchPersona,
    isSwitchingPersona,
  } = useCommunityActions();

  const [activeTab, setActiveTab] = useState<ActiveTab>("catalog");

  // Persistent Campaign Detail & Sub-Tab States
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");
  const [campaignSubTab, setCampaignSubTab] = useState<CampaignSubTab>("overview");
  const [campaignActivities, setCampaignActivities] = useState<CampaignActivity[]>([]);
  const [campaignParticipations, setCampaignParticipations] = useState<ParticipationRecord[]>([]);
  const [isLoadingDetails, setIsLoadingDetails] = useState<boolean>(false);

  useEffect(() => {
    if (campaigns.length > 0 && !selectedCampaignId) {
      setSelectedCampaignId(campaigns[0].id);
    }
  }, [campaigns, selectedCampaignId]);

  const loadCampaignDetails = useCallback(async (campId: string) => {
    if (!campId) return;
    setIsLoadingDetails(true);
    try {
      const [actRes, partRes] = await Promise.all([
        fetch(`/api/community/campaigns/${campId}/activities`),
        fetch(`/api/community/participation?campaignId=${campId}`),
      ]);
      if (actRes.ok) {
        const actData = await actRes.json();
        setCampaignActivities(actData.activities || []);
      }
      if (partRes.ok) {
        const partData = await partRes.json();
        setCampaignParticipations(partData.records || []);
      }
    } catch (err) {
      console.error("Error loading campaign details:", err);
    } finally {
      setIsLoadingDetails(false);
    }
  }, []);

  useEffect(() => {
    if (selectedCampaignId) {
      loadCampaignDetails(selectedCampaignId);
    }
  }, [selectedCampaignId, loadCampaignDetails]);

  // Catalog filters
  const [selectedCategory, setSelectedCategory] = useState<ActionCategory | "all">("all");
  const [selectedGroup, setSelectedGroup] = useState<IntendedParticipantGroup | "all">("all");

  // AI Advisor form states
  const [advisorGroup, setAdvisorGroup] = useState<IntendedParticipantGroup>("rwa");
  const [advisorCategory, setAdvisorCategory] = useState<ActionCategory | "all">("all");
  const [advisorNotes, setAdvisorNotes] = useState<string>("");

  // Campaign creation form states
  const [isCreatingCampaign, setIsCreatingCampaign] = useState<boolean>(false);
  const [newCampTitle, setNewCampTitle] = useState<string>("");
  const [newCampObjective, setNewCampObjective] = useState<string>("");
  const [newCampGroup, setNewCampGroup] = useState<IntendedParticipantGroup>("rwa");
  const [newCampActionIds, setNewCampActionIds] = useState<string[]>([]);
  const [newCampStartDate, setNewCampStartDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [newCampEndDate, setNewCampEndDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split("T")[0];
  });
  const [newCampResources, setNewCampResources] = useState<string>("");
  const [newCampNotes, setNewCampNotes] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);

  // Quick action from catalog to campaign
  const handleAddActionToCampaign = (actionId: string) => {
    if (!newCampActionIds.includes(actionId)) {
      setNewCampActionIds((prev) => [...prev, actionId]);
    }
    setIsCreatingCampaign(true);
    setActiveTab("campaigns");
  };

  const handleCreateCampaignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (newCampActionIds.length === 0) {
      setFormError("Please select at least one action for this campaign.");
      return;
    }

    const resources = newCampResources
      .split(",")
      .map((r) => r.trim())
      .filter((r) => r.length > 0);

    const result = await createCampaign({
      title: newCampTitle,
      objective: newCampObjective,
      targetParticipantGroup: newCampGroup,
      selectedActionIds: newCampActionIds,
      startDate: newCampStartDate,
      endDate: newCampEndDate,
      requiredResources: resources,
      notes: newCampNotes,
    });

    if (result.success) {
      setIsCreatingCampaign(false);
      setNewCampTitle("");
      setNewCampObjective("");
      setNewCampActionIds([]);
      setNewCampResources("");
      setNewCampNotes("");
    } else {
      setFormError(result.error || "Failed to create campaign.");
    }
  };

  const filteredCatalog = COMMUNITY_ACTIONS.filter((action) => {
    if (selectedCategory !== "all" && action.category !== selectedCategory) {
      return false;
    }
    if (selectedGroup !== "all" && !action.intendedParticipants.includes(selectedGroup)) {
      return false;
    }
    return true;
  });

  // Telemetry attributes
  const reading = activeObservation?.reading;
  const isOW = reading?.scale === "openweather";
  const aqiDisplay = reading ? (isOW ? `${reading.aqi}/5` : `${reading.aqi}`) : "—";
  const categoryDisplay = reading?.category || "Unknown";

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/80 pb-5">
        <div>
          <div className="flex items-center gap-2 text-forest-800 font-bold text-xs uppercase tracking-wider">
            <Megaphone className="h-4 w-4 text-forest-700" />
            <span>Community Action & Pollution Response Intelligence</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal-900 tracking-tight mt-1">
            Collective Clean-Air Action
          </h1>
          <p className="text-xs sm:text-sm text-charcoal-600 mt-1 max-w-3xl">
            Coordinate actionable neighborhood pollution response, deploy targeted exposure-reduction
            strategies, and lead community sustainability campaigns grounded in real-time telemetry.
          </p>
        </div>

        {/* Location Selector */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
          <label htmlFor="location-select" className="text-xs font-semibold text-charcoal-700 shrink-0">
            Reference Point:
          </label>
          <select
            id="location-select"
            value={selectedLocationId}
            onChange={(e) => setSelectedLocationId(e.target.value)}
            className="text-xs bg-white border border-border rounded-lg px-3 py-2 text-charcoal-800 focus:outline-none focus:ring-2 focus:ring-forest-600 font-medium shadow-sm"
          >
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name} ({loc.city})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 2. Real-Time Telemetry & Pollution Response Card */}
      <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
        {/* Top bar: Telemetry status */}
        <div className="bg-offwhite-surface/80 p-4 border-b border-border flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-charcoal-900">
              {activeObservation?.location.name || "Community Reference Point"}
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-forest-100/70 text-forest-900 font-medium">
              Modelled Coordinate Estimate
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Freshness Badge */}
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-charcoal-500" />
              <span className="text-charcoal-600 font-medium">Freshness:</span>
              <span
                className={cn(
                  "font-semibold uppercase text-[10px] px-2 py-0.5 rounded-full",
                  activeObservation?.freshnessStatus === "fresh"
                    ? "bg-emerald-100 text-emerald-800"
                    : activeObservation?.freshnessStatus === "stale"
                    ? "bg-amber-100 text-amber-900"
                    : activeObservation?.freshnessStatus === "outdated"
                    ? "bg-red-100 text-red-900"
                    : "bg-gray-100 text-gray-800"
                )}
              >
                {activeObservation?.freshnessStatus || "Unknown"}
                {activeObservation?.freshnessAgeMinutes !== undefined &&
                  activeObservation.freshnessAgeMinutes >= 0 &&
                  ` (${activeObservation.freshnessAgeMinutes}m)`}
              </span>
            </div>

            {/* Scale & Reading */}
            <div className="text-charcoal-700 font-medium">
              AQI: <span className="font-bold text-charcoal-950">{aqiDisplay}</span>{" "}
              <span className="text-muted-foreground capitalize">({categoryDisplay})</span>
            </div>
          </div>
        </div>

        {/* Response Classification Body */}
        {responseClassification && (
          <div className="p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    "p-2.5 rounded-xl shrink-0 mt-0.5",
                    responseClassification.responseTier === "emergency_response"
                      ? "bg-red-100 text-red-700"
                      : responseClassification.responseTier === "active_curtailment"
                      ? "bg-orange-100 text-orange-800"
                      : responseClassification.responseTier === "preventive_advisory"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-800"
                  )}
                >
                  {responseClassification.responseTier === "emergency_response" ? (
                    <AlertTriangle className="h-5 w-5" />
                  ) : responseClassification.responseTier === "active_curtailment" ? (
                    <ShieldAlert className="h-5 w-5" />
                  ) : responseClassification.responseTier === "preventive_advisory" ? (
                    <AlertCircle className="h-5 w-5" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full",
                        responseClassification.responseTier === "emergency_response"
                          ? "bg-red-600 text-white"
                          : responseClassification.responseTier === "active_curtailment"
                          ? "bg-orange-600 text-white"
                          : responseClassification.responseTier === "preventive_advisory"
                          ? "bg-amber-600 text-white"
                          : "bg-emerald-600 text-white"
                      )}
                    >
                      {responseClassification.responseTier.replace("_", " ")}
                    </span>
                    {responseClassification.isPrecautionaryGuidance && (
                      <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                        Precautionary Guidance ({responseClassification.guidanceReason === "stale_telemetry_precaution" ? "Stale Telemetry" : "Missing Telemetry"})
                      </span>
                    )}
                    <span className="text-[11px] text-muted-foreground">
                      Confidence:{" "}
                      <strong className="text-charcoal-800 capitalize">
                        {responseClassification.confidence}
                      </strong>
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-charcoal-900 mt-1">
                    {responseClassification.headline}
                  </h2>
                  <p className="text-xs text-forest-900 font-medium mt-0.5">
                    {responseClassification.operationalTierDefinition}
                  </p>
                  <p className="text-xs text-charcoal-600 mt-0.5">
                    {responseClassification.indicativeNotice}
                  </p>
                </div>
              </div>
            </div>

            {/* Community Priorities Checklist */}
            <div className="bg-offwhite-surface/60 rounded-xl p-3.5 border border-border/80">
              <h3 className="text-xs font-bold text-charcoal-900 uppercase tracking-wider flex items-center gap-1.5 mb-2">
                <Layers className="h-3.5 w-3.5 text-forest-700" />
                <span>Immediate Community Priorities</span>
              </h3>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-charcoal-700">
                {responseClassification.recommendedCommunityPriorities.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-forest-700 shrink-0 mt-1.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Stakeholder Directives Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-xs">
              <div className="p-3 rounded-lg border border-border/80 bg-white">
                <div className="flex items-center gap-1.5 font-bold text-charcoal-900 mb-1">
                  <Building className="h-3.5 w-3.5 text-forest-700" />
                  <span>RWA Directives</span>
                </div>
                <p className="text-charcoal-600 leading-relaxed text-[11px]">
                  {responseClassification.rwaGuidance}
                </p>
              </div>

              <div className="p-3 rounded-lg border border-border/80 bg-white">
                <div className="flex items-center gap-1.5 font-bold text-charcoal-900 mb-1">
                  <GraduationCap className="h-3.5 w-3.5 text-forest-700" />
                  <span>Schools & Daycares</span>
                </div>
                <p className="text-charcoal-600 leading-relaxed text-[11px]">
                  {responseClassification.schoolsGuidance}
                </p>
              </div>

              <div className="p-3 rounded-lg border border-border/80 bg-white">
                <div className="flex items-center gap-1.5 font-bold text-charcoal-900 mb-1">
                  <Briefcase className="h-3.5 w-3.5 text-forest-700" />
                  <span>Offices & Workplaces</span>
                </div>
                <p className="text-charcoal-600 leading-relaxed text-[11px]">
                  {responseClassification.workplaceGuidance}
                </p>
              </div>
            </div>

            {/* Statutory Disclaimer */}
            <div className="text-[10px] text-muted-foreground flex items-center gap-1.5 pt-1 border-t border-border/60">
              <Info className="h-3 w-3 shrink-0" />
              <span>{responseClassification.statutoryDisclaimer}</span>
            </div>
          </div>
        )}
      </div>

      {/* 3. Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-border">
        <button
          onClick={() => setActiveTab("catalog")}
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all -mb-px",
            activeTab === "catalog"
              ? "border-forest-700 text-forest-900 bg-forest-50/40 rounded-t-lg"
              : "border-transparent text-charcoal-600 hover:text-charcoal-900"
          )}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>Action Library ({filteredCatalog.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("ai_advisor")}
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all -mb-px",
            activeTab === "ai_advisor"
              ? "border-forest-700 text-forest-900 bg-forest-50/40 rounded-t-lg"
              : "border-transparent text-charcoal-600 hover:text-charcoal-900"
          )}
        >
          <Sparkles className="h-3.5 w-3.5 text-forest-700" />
          <span>Gemini Community Advisor</span>
          {actionPlan && (
            <span className="h-2 w-2 rounded-full bg-mint-500 animate-pulse" />
          )}
        </button>

        <button
          onClick={() => setActiveTab("campaigns")}
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all -mb-px",
            activeTab === "campaigns"
              ? "border-forest-700 text-forest-900 bg-forest-50/40 rounded-t-lg"
              : "border-transparent text-charcoal-600 hover:text-charcoal-900"
          )}
        >
          <Calendar className="h-3.5 w-3.5" />
          <span>Campaign Planner ({campaigns.length})</span>
        </button>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: ACTION CATALOG                                                 */}
      {/* ===================================================================== */}
      {activeTab === "catalog" && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-border text-xs">
            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-charcoal-700 mr-1">Category:</span>
              {(
                [
                  ["all", "All"],
                  ["transportation", "Transportation"],
                  ["household_energy", "Household & Energy"],
                  ["waste_management", "Waste Management"],
                  ["indoor_air", "Indoor Air & Safety"],
                ] as const
              ).map(([catKey, catLabel]) => (
                <button
                  key={catKey}
                  onClick={() => setSelectedCategory(catKey)}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors",
                    selectedCategory === catKey
                      ? "bg-forest-800 text-white font-semibold"
                      : "bg-offwhite-surface text-charcoal-600 hover:bg-forest-100/60"
                  )}
                >
                  {catLabel}
                </button>
              ))}
            </div>

            {/* Target Group Selector */}
            <div className="flex items-center gap-2">
              <span className="font-semibold text-charcoal-700">Target Group:</span>
              <select
                value={selectedGroup}
                onChange={(e) =>
                  setSelectedGroup(e.target.value as IntendedParticipantGroup | "all")
                }
                className="text-xs bg-offwhite-surface border border-border rounded-lg px-2.5 py-1 text-charcoal-800 font-medium"
              >
                <option value="all">All Stakeholders</option>
                <option value="rwa">Resident Welfare (RWA)</option>
                <option value="educational_institution">Schools & Colleges</option>
                <option value="office_workplace">Offices & Workplaces</option>
                <option value="individual">Individuals & Families</option>
                <option value="local_community">Neighborhood Groups</option>
              </select>
            </div>
          </div>

          {/* Action Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCatalog.map((action) => {
              const inNewCamp = newCampActionIds.includes(action.id);
              return (
                <div
                  key={action.id}
                  className="rounded-xl border border-border bg-white p-4 shadow-sm hover:border-forest-400 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    {/* Header Chips */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-forest-100 text-forest-900">
                        {action.category.replace("_", " ")}
                      </span>
                      <span
                        className={cn(
                          "text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize",
                          action.implementationDifficulty === "easy"
                            ? "bg-emerald-100 text-emerald-800"
                            : action.implementationDifficulty === "moderate"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-purple-100 text-purple-800"
                        )}
                      >
                        {action.implementationDifficulty}
                      </span>
                    </div>

                    <h3 className="font-bold text-sm text-charcoal-900 leading-snug">
                      {action.title}
                    </h3>

                    <p className="text-xs text-charcoal-600 line-clamp-3">
                      {action.description}
                    </p>

                    {/* Environmental Benefit */}
                    <div className="p-2.5 rounded-lg bg-offwhite-surface border border-border/70 text-[11px] space-y-1">
                      <div className="font-semibold text-charcoal-800 flex items-center gap-1">
                        <Leaf className="h-3 w-3 text-forest-700" />
                        <span>Environmental Benefit</span>
                      </div>
                      <p className="text-charcoal-600 leading-relaxed text-[10.5px]">
                        {action.expectedEnvironmentalBenefit}
                      </p>
                    </div>

                    {/* Exposure Reduction Relevance */}
                    <div className="text-[10.5px] text-charcoal-600">
                      <strong className="text-charcoal-800">Exposure Impact:</strong>{" "}
                      {action.exposureReductionRelevance}
                    </div>

                    {/* Limitations */}
                    {action.importantLimitations.length > 0 && (
                      <div className="text-[10px] text-muted-foreground italic border-t border-border/50 pt-1.5">
                        * {action.importantLimitations[0]}
                      </div>
                    )}
                  </div>

                  {/* Card Bottom CTA */}
                  <div className="pt-3 mt-3 border-t border-border/60 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {action.estimatedDuration}
                    </span>
                    <button
                      onClick={() => handleAddActionToCampaign(action.id)}
                      className={cn(
                        "text-xs px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 transition-all",
                        inNewCamp
                          ? "bg-mint-100 text-forest-900 border border-mint-300"
                          : "bg-forest-800 text-white hover:bg-forest-900 shadow-sm"
                      )}
                    >
                      <PlusCircle className="h-3 w-3" />
                      <span>{inNewCamp ? "Added to Plan" : "Add to Campaign"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: GEMINI COMMUNITY ADVISOR                                       */}
      {/* ===================================================================== */}
      {activeTab === "ai_advisor" && (
        <div className="space-y-6">
          {/* Advisor Generator Form */}
          <div className="rounded-2xl border border-forest-200 bg-gradient-to-br from-forest-50/50 via-white to-offwhite-surface p-5 space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-charcoal-900 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-forest-700" />
                  <span>Synthesize Context-Grounded Community Action Plan</span>
                </h2>
                <p className="text-xs text-charcoal-600 mt-0.5">
                  Powered by Google Gemini API with anti-injection guards and verified telemetry grounding.
                </p>
              </div>

              <button
                onClick={() =>
                  fetchActionPlan(
                    advisorGroup,
                    advisorCategory === "all" ? undefined : advisorCategory,
                    advisorNotes
                  )
                }
                disabled={isGeneratingPlan}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm flex items-center gap-2 transition-all shrink-0",
                  isGeneratingPlan
                    ? "bg-forest-400 cursor-not-allowed"
                    : "bg-forest-800 hover:bg-forest-900"
                )}
              >
                <RefreshCw className={cn("h-3.5 w-3.5", isGeneratingPlan && "animate-spin")} />
                <span>{isGeneratingPlan ? "Synthesizing Plan..." : "Generate Action Plan"}</span>
              </button>
            </div>

            {/* Parameter Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2 text-xs">
              <div>
                <label className="font-semibold text-charcoal-700 block mb-1">
                  Participant Group:
                </label>
                <select
                  value={advisorGroup}
                  onChange={(e) =>
                    setAdvisorGroup(e.target.value as IntendedParticipantGroup)
                  }
                  className="w-full text-xs bg-white border border-border rounded-lg p-2 text-charcoal-800 font-medium"
                >
                  <option value="rwa">Resident Welfare Association (RWA)</option>
                  <option value="educational_institution">Educational Institution</option>
                  <option value="office_workplace">Office / Workplace Complex</option>
                  <option value="local_community">Neighborhood Community Group</option>
                  <option value="individual">Individuals & Households</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-charcoal-700 block mb-1">
                  Primary Focus Category:
                </label>
                <select
                  value={advisorCategory}
                  onChange={(e) =>
                    setAdvisorCategory(e.target.value as ActionCategory | "all")
                  }
                  className="w-full text-xs bg-white border border-border rounded-lg p-2 text-charcoal-800 font-medium"
                >
                  <option value="all">All Comprehensive Categories</option>
                  <option value="transportation">Transportation & Commute</option>
                  <option value="household_energy">Household & Energy</option>
                  <option value="waste_management">Waste Management</option>
                  <option value="indoor_air">Indoor Air Quality</option>
                </select>
              </div>

              <div className="sm:col-span-2 md:col-span-1">
                <label className="font-semibold text-charcoal-700 block mb-1">
                  Local Context Notes (Optional):
                </label>
                <input
                  type="text"
                  value={advisorNotes}
                  onChange={(e) => setAdvisorNotes(e.target.value)}
                  placeholder="e.g. 200-apartment society with 2 school gates"
                  maxLength={250}
                  className="w-full text-xs bg-white border border-border rounded-lg p-2 text-charcoal-800"
                />
              </div>
            </div>

            {planError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                <span>{planError}</span>
              </div>
            )}
          </div>

          {/* Action Plan Results Display */}
          {actionPlan ? (
            <div className="space-y-4">
              {/* Executive Summary Card */}
              <div className="bg-white rounded-2xl border border-border p-5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full",
                        actionPlan.isAiGenerated
                          ? "bg-mint-100 text-forest-900 border border-mint-300"
                          : "bg-amber-100 text-amber-900"
                      )}
                    >
                      {actionPlan.isAiGenerated
                        ? "Gemini AI Synthesized Plan"
                        : "Deterministic Grounded Fallback Plan"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Generated: {new Date(actionPlan.generatedAt).toLocaleTimeString()}
                    </span>
                  </div>

                  <span className="text-xs font-semibold text-charcoal-800">
                    Location: {actionPlan.locationName}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-charcoal-800 leading-relaxed font-medium">
                  {actionPlan.summary}
                </p>

                {/* Timeline / Rollout Sequence Summary */}
                <div className="p-3 rounded-xl bg-forest-50/50 border border-forest-200 text-xs space-y-1">
                  <div className="font-bold text-forest-950 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-forest-700" />
                    <span>Implementation Timeline & Sequence</span>
                  </div>
                  <p className="text-forest-900/90 text-[11.5px] leading-relaxed">
                    {actionPlan.suggestedSequenceSummary}
                  </p>
                </div>
              </div>

              {/* Recommended Steps Grid */}
              <div className="space-y-3">
                <h3 className="font-bold text-sm text-charcoal-900 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-forest-700" />
                  <span>Prioritized Action Steps ({actionPlan.recommendedActions.length})</span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {actionPlan.recommendedActions.map((rec) => (
                    <div
                      key={rec.actionId}
                      className="bg-white rounded-xl border border-border p-4 space-y-2.5 shadow-sm hover:border-forest-300 transition-all flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-forest-800 flex items-center gap-1.5">
                            <span className="h-5 w-5 rounded-full bg-forest-100 text-forest-900 flex items-center justify-center text-[10px] font-bold">
                              {rec.suggestedSequence}
                            </span>
                            <span>{rec.title}</span>
                          </span>
                          <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-offwhite-surface text-charcoal-700">
                            {rec.category.replace("_", " ")}
                          </span>
                        </div>

                        <p className="text-xs text-charcoal-700 leading-relaxed">
                          {rec.reason}
                        </p>

                        {/* Exposure notes */}
                        <div className="text-[11px] text-charcoal-600 bg-offwhite-surface/70 p-2 rounded-lg">
                          <strong className="text-charcoal-800">Exposure Impact:</strong>{" "}
                          {rec.exposureReductionNotes}
                        </div>

                        {/* Resources & Obstacles */}
                        <div className="grid grid-cols-2 gap-2 text-[10.5px] pt-1">
                          <div>
                            <strong className="text-charcoal-800 block mb-0.5">Resources:</strong>
                            <ul className="list-disc list-inside text-charcoal-600 space-y-0.5">
                              {rec.requiredResources.map((res, i) => (
                                <li key={i}>{res}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <strong className="text-charcoal-800 block mb-0.5">Obstacles:</strong>
                            <ul className="list-disc list-inside text-charcoal-600 space-y-0.5">
                              {rec.potentialObstacles.map((obs, i) => (
                                <li key={i}>{obs}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-border/60 flex items-center justify-between text-[10px] text-muted-foreground">
                        <span>Expected Turnout: {rec.expectedParticipation}</span>
                        <button
                          onClick={() => handleAddActionToCampaign(rec.actionId)}
                          className="text-forest-700 font-bold hover:underline"
                        >
                          + Add to Campaign
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Resource Requirements & Obstacles Overview */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border border-border p-4 text-xs space-y-2">
                  <h4 className="font-bold text-charcoal-900 flex items-center gap-1.5">
                    <Briefcase className="h-4 w-4 text-forest-700" />
                    <span>Consolidated Resource Requirements</span>
                  </h4>
                  <ul className="list-disc list-inside space-y-1 text-charcoal-700 text-[11px]">
                    {actionPlan.resourceRequirements.map((res, idx) => (
                      <li key={idx}>{res}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-white rounded-xl border border-border p-4 text-xs space-y-2">
                  <h4 className="font-bold text-charcoal-900 flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-amber-700" />
                    <span>Key Potential Obstacles & Mitigation</span>
                  </h4>
                  <ul className="list-disc list-inside space-y-1 text-charcoal-700 text-[11px]">
                    {actionPlan.potentialObstacles.map((obs, idx) => (
                      <li key={idx}>{obs}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Scientific Limitations Banner */}
              <div className="p-3.5 rounded-xl border border-border bg-offwhite-surface text-[11px] text-charcoal-600 space-y-1">
                <div className="font-semibold text-charcoal-800 flex items-center gap-1">
                  <Info className="h-3.5 w-3.5 text-forest-700" />
                  <span>Scientific Accounting Boundaries & Disclosures</span>
                </div>
                <ul className="list-disc list-inside space-y-0.5 text-[10.5px]">
                  {actionPlan.limitations.map((lim, idx) => (
                    <li key={idx}>{lim}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-dashed border-border p-8 text-center space-y-3">
              <Sparkles className="h-8 w-8 text-forest-600 mx-auto" />
              <h3 className="font-bold text-charcoal-900 text-sm">
                No Community Action Plan Generated Yet
              </h3>
              <p className="text-xs text-charcoal-600 max-w-md mx-auto">
                Select your participant group and preferences above and click &quot;Generate Action Plan&quot;
                to synthesize a context-tailored community plan.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: COMMUNITY CAMPAIGN PLANNER & INTELLIGENCE                     */}
      {/* ===================================================================== */}
      {activeTab === "campaigns" && (
        <div className="space-y-6">
          {/* Level 8 Persistence, Community & Role Toolbar */}
          <CommunityPersistenceToolbar
            activeRole={userRole}
            activeCommunityName={activeCommunityName}
            storageMode={storageMode}
            onSwitchPersona={switchPersona}
            isSwitching={isSwitchingPersona}
          />

          {/* Top Bar: Title & Toggle Create Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-border shadow-sm">
            <div>
              <h2 className="text-sm font-bold text-charcoal-900 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-forest-700" />
                <span>Local Community Campaigns</span>
              </h2>
              <p className="text-xs text-charcoal-600 mt-0.5">
                Organize and track neighborhood clean-air initiatives with deterministic impact estimation and participation ledgers.
              </p>
            </div>

            {(userRole === "owner" || userRole === "organizer") && (
              <button
                onClick={() => setIsCreatingCampaign((prev) => !prev)}
                className="text-xs px-3.5 py-2 rounded-lg bg-forest-800 text-white font-bold hover:bg-forest-900 transition-all shadow-sm flex items-center gap-1.5 shrink-0"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>{isCreatingCampaign ? "Hide Form" : "Create New Campaign"}</span>
              </button>
            )}
          </div>

          {/* In-Memory Persistence & Non-Verification Disclosure */}
          <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
            <div className="space-y-0.5 leading-relaxed">
              <strong className="font-bold text-amber-950">In-Memory Planning Workspace Notice:</strong>
              <p className="text-[11px] text-amber-800">
                Campaigns in this planning workspace are stored temporarily in server memory for coordination exercises and potential impact estimation. They do not persist across server restarts or multi-instance deployments, and do not constitute certified carbon credits or official regulatory tracking.
              </p>
            </div>
          </div>

          {/* Create Campaign Form */}
          {isCreatingCampaign && (
            <form
              onSubmit={handleCreateCampaignSubmit}
              className="bg-white rounded-2xl border border-forest-300 p-5 space-y-4 shadow-sm"
            >
              <h3 className="font-bold text-sm text-charcoal-900 flex items-center gap-1.5 border-b border-border pb-2">
                <FileText className="h-4 w-4 text-forest-700" />
                <span>Plan a New Community Action Campaign</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="font-semibold text-charcoal-700 block mb-1">
                    Campaign Title:
                  </label>
                  <input
                    type="text"
                    required
                    value={newCampTitle}
                    onChange={(e) => setNewCampTitle(e.target.value)}
                    placeholder="e.g. Anand Vihar Anti-Burning Night Patrol"
                    className="w-full text-xs bg-offwhite-surface border border-border rounded-lg p-2.5 text-charcoal-800 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="font-semibold text-charcoal-700 block mb-1">
                    Target Participant Group:
                  </label>
                  <select
                    value={newCampGroup}
                    onChange={(e) =>
                      setNewCampGroup(e.target.value as IntendedParticipantGroup)
                    }
                    className="w-full text-xs bg-offwhite-surface border border-border rounded-lg p-2.5 text-charcoal-800 font-medium focus:bg-white"
                  >
                    <option value="rwa">Resident Welfare Association (RWA)</option>
                    <option value="educational_institution">Educational Institution</option>
                    <option value="office_workplace">Office / Workplace Complex</option>
                    <option value="local_community">Neighborhood Community Group</option>
                    <option value="individual">Individuals & Households</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="font-semibold text-charcoal-700 block mb-1">
                    Objective & Scope:
                  </label>
                  <textarea
                    required
                    value={newCampObjective}
                    onChange={(e) => setNewCampObjective(e.target.value)}
                    placeholder="Describe what the campaign aims to achieve and how residents will participate..."
                    rows={2}
                    className="w-full text-xs bg-offwhite-surface border border-border rounded-lg p-2.5 text-charcoal-800 focus:bg-white"
                  />
                </div>

                {/* Date range */}
                <div>
                  <label className="font-semibold text-charcoal-700 block mb-1">
                    Start Date:
                  </label>
                  <input
                    type="date"
                    required
                    value={newCampStartDate}
                    onChange={(e) => setNewCampStartDate(e.target.value)}
                    className="w-full text-xs bg-offwhite-surface border border-border rounded-lg p-2 text-charcoal-800"
                  />
                </div>

                <div>
                  <label className="font-semibold text-charcoal-700 block mb-1">
                    End Date:
                  </label>
                  <input
                    type="date"
                    required
                    value={newCampEndDate}
                    onChange={(e) => setNewCampEndDate(e.target.value)}
                    className="w-full text-xs bg-offwhite-surface border border-border rounded-lg p-2 text-charcoal-800"
                  />
                </div>

                {/* Selected actions checkboxes */}
                <div className="md:col-span-2">
                  <label className="font-semibold text-charcoal-700 block mb-1">
                    Select Campaign Activities ({newCampActionIds.length} selected):
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-2 bg-offwhite-surface rounded-lg border border-border">
                    {COMMUNITY_ACTIONS.map((action) => {
                      const isChecked = newCampActionIds.includes(action.id);
                      return (
                        <label
                          key={action.id}
                          className={cn(
                            "flex items-start gap-2 p-2 rounded border text-[11px] cursor-pointer transition-all",
                            isChecked
                              ? "bg-mint-50 border-forest-400 text-forest-950"
                              : "bg-white border-border text-charcoal-700 hover:border-forest-200"
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setNewCampActionIds((prev) => [...prev, action.id]);
                              } else {
                                setNewCampActionIds((prev) =>
                                  prev.filter((id) => id !== action.id)
                                );
                              }
                            }}
                            className="mt-0.5 rounded text-forest-700"
                          />
                          <span className="line-clamp-2 leading-tight">
                            {action.title}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-charcoal-700 block mb-1">
                    Required Resources (comma-separated):
                  </label>
                  <input
                    type="text"
                    value={newCampResources}
                    onChange={(e) => setNewCampResources(e.target.value)}
                    placeholder="e.g. Heaters for guards, Gate banners, WhatsApp group"
                    className="w-full text-xs bg-offwhite-surface border border-border rounded-lg p-2 text-charcoal-800"
                  />
                </div>

                <div>
                  <label className="font-semibold text-charcoal-700 block mb-1">
                    Coordination Notes (Optional):
                  </label>
                  <input
                    type="text"
                    value={newCampNotes}
                    onChange={(e) => setNewCampNotes(e.target.value)}
                    placeholder="e.g. Approved in October RWA executive meeting"
                    className="w-full text-xs bg-offwhite-surface border border-border rounded-lg p-2 text-charcoal-800"
                  />
                </div>
              </div>

              {formError && (
                <div className="p-2.5 rounded-lg bg-red-50 text-red-800 text-xs flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsCreatingCampaign(false)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-charcoal-600 hover:text-charcoal-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold bg-forest-800 text-white rounded-lg hover:bg-forest-900 shadow-sm"
                >
                  Save Campaign
                </button>
              </div>
            </form>
          )}

          {/* Active Campaigns Management Workspace */}
          {campaigns.length > 0 ? (
            <div className="space-y-4">
              {/* Campaign Selector Pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">Selected Campaign:</span>
                {campaigns.map((camp) => (
                  <button
                    key={camp.id}
                    type="button"
                    onClick={() => {
                      setSelectedCampaignId(camp.id);
                      setCampaignSubTab("overview");
                    }}
                    className={cn(
                      "text-xs px-3 py-1.5 rounded-lg border font-medium whitespace-nowrap transition-all flex items-center gap-2",
                      selectedCampaignId === camp.id
                        ? "bg-forest-800 text-white border-forest-800 shadow-sm"
                        : "bg-white text-charcoal-700 border-border hover:bg-offwhite-surface"
                    )}
                  >
                    <span>{camp.title}</span>
                    <span className="text-[10px] font-bold uppercase opacity-85">({camp.status})</span>
                  </button>
                ))}
              </div>

              {/* Sub-Tab Navigation */}
              <div className="flex items-center gap-1 border-b border-border text-xs font-semibold overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setCampaignSubTab("overview")}
                  className={cn(
                    "px-3.5 py-2 border-b-2 whitespace-nowrap transition-all",
                    campaignSubTab === "overview"
                      ? "border-forest-700 text-forest-800"
                      : "border-transparent text-charcoal-500 hover:text-charcoal-800"
                  )}
                >
                  Campaign Overview
                </button>
                <button
                  type="button"
                  onClick={() => setCampaignSubTab("activities")}
                  className={cn(
                    "px-3.5 py-2 border-b-2 whitespace-nowrap transition-all flex items-center gap-1.5",
                    campaignSubTab === "activities"
                      ? "border-forest-700 text-forest-800"
                      : "border-transparent text-charcoal-500 hover:text-charcoal-800"
                  )}
                >
                  <span>Structured Activities</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-forest-100 text-forest-900">
                    {campaignActivities.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setCampaignSubTab("participations")}
                  className={cn(
                    "px-3.5 py-2 border-b-2 whitespace-nowrap transition-all flex items-center gap-1.5",
                    campaignSubTab === "participations"
                      ? "border-forest-700 text-forest-800"
                      : "border-transparent text-charcoal-500 hover:text-charcoal-800"
                  )}
                >
                  <span>Participation Ledger</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-100 text-emerald-900">
                    {campaignParticipations.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setCampaignSubTab("analytics")}
                  className={cn(
                    "px-3.5 py-2 border-b-2 whitespace-nowrap transition-all flex items-center gap-1.5",
                    campaignSubTab === "analytics"
                      ? "border-forest-700 text-forest-800"
                      : "border-transparent text-charcoal-500 hover:text-charcoal-800"
                  )}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Deterministic Analytics</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCampaignSubTab("members")}
                  className={cn(
                    "px-3.5 py-2 border-b-2 whitespace-nowrap transition-all flex items-center gap-1.5",
                    campaignSubTab === "members"
                      ? "border-forest-700 text-forest-800"
                      : "border-transparent text-charcoal-500 hover:text-charcoal-800"
                  )}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Members & Access</span>
                </button>
              </div>

              {/* Sub-Tab View Rendering */}
              {(() => {
                const activeCamp = campaigns.find((c) => c.id === selectedCampaignId) || campaigns[0];

                if (campaignSubTab === "activities") {
                  return (
                    <CampaignActivitiesView
                      campaignId={activeCamp.id}
                      activities={campaignActivities}
                      userRole={userRole}
                      onRefresh={() => loadCampaignDetails(activeCamp.id)}
                    />
                  );
                }

                if (campaignSubTab === "participations") {
                  return (
                    <ParticipationLedgerView
                      campaignId={activeCamp.id}
                      activities={campaignActivities}
                      participations={campaignParticipations}
                      userRole={userRole}
                      currentUserId={currentUserId}
                      currentUserName={currentUserName}
                      onRefresh={() => loadCampaignDetails(activeCamp.id)}
                    />
                  );
                }

                if (campaignSubTab === "analytics") {
                  return <CampaignAnalyticsView campaignId={activeCamp.id} />;
                }

                if (campaignSubTab === "members") {
                  return <CommunityMembersView communityId={activeCommunityId} userRole={userRole} />;
                }

                // Default: Overview Tab
                return (
                  <div className="space-y-4">
                    {campaigns.map((camp) => (
                      <div
                        key={camp.id}
                        className={cn(
                          "bg-white rounded-2xl border p-5 space-y-3.5 shadow-sm transition-all",
                          camp.id === activeCamp.id ? "border-forest-400 ring-1 ring-forest-400/40" : "border-border hover:border-forest-200"
                        )}
                      >
                        {/* Header row */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/70 pb-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={cn(
                                  "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full",
                                  camp.status === "completed"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : camp.status === "ongoing"
                                    ? "bg-blue-100 text-blue-800"
                                    : camp.status === "cancelled"
                                    ? "bg-red-100 text-red-800"
                                    : "bg-amber-100 text-amber-800"
                                )}
                              >
                                {camp.status}
                              </span>
                              <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                                <Users className="h-3 w-3" />
                                Target: <strong className="capitalize">{camp.targetParticipantGroup.replace("_", " ")}</strong>
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-charcoal-900 mt-1">
                              {camp.title}
                            </h3>
                          </div>

                          {/* Status Dropdown */}
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-muted-foreground font-medium">Status:</span>
                            <select
                              value={camp.status}
                              disabled={camp.status === "completed" || camp.status === "cancelled"}
                              onChange={(e) =>
                                updateCampaignStatus(
                                  camp.id,
                                  e.target.value as CampaignStatus
                                )
                              }
                              className={cn(
                                "text-xs bg-offwhite-surface border border-border rounded-lg px-2.5 py-1 text-charcoal-800 font-semibold cursor-pointer",
                                (camp.status === "completed" || camp.status === "cancelled") &&
                                  "opacity-70 cursor-not-allowed"
                              )}
                            >
                              {camp.status === "planned" && (
                                <>
                                  <option value="planned">Planned</option>
                                  <option value="ongoing">Ongoing</option>
                                  <option value="cancelled">Cancelled</option>
                                </>
                              )}
                              {camp.status === "ongoing" && (
                                <>
                                  <option value="ongoing">Ongoing</option>
                                  <option value="completed">Completed</option>
                                  <option value="cancelled">Cancelled</option>
                                </>
                              )}
                              {camp.status === "completed" && (
                                <option value="completed">Completed (Final)</option>
                              )}
                              {camp.status === "cancelled" && (
                                <option value="cancelled">Cancelled (Final)</option>
                              )}
                            </select>
                          </div>
                        </div>

                        <p className="text-xs text-charcoal-700 leading-relaxed">
                          {camp.objective}
                        </p>

                        {/* Activities and Resources */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          <div className="p-3 rounded-xl bg-offwhite-surface border border-border/70 space-y-1">
                            <span className="font-bold text-charcoal-800 block text-[11px]">
                              Selected Actions ({camp.selectedActionIds.length}):
                            </span>
                            <ul className="space-y-1 text-charcoal-600 text-[11px]">
                              {camp.selectedActionIds.map((actId) => {
                                const act = getCommunityActionById(actId);
                                return (
                                  <li key={actId} className="flex items-center gap-1.5">
                                    <CheckCircle2 className="h-3 w-3 text-forest-700 shrink-0" />
                                    <span>{act?.title || actId}</span>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>

                          {/* Impact Estimate Card */}
                          {camp.estimatedImpact && (
                            <div className="p-3 rounded-xl bg-forest-50/40 border border-forest-200 space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-forest-950 text-[11px] flex items-center gap-1">
                                  <Leaf className="h-3 w-3 text-forest-700" />
                                  <span>Modeled Potential Avoidance</span>
                                </span>
                                {camp.estimatedImpact.potentialAvoidedKgCO2e !== null && (
                                  <span className="font-extrabold text-forest-900 text-xs">
                                    ~{camp.estimatedImpact.potentialAvoidedKgCO2e} kg CO2e / unit
                                  </span>
                                )}
                              </div>

                              {/* Scope 1/2 vs Scope 3 Breakdown */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10.5px] pt-1">
                                {camp.estimatedImpact.potentialOperationalCO2Kg !== null && (
                                  <div className="bg-white/80 p-1.5 rounded border border-forest-100">
                                    <span className="text-muted-foreground block text-[9.5px]">
                                      Scope 1/2 Operational Direct CO2:
                                    </span>
                                    <strong className="text-forest-950 font-bold">
                                      ~{camp.estimatedImpact.potentialOperationalCO2Kg} kg CO2
                                    </strong>
                                  </div>
                                )}
                                {camp.estimatedImpact.potentialLifecycleCO2eKg !== null && (
                                  <div className="bg-white/80 p-1.5 rounded border border-forest-100">
                                    <span className="text-muted-foreground block text-[9.5px]">
                                      Scope 3 Lifecycle Packaging CO2e:
                                    </span>
                                    <strong className="text-forest-950 font-bold">
                                      ~{camp.estimatedImpact.potentialLifecycleCO2eKg} kg CO2e
                                    </strong>
                                  </div>
                                )}
                              </div>

                              <div className="text-[10px] text-forest-900/90 leading-tight pt-0.5">
                                <strong>Boundary:</strong> {camp.estimatedImpact.accountingBoundary}
                              </div>
                              <p className="text-[9.5px] text-muted-foreground italic pt-0.5">
                                * Non-Verification Notice: Figures represent modeled potential avoidance per standard implementation unit based on verified institutional factors (CEA v22.0, ARAI 2022, BEE, US EPA WARM v15). Campaign participation does NOT constitute certified carbon credits or independently verified physical emission reductions.
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Footer: Dates & Notes */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/50 text-[11px] text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            Timeline: {camp.startDate} to {camp.endDate}
                          </span>
                          {camp.notes && (
                            <span className="italic">Note: {camp.notes}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="p-8 text-center bg-white rounded-2xl border border-dashed border-border text-xs text-charcoal-500">
              No campaigns active yet in this community.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
