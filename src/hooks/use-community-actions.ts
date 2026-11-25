"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ActionCategory,
  CampaignStatus,
  CommunityActionPlan,
  CommunityCampaign,
  IntendedParticipantGroup,
  PollutionResponseClassification,
} from "@/types/community-action";
import { CommunityLocation, CommunityObservation } from "@/types/community";
import { CommunityRole, StorageMode, AuthUserContext } from "@/types/community-persistence";
import { classifyPollutionResponse } from "@/lib/community/pollution-response";
import {
  recommendCommunityActions,
  RecommendedActionItem,
} from "@/lib/community/action-planner";

const CAMPAIGNS_LOCAL_STORAGE_KEY = "breathewise_community_campaigns";

export function useCommunityActions() {
  const [locations, setLocations] = useState<CommunityLocation[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string>("delhi-anand-vihar");
  const [observations, setObservations] = useState<Record<string, CommunityObservation>>({});
  const [isLoadingObservation, setIsLoadingObservation] = useState<boolean>(true);

  // Response classification & local recommendations
  const [responseClassification, setResponseClassification] =
    useState<PollutionResponseClassification | null>(null);
  const [recommendedActions, setRecommendedActions] = useState<RecommendedActionItem[]>([]);

  // AI Action Plan
  const [actionPlan, setActionPlan] = useState<CommunityActionPlan | null>(null);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState<boolean>(false);
  const [planError, setPlanError] = useState<string | null>(null);

  // Community Campaigns & Persistence
  const [campaigns, setCampaigns] = useState<CommunityCampaign[]>([]);
  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState<boolean>(true);
  const [campaignError, setCampaignError] = useState<string | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode>("durable_sqlite");

  // Auth & RBAC State
  const [userRole, setUserRole] = useState<CommunityRole>("owner");
  const [currentUserId, setCurrentUserId] = useState<string>("user-rwa-owner");
  const [currentUserName, setCurrentUserName] = useState<string>("Priya Sharma");
  const [activeCommunityId, setActiveCommunityId] = useState<string>("comm-anand-vihar");
  const [activeCommunityName, setActiveCommunityName] = useState<string>("Anand Vihar Clean Air Alliance");
  const [isSwitchingPersona, setIsSwitchingPersona] = useState<boolean>(false);

  // Load Session Context
  const loadSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.user) {
          setUserRole(data.role);
          setCurrentUserId(data.user.id);
          setCurrentUserName(data.user.displayName);
          if (data.activeCommunity) {
            setActiveCommunityId(data.activeCommunity.id);
            setActiveCommunityName(data.activeCommunity.name);
          }
        }
      }
    } catch {
      // Ignore session fetch errors
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const switchPersona = useCallback(async (role: CommunityRole) => {
    setIsSwitchingPersona(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoPersona: role }),
      });
      if (res.ok) {
        await loadSession();
      }
    } catch (err) {
      console.error("Error switching persona:", err);
    } finally {
      setIsSwitchingPersona(false);
    }
  }, [loadSession]);

  // 1. Fetch available locations and initial observations
  useEffect(() => {
    let isMounted = true;
    async function loadCommunityTelemetry() {
      setIsLoadingObservation(true);
      try {
        const res = await fetch("/api/community/air-quality");
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: Failed to fetch community observations`);
        }
        const data = await res.json();
        if (isMounted && data.observations && Array.isArray(data.observations)) {
          const obsMap: Record<string, CommunityObservation> = {};
          const locs: CommunityLocation[] = [];

          data.observations.forEach((o: CommunityObservation) => {
            obsMap[o.locationId] = o;
            locs.push(o.location);
          });

          setObservations(obsMap);
          setLocations(locs);

          if (locs.length > 0 && !obsMap[selectedLocationId]) {
            setSelectedLocationId(locs[0].id);
          }
        }
      } catch (err: unknown) {
        console.error("[useCommunityActions] Error fetching telemetry:", err);
      } finally {
        if (isMounted) setIsLoadingObservation(false);
      }
    }

    loadCommunityTelemetry();
    return () => {
      isMounted = false;
    };
  }, [selectedLocationId]);

  // 2. Derive classification and local action recommendations when location or observation changes
  const activeObservation = observations[selectedLocationId] || null;

  useEffect(() => {
    const classification = classifyPollutionResponse(activeObservation);
    setResponseClassification(classification);

    const recResult = recommendCommunityActions({
      observation: activeObservation,
      limit: 12,
    });
    setRecommendedActions(recResult.actions);
  }, [activeObservation, selectedLocationId]);

  // 3. Load campaigns from API (falling back to localStorage if offline)
  const loadCampaigns = useCallback(async () => {
    setIsLoadingCampaigns(true);
    setCampaignError(null);
    try {
      const res = await fetch("/api/community/campaigns");
      if (res.ok) {
        const data = await res.json();
        if (data.storageMode) {
          setStorageMode(data.storageMode);
        }
        if (data.campaigns && Array.isArray(data.campaigns)) {
          setCampaigns(data.campaigns);
          try {
            localStorage.setItem(
              CAMPAIGNS_LOCAL_STORAGE_KEY,
              JSON.stringify(data.campaigns)
            );
          } catch {
            // Ignore localStorage quota errors
          }
          return;
        }
      }
      throw new Error("API retrieval failed");
    } catch {
      // Fallback to localStorage
      try {
        const cached = localStorage.getItem(CAMPAIGNS_LOCAL_STORAGE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) {
            setCampaigns(parsed);
          }
        }
      } catch {
        // Ignore JSON parse errors
      }
    } finally {
      setIsLoadingCampaigns(false);
    }
  }, []);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  // 4. Generate AI Action Plan
  const fetchActionPlan = useCallback(
    async (
      targetGroup?: IntendedParticipantGroup,
      category?: ActionCategory,
      customContext?: string
    ) => {
      setIsGeneratingPlan(true);
      setPlanError(null);

      try {
        const res = await fetch("/api/community/action-plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            locationId: selectedLocationId,
            participantGroup: targetGroup,
            preferredCategory: category,
            customContext,
          }),
        });

        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          throw new Error(
            errorData.error || `Failed to generate action plan (HTTP ${res.status})`
          );
        }

        const data = await res.json();
        if (data.actionPlan) {
          setActionPlan(data.actionPlan);
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : "An unexpected error occurred while communicating with the advisor.";
        setPlanError(msg);
      } finally {
        setIsGeneratingPlan(false);
      }
    },
    [selectedLocationId]
  );

  // 5. Create Campaign
  const createCampaign = useCallback(
    async (params: {
      title: string;
      objective: string;
      targetParticipantGroup: IntendedParticipantGroup;
      selectedActionIds: string[];
      startDate: string;
      endDate: string;
      requiredResources?: string[];
      notes?: string;
    }): Promise<{ success: boolean; error?: string }> => {
      try {
        const res = await fetch("/api/community/campaigns", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...params,
            locationId: selectedLocationId,
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          return {
            success: false,
            error: errData.error || "Failed to create campaign.",
          };
        }

        const data = await res.json();
        if (data.campaign) {
          setCampaigns((prev) => [data.campaign, ...prev]);
          return { success: true };
        }
        return { success: false, error: "Unexpected response format." };
      } catch (err: unknown) {
        return {
          success: false,
          error:
            err instanceof Error ? err.message : "Network error creating campaign.",
        };
      }
    },
    [selectedLocationId]
  );

  // 6. Update Campaign Status
  const updateCampaignStatus = useCallback(
    async (
      id: string,
      status: CampaignStatus,
      notes?: string
    ): Promise<{ success: boolean; error?: string }> => {
      try {
        const res = await fetch("/api/community/campaigns", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, status, notes }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          return {
            success: false,
            error: errData.error || "Failed to update campaign status.",
          };
        }

        const data = await res.json();
        if (data.campaign) {
          setCampaigns((prev) =>
            prev.map((c) => (c.id === id ? data.campaign : c))
          );
          return { success: true };
        }
        return { success: false, error: "Unexpected response format." };
      } catch (err: unknown) {
        return {
          success: false,
          error:
            err instanceof Error
              ? err.message
              : "Network error updating campaign status.",
        };
      }
    },
    []
  );

  return {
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
    isLoadingCampaigns,
    campaignError,
    createCampaign,
    updateCampaignStatus,
    reloadCampaigns: loadCampaigns,
    userRole,
    currentUserId,
    currentUserName,
    activeCommunityId,
    activeCommunityName,
    storageMode,
    switchPersona,
    isSwitchingPersona,
  };
}
