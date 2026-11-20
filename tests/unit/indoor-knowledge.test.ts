import { describe, it, expect } from "vitest";
import {
  ROOM_PROTECTION_GUIDES,
  AIR_PURIFIER_EDUCATION,
  SCIENTIFIC_ATTRIBUTIONS,
} from "@/lib/indoor/knowledge-base";
import { RoomType } from "@/types/indoor-air";

describe("Indoor Air Quality Knowledge Base", () => {
  it("contains all 5 mandatory designated room guides", () => {
    const requiredRooms: RoomType[] = [
      "living_room",
      "bedroom",
      "kitchen",
      "bathroom",
      "study_kids_room",
    ];

    const presentRooms = ROOM_PROTECTION_GUIDES.map((g) => g.room);
    for (const room of requiredRooms) {
      expect(presentRooms).toContain(room);
    }
    expect(ROOM_PROTECTION_GUIDES.length).toBe(5);
  });

  it("provides comprehensive and actionable sections for every room guide", () => {
    for (const guide of ROOM_PROTECTION_GUIDES) {
      expect(guide.roomName).toBeDefined();
      expect(guide.commonPollutionSources.length).toBeGreaterThanOrEqual(3);
      expect(guide.recommendedActions.length).toBeGreaterThanOrEqual(3);
      expect(guide.actionsToAvoid.length).toBeGreaterThanOrEqual(2);
      expect(guide.ventilationConsiderations.length).toBeGreaterThanOrEqual(1);
      expect(guide.filtrationSuggestions.length).toBeGreaterThanOrEqual(1);
      expect(guide.maintenanceChecklist.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("contains authoritative air purifier education with HEPA, CADR, ACH, and carbon limits", () => {
    expect(AIR_PURIFIER_EDUCATION.hepaExplanation).toContain("99.97%");
    expect(AIR_PURIFIER_EDUCATION.hepaExplanation).toContain("0.3");
    expect(AIR_PURIFIER_EDUCATION.cadrAndAchGuide).toContain("CADR");
    expect(AIR_PURIFIER_EDUCATION.cadrAndAchGuide).toContain("ACH");
    expect(
      AIR_PURIFIER_EDUCATION.activatedCarbonCapabilitiesAndLimits
    ).toContain("carbon monoxide");
    expect(
      AIR_PURIFIER_EDUCATION.filterMaintenanceAndReplacement
    ).toBeDefined();
  });

  it("contains an explicit, prominent health warning against ozone generators", () => {
    expect(AIR_PURIFIER_EDUCATION.ozoneGeneratorWarning).toContain(
      "CRITICAL HEALTH WARNING"
    );
    expect(AIR_PURIFIER_EDUCATION.ozoneGeneratorWarning).toContain("Ozone");
    expect(AIR_PURIFIER_EDUCATION.ozoneGeneratorWarning).toContain(
      "pulmonary irritant"
    );
  });

  it("contains active scientific citations from WHO, US EPA, and CPCB with valid URLs", () => {
    expect(SCIENTIFIC_ATTRIBUTIONS.length).toBeGreaterThanOrEqual(3);

    const orgs = SCIENTIFIC_ATTRIBUTIONS.map((a) => a.organization);
    expect(orgs.some((o) => o.includes("World Health Organization"))).toBe(true);
    expect(orgs.some((o) => o.includes("US EPA") || o.includes("Environmental Protection Agency"))).toBe(true);
    expect(orgs.some((o) => o.includes("Central Pollution Control Board") || o.includes("CPCB"))).toBe(true);

    for (const attr of SCIENTIFIC_ATTRIBUTIONS) {
      expect(attr.url.startsWith("https://")).toBe(true);
      expect(attr.scope.length).toBeGreaterThan(10);
    }
  });
});

