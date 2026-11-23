import { describe, it, expect } from "vitest";
import {
  SustainableAction,
  TotalImpactCalculationResult,
  TrackedActionRecord,
  TransportationCalculationInput,
} from "@/types/sustainable-impact";
import { getAllActions, getActionsByCategory } from "@/lib/impact/action-library";
import { calculateTotalActionImpact } from "@/lib/impact/impact-calculator";

describe("Sustainable Impact UI & State Logic", () => {
  const allActions = getAllActions();

  interface ImpactUIState {
    selectedActionIds: string[];
    trackedActions: TrackedActionRecord[];
    activeCategoryFilter: string;
    searchQuery: string;
    calculatorTab: "transport" | "energy" | "waste";
    isLoading: boolean;
    error: string | null;
  }

  it("handles initial idle state with empty action selections and default filter", () => {
    const initialState: ImpactUIState = {
      selectedActionIds: [],
      trackedActions: [],
      activeCategoryFilter: "all",
      searchQuery: "",
      calculatorTab: "transport",
      isLoading: false,
      error: null,
    };

    expect(initialState.selectedActionIds.length).toBe(0);
    expect(initialState.trackedActions.length).toBe(0);
    expect(initialState.activeCategoryFilter).toBe("all");
    expect(initialState.calculatorTab).toBe("transport");
  });

  it("correctly toggles action selection on and off", () => {
    let selectedIds: string[] = [];

    // Select action
    const actionId = "transit_metro_commute";
    selectedIds = selectedIds.includes(actionId)
      ? selectedIds.filter((id) => id !== actionId)
      : [...selectedIds, actionId];
    expect(selectedIds).toContain("transit_metro_commute");
    expect(selectedIds.length).toBe(1);

    // Toggle off
    selectedIds = selectedIds.includes(actionId)
      ? selectedIds.filter((id) => id !== actionId)
      : [...selectedIds, actionId];
    expect(selectedIds).not.toContain("transit_metro_commute");
    expect(selectedIds.length).toBe(0);
  });

  it("correctly toggles completion status in tracked actions ledger", () => {
    let tracked: TrackedActionRecord[] = [];
    const actionId = "energy_ac_temperature_setpoint";

    // Mark done
    tracked = [
      ...tracked,
      {
        actionId,
        completed: true,
        loggedAt: new Date().toISOString(),
      },
    ];
    expect(tracked.length).toBe(1);
    expect(tracked[0].completed).toBe(true);

    // Toggle completion status
    tracked = tracked.map((t) =>
      t.actionId === actionId ? { ...t, completed: !t.completed } : t
    );
    expect(tracked[0].completed).toBe(false);
  });

  it("calculates progress percentage accurately across tracked actions", () => {
    const tracked: TrackedActionRecord[] = [
      { actionId: "a1", completed: true, loggedAt: "" },
      { actionId: "a2", completed: true, loggedAt: "" },
      { actionId: "a3", completed: false, loggedAt: "" },
      { actionId: "a4", completed: false, loggedAt: "" },
    ];

    const completed = tracked.filter((t) => t.completed).length;
    const pct = Math.round((completed / tracked.length) * 100);

    expect(completed).toBe(2);
    expect(pct).toBe(50);
  });

  it("filters actions by category and search keyword correctly", () => {
    const transportActions = allActions.filter(
      (a) => a.category === "transportation"
    );
    expect(transportActions.length).toBeGreaterThan(0);

    // Search for "metro"
    const searchResults = allActions.filter((a) =>
      a.title.toLowerCase().includes("metro")
    );
    expect(searchResults.length).toBeGreaterThan(0);
    expect(searchResults[0].id).toBe("transit_metro_commute");
  });

  it("detects honest empty state when zero actions are selected", () => {
    const emptyCalculated = calculateTotalActionImpact({
      selectedActionIds: [],
    });

    const isHonestEmptyState =
      emptyCalculated.totalAvoidedKgCO2e === 0 &&
      emptyCalculated.actionsCalculatedCount === 0;

    expect(isHonestEmptyState).toBe(true);
  });

  it("updates deterministic totals when user inputs change in comparison calculator", () => {
    const baselineInput: TransportationCalculationInput = {
      distanceKm: 15,
      tripsPerWeek: 5,
      baselineMode: "petrol_car",
      alternativeMode: "metro_transit",
    };

    const result1 = calculateTotalActionImpact({
      selectedActionIds: [],
      customTransportation: baselineInput,
    });

    const increasedDistanceInput: TransportationCalculationInput = {
      ...baselineInput,
      distanceKm: 30, // doubled distance
    };

    const result2 = calculateTotalActionImpact({
      selectedActionIds: [],
      customTransportation: increasedDistanceInput,
    });

    expect(result2.totalAvoidedKgCO2e).toBeCloseTo(result1.totalAvoidedKgCO2e * 2, 1);
  });
});
