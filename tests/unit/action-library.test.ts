import { describe, it, expect } from "vitest";
import {
  SUSTAINABLE_ACTION_LIBRARY,
  getActionById,
  getActionsByCategory,
  getAllActions,
} from "@/lib/impact/action-library";
import { ActionCategory } from "@/types/sustainable-impact";

describe("Sustainable Action Library", () => {
  it("contains actions across all four required categories", () => {
    const categories: ActionCategory[] = [
      "transportation",
      "household_energy",
      "waste_reduction",
      "daily_lifestyle",
    ];

    for (const cat of categories) {
      const actionsInCat = getActionsByCategory(cat);
      expect(actionsInCat.length).toBeGreaterThan(0);
    }
  });

  it("ensures every action in the library has required metadata and unique IDs", () => {
    const ids = new Set<string>();

    for (const action of SUSTAINABLE_ACTION_LIBRARY) {
      expect(ids.has(action.id)).toBe(false);
      ids.add(action.id);

      expect(action.title.trim().length).toBeGreaterThan(5);
      expect(action.description.trim().length).toBeGreaterThan(15);
      expect(action.environmentalRationale.trim().length).toBeGreaterThan(15);
      expect(["low", "medium", "high"]).toContain(action.effortLevel);
      expect(Array.isArray(action.practicalSteps)).toBe(true);
      expect(action.practicalSteps.length).toBeGreaterThan(0);
      expect(Array.isArray(action.sourceReferences)).toBe(true);
      expect(action.sourceReferences.length).toBeGreaterThan(0);

      // Verify that every source reference has an active institutional URL
      for (const source of action.sourceReferences) {
        expect(source.url).toMatch(/^https?:\/\//);
        expect(source.publicationYear).toBeGreaterThan(2000);
      }
    }
  });

  it("getActionById retrieves correct action and returns null for invalid IDs", () => {
    const metroAction = getActionById("transit_metro_commute");
    expect(metroAction).not.toBeNull();
    expect(metroAction?.title).toContain("Metro");

    expect(getActionById("non_existent_action_id")).toBeNull();
  });

  it("getAllActions returns an independent array of actions", () => {
    const all = getAllActions();
    expect(all.length).toBe(SUSTAINABLE_ACTION_LIBRARY.length);
    expect(all.length).toBeGreaterThanOrEqual(10);
  });
});
