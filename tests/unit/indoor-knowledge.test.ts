import { describe, it, expect } from "vitest";
import {
  ROOM_PROTECTION_GUIDES,
  AIR_PURIFIER_EDUCATION,
  SCIENTIFIC_ATTRIBUTIONS,
  CARBON_MONOXIDE_SAFETY,
} from "@/lib/indoor/knowledge-base";
import { RoomType } from "@/types/indoor-air";

describe("Indoor Air Quality Knowledge Base — Level 4.1 Audit", () => {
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

  describe("Cooking PM2.5 Scientific Framing", () => {
    const kitchenGuide = ROOM_PROTECTION_GUIDES.find(
      (g) => g.room === "kitchen"
    )!;

    it("uses qualitative language describing episodic cooking particle spikes rather than guaranteed baseline readings", () => {
      const sourcesText = kitchenGuide.commonPollutionSources.join(" ");
      expect(sourcesText).toContain("episodic");
      expect(sourcesText).toContain("frying");
      // Must NOT assert that PM2.5 is always or guaranteed >500
      expect(sourcesText).not.toMatch(/always\s*exceed(?:s|ing)\s*500/i);
      expect(sourcesText).not.toMatch(/guaranteed\s*500/i);
    });

    it("mandates exterior chimney/exhaust ventilation and prohibits unvented cooking", () => {
      const actionsText = kitchenGuide.recommendedActions.join(" ");
      expect(actionsText).toMatch(/externally|outdoors|exterior/);
      expect(actionsText).toContain("exhaust chimney");
    });
  });

  describe("Gas Appliance Distinctions & Combustion Safety", () => {
    const bathroomGuide = ROOM_PROTECTION_GUIDES.find(
      (g) => g.room === "bathroom"
    )!;
    const kitchenGuide = ROOM_PROTECTION_GUIDES.find(
      (g) => g.room === "kitchen"
    )!;
    const bedroomGuide = ROOM_PROTECTION_GUIDES.find(
      (g) => g.room === "bedroom"
    )!;

    it("distinguishes gas water heaters: requires professional installation, combustion-air provision, and outdoor flue venting", () => {
      const actionsText = bathroomGuide.recommendedActions.join(" ");
      expect(actionsText).toContain("combustion-air provision");
      expect(actionsText).toContain("flue venting");
      expect(actionsText).toContain("exterior");
      expect(
        CARBON_MONOXIDE_SAFETY.applianceDistinctions.gasWaterHeaters
      ).toContain("combustion-air provision");
      expect(
        CARBON_MONOXIDE_SAFETY.applianceDistinctions.gasWaterHeaters
      ).toContain("outdoor flue venting");
    });

    it("distinguishes gas stoves: recommends adequate ventilation and externally vented range hood, but does NOT claim every stove needs a dedicated flue pipe", () => {
      const kitchenVentText = kitchenGuide.ventilationConsiderations.join(" ");
      expect(kitchenVentText).toContain(
        "do not require a dedicated appliance flue pipe"
      );
      expect(kitchenVentText).toContain("range hood");

      const kitchenRecText = kitchenGuide.recommendedActions.join(" ");
      expect(kitchenRecText).toContain("externally vented range hood");

      expect(
        CARBON_MONOXIDE_SAFETY.applianceDistinctions.gasStovesAndCooktops
      ).toContain("do not require dedicated appliance flue pipes");
    });

    it("clearly explains unvented combustion heater risks (oxygen depletion, CO hazard) and rejects exhaust fan workarounds", () => {
      const bedroomAvoidText = bedroomGuide.actionsToAvoid.join(" ");
      expect(bedroomAvoidText).toContain("deplete oxygen");
      expect(bedroomAvoidText).toContain("carbon monoxide");

      expect(
        CARBON_MONOXIDE_SAFETY.applianceDistinctions.unventedCombustionHeaters
      ).toContain("depleting ambient oxygen");
      expect(
        CARBON_MONOXIDE_SAFETY.applianceDistinctions.unventedCombustionHeaters
      ).toContain("An ordinary exhaust fan does not make an unsafe unvented heater safe");
    });

    it("strictly warns that an ordinary exhaust fan does NOT compensate for an unvented gas water heater", () => {
      const avoidText = bathroomGuide.actionsToAvoid.join(" ");
      expect(avoidText).toContain("DOES NOT compensate");
      expect(avoidText).toContain("unvented gas geyser");
    });

    it("explicitly states that carbon monoxide is completely odorless and cannot be detected by smell", () => {
      const combinedText = [
        ...bathroomGuide.actionsToAvoid,
        ...kitchenGuide.actionsToAvoid,
      ].join(" ");

      expect(combinedText).toContain("odorless");
      expect(combinedText).toContain("rely on smell");
      expect(combinedText).toContain("Fuel odorants");

      expect(CARBON_MONOXIDE_SAFETY.properties).toContain("colorless, odorless, and tasteless");
      expect(CARBON_MONOXIDE_SAFETY.odorantClarification).toContain("do NOT detect carbon monoxide");
    });

    it("includes certified CO alarm education (UL 2034 / EN 50291 standard)", () => {
      const combinedText = [
        ...bathroomGuide.recommendedActions,
        ...kitchenGuide.recommendedActions,
      ].join(" ");

      expect(combinedText).toMatch(/UL\s*2034|EN\s*50291/);
      expect(combinedText).toContain("electrochemical");
      expect(CARBON_MONOXIDE_SAFETY.certifiedAlarms).toMatch(/UL\s*2034|EN\s*50291/);
    });

    it("mandates life-safety emergency action: evacuate immediately, call emergency services, do not re-enter until declared safe", () => {
      const kitchenMaintenance = kitchenGuide.maintenanceChecklist.join(" ");
      const bathroomMaintenance = bathroomGuide.maintenanceChecklist.join(" ");

      expect(kitchenMaintenance).toContain("evacuate all occupants to fresh outdoor air");
      expect(kitchenMaintenance).toContain("contact emergency services");
      expect(kitchenMaintenance).toContain("do not re-enter until declared safe");

      expect(bathroomMaintenance).toContain("evacuate all occupants to fresh outdoor air");
      expect(bathroomMaintenance).toContain("contact emergency services");
      expect(bathroomMaintenance).toContain("do not re-enter until declared safe");

      expect(CARBON_MONOXIDE_SAFETY.emergencyAction).toContain("evacuate all occupants and pets into fresh outdoor air");
      expect(CARBON_MONOXIDE_SAFETY.emergencyAction).toContain("Call emergency services from outside");
      expect(CARBON_MONOXIDE_SAFETY.emergencyAction).toContain("Do NOT re-enter the building");
    });
  });

  describe("Air Purifier Education & Sizing Guidance", () => {
    it("distinguishes mechanical particle filtration from gas removal, stating HEPA does not remove CO", () => {
      expect(AIR_PURIFIER_EDUCATION.hepaExplanation).toContain("99.97%");
      expect(AIR_PURIFIER_EDUCATION.hepaExplanation).toContain("0.3 microns");
      expect(AIR_PURIFIER_EDUCATION.hepaExplanation).toContain(
        "does NOT remove chemical gases"
      );
      expect(AIR_PURIFIER_EDUCATION.hepaExplanation).toContain("carbon monoxide");
    });

    it("does not promise that an air purifier makes indoor air completely safe", () => {
      expect(AIR_PURIFIER_EDUCATION.hepaExplanation).toContain(
        "does not make indoor air completely safe"
      );
    });

    it("describes 4-5 ACH as a practical sizing target, not a universal safety threshold", () => {
      expect(AIR_PURIFIER_EDUCATION.cadrAndAchGuide).toContain("4 to 5 ACH");
      expect(AIR_PURIFIER_EDUCATION.cadrAndAchGuide).toContain(
        "practical engineering sizing guideline"
      );
      expect(AIR_PURIFIER_EDUCATION.cadrAndAchGuide).toContain(
        "NOT a universal safety threshold"
      );
    });

    it("includes explicit CADR and ACH unit formulas with conversion factors", () => {
      expect(AIR_PURIFIER_EDUCATION.cadrAndAchGuide).toContain(
        "ACH = (CADR [CFM] × 60) / Room Volume [cu ft]"
      );
      expect(AIR_PURIFIER_EDUCATION.cadrAndAchGuide).toContain(
        "ACH = CADR [m³/h] / Room Volume [m³]"
      );
      expect(AIR_PURIFIER_EDUCATION.cadrAndAchGuide).toContain("1 CFM ≈ 1.699 m³/h");
    });

    it("explains real-world performance factors including fan speed, filter loading, and room leakage", () => {
      expect(AIR_PURIFIER_EDUCATION.cadrAndAchGuide).toContain("turbo fan speed");
      expect(AIR_PURIFIER_EDUCATION.cadrAndAchGuide).toContain("sleep mode");
      expect(AIR_PURIFIER_EDUCATION.cadrAndAchGuide).toContain("filter loading");
      expect(AIR_PURIFIER_EDUCATION.cadrAndAchGuide).toContain("building air leakage");
    });

    it("explains activated carbon capabilities and limits (saturates, no CO removal)", () => {
      expect(
        AIR_PURIFIER_EDUCATION.activatedCarbonCapabilitiesAndLimits
      ).toContain("CANNOT remove carbon monoxide");
      expect(
        AIR_PURIFIER_EDUCATION.activatedCarbonCapabilitiesAndLimits
      ).toContain("saturate");
    });

    it("contains an explicit, prominent health warning against ozone generators", () => {
      expect(AIR_PURIFIER_EDUCATION.ozoneGeneratorWarning).toContain(
        "CRITICAL HEALTH WARNING"
      );
      expect(AIR_PURIFIER_EDUCATION.ozoneGeneratorWarning).toContain(
        "toxic pulmonary irritant"
      );
    });
  });

  describe("Scientific Citations & Authoritative References", () => {
    it("contains authoritative citations matching specific claims with valid HTTPS URLs", () => {
      expect(SCIENTIFIC_ATTRIBUTIONS.length).toBeGreaterThanOrEqual(4);

      const urls = SCIENTIFIC_ATTRIBUTIONS.map((a) => a.url);
      expect(urls.some((u) => u.includes("who.int"))).toBe(true);
      expect(urls.some((u) => u.includes("epa.gov/indoor-air-quality-iaq"))).toBe(
        true
      );
      expect(urls.some((u) => u.includes("carbon-monoxides-impact"))).toBe(true);
      expect(urls.some((u) => u.includes("cpcb.nic.in"))).toBe(true);

      for (const attr of SCIENTIFIC_ATTRIBUTIONS) {
        expect(attr.url.startsWith("https://")).toBe(true);
        expect(attr.scope.length).toBeGreaterThan(15);
      }
    });
  });
});
