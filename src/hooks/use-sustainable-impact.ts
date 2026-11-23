"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ElectricityCalculationInput,
  PersonalizedSustainabilityPlan,
  SustainableAction,
  SustainableImpactRequest,
  SustainableImpactResponse,
  TotalImpactCalculationResult,
  TrackedActionRecord,
  TransportationCalculationInput,
  UserSustainablePreferences,
  WasteCalculationInput,
} from "@/types/sustainable-impact";
import { calculateTotalActionImpact } from "@/lib/impact/impact-calculator";
import { getAllActions } from "@/lib/impact/action-library";

const SELECTED_ACTIONS_KEY = "breathewise_selected_eco_actions";
const TRACKED_ACTIONS_KEY = "breathewise_tracked_eco_actions";

export function useSustainableImpact() {
  const [selectedActionIds, setSelectedActionIds] = useState<string[]>([]);
  const [trackedActions, setTrackedActions] = useState<TrackedActionRecord[]>([]);
  const [userPreferences, setUserPreferences] = useState<UserSustainablePreferences>({
    housingType: "apartment",
    hasAirConditioning: true,
    budgetConstraint: "medium",
  });

  const [customTransportation, setCustomTransportation] = useState<
    TransportationCalculationInput
  >({
    distanceKm: 15,
    tripsPerWeek: 5,
    weeks: 1,
    baselineMode: "petrol_car",
    alternativeMode: "metro_transit",
  });

  const [customElectricity, setCustomElectricity] = useState<
    ElectricityCalculationInput
  >({
    electricitySavedKwh: 45,
    periodDays: 30,
  });

  const [customWaste, setCustomWaste] = useState<WasteCalculationInput>({
    itemType: "reusable_water_bottle",
    countAvoided: 20,
  });

  const [data, setData] = useState<SustainableImpactResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState<boolean>(false);

  // 1. Load non-sensitive stored actions from localStorage on mount
  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        const storedSelected = localStorage.getItem(SELECTED_ACTIONS_KEY);
        if (storedSelected) {
          const parsed = JSON.parse(storedSelected);
          if (Array.isArray(parsed)) {
            setSelectedActionIds(parsed);
          }
        }
        const storedTracked = localStorage.getItem(TRACKED_ACTIONS_KEY);
        if (storedTracked) {
          const parsed = JSON.parse(storedTracked);
          if (Array.isArray(parsed)) {
            setTrackedActions(parsed);
          }
        }
      }
    } catch {
      // Ignore localStorage read errors
    } finally {
      setMounted(true);
    }
  }, []);

  // 2. Persist non-sensitive action selections to localStorage
  const persistSelections = (ids: string[]) => {
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(SELECTED_ACTIONS_KEY, JSON.stringify(ids));
      }
    } catch {
      // Ignore localStorage write errors
    }
  };

  const persistTracked = (records: TrackedActionRecord[]) => {
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(TRACKED_ACTIONS_KEY, JSON.stringify(records));
      }
    } catch {
      // Ignore localStorage write errors
    }
  };

  // 3. Fetch server-evaluated impact and personalized plan
  const fetchImpact = useCallback(async () => {
    setLoading(true);
    setError(null);

    const payload: SustainableImpactRequest = {
      selectedActionIds,
      customTransportation,
      customElectricity,
      customWaste,
      userPreferences,
      trackedActions,
    };

    try {
      const res = await fetch("/api/sustainable-impact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        if (res.status === 429) {
          throw new Error("Rate limit reached. Please wait a moment before refreshing.");
        }
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Server returned error status ${res.status}`);
      }

      const json: SustainableImpactResponse = await res.json();
      setData(json);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load sustainable impact data.";
      setError(msg);

      // Client-side fallback to deterministic calculation so UI never crashes or stays blank
      const fallbackDeterministic = calculateTotalActionImpact({
        selectedActionIds,
        customTransportation,
        customElectricity,
        customWaste,
        trackedActions,
      });

      setData((prev) => ({
        deterministicImpact: fallbackDeterministic,
        actionLibrary: prev?.actionLibrary || getAllActions(),
        personalizedPlan: prev?.personalizedPlan || null,
        isAiGenerated: false,
        generatedAt: new Date().toISOString(),
      }));
    } finally {
      setLoading(false);
    }
  }, [
    selectedActionIds,
    customTransportation,
    customElectricity,
    customWaste,
    userPreferences,
    trackedActions,
  ]);

  // Initial fetch on mount
  useEffect(() => {
    if (mounted) {
      fetchImpact();
    }
  }, [mounted, fetchImpact]);

  // 4. Toggle action selection
  const toggleAction = (actionId: string) => {
    setSelectedActionIds((prev) => {
      const next = prev.includes(actionId)
        ? prev.filter((id) => id !== actionId)
        : [...prev, actionId];
      persistSelections(next);
      return next;
    });
  };

  // 5. Toggle completion status in personal tracking ledger
  const toggleTracked = (actionId: string) => {
    setTrackedActions((prev) => {
      const existing = prev.find((t) => t.actionId === actionId);
      let next: TrackedActionRecord[];
      if (existing) {
        next = prev.map((t) =>
          t.actionId === actionId ? { ...t, completed: !t.completed } : t
        );
      } else {
        next = [
          ...prev,
          {
            actionId,
            completed: true,
            loggedAt: new Date().toISOString(),
          },
        ];
      }
      persistTracked(next);
      return next;
    });
  };

  const isActionSelected = (actionId: string) => selectedActionIds.includes(actionId);

  const isActionCompleted = (actionId: string) => {
    const record = trackedActions.find((t) => t.actionId === actionId);
    return record ? record.completed : false;
  };

  return {
    mounted,
    loading,
    error,
    data,
    selectedActionIds,
    trackedActions,
    customTransportation,
    customElectricity,
    customWaste,
    userPreferences,
    setCustomTransportation,
    setCustomElectricity,
    setCustomWaste,
    setUserPreferences,
    toggleAction,
    toggleTracked,
    isActionSelected,
    isActionCompleted,
    refetch: fetchImpact,
  };
}
