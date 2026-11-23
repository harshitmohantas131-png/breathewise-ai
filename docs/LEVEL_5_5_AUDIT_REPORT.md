# Level 5.5 & 5.5.1: Packaging Mass Provenance & Material-Factor Integrity Audit Report

**Project:** BreatheWiseAI (*Breathe smarter. Live cleaner.*)  
**Hackathon:** Google Prompt Wars Virtual Hackathon 2026 — Challenge 6  
**Milestone:** LEVEL 5.5 & LEVEL 5.5.1 — Packaging Mass Provenance & Material-Factor Integrity  
**Approved Baseline:** `65da41d` (Level 5.4)  
**Level 5.5 Commit:** `1cb5a68` (`fix(level-5.5): finalize packaging mass provenance`)  
**Level 5.5.1 Commit:** `f270446` (`fix(level-5.5.1): enforce packaging material factor integrity`)  
**Status:** ✅ Fully Implemented, Audited & Verified  

---

## Executive Summary

Milestones **Level 5.5** and **Level 5.5.1** comprehensively resolve the scientific attribution, material-factor integrity, and parameter bounds for consumer packaging waste in the **Sustainable Impact Analyzer**:

1. **HDPE Carrier Bag Provenance Audit:** Verified Table 2 of the Danish EPA LCA report (*Life Cycle Assessment of Grocery Carrier Bags*, 2018). Confirmed that the study evaluates LDPE carrier bags (simple LDPE: 17.9 g, LDPE average: 24.2 g, rigid handle: 29.0 g) and does **NOT** report or establish a 5.5 g HDPE bag. Completely removed false claims of Danish EPA attribution, eliminated relabeling of LDPE as HDPE, and established 5.5 g as an explicitly selected illustrative project benchmark without external verification.
2. **PET Beverage Bottle Provenance Audit:** Verified US EPA WARM v15 containers documentation and Beverage Marketing Corporation surveys. Confirmed that WARM evaluates raw resin mass reduction and does not certify an 18.5 g container standard. Reclassified 18.5 g as an explicitly selected illustrative project benchmark, disclosed commercial variation (~9.9 g ultra-lightweight to 24 g+ carbonated bottles), and removed unverified EPA/BMC attribution.
3. **Material-Factor Integrity Enforcement (Level 5.5.1):** Guaranteed that `itemType` and `assumedMaterial` cannot produce an invalid material-factor combination:
   - `reusable_water_bottle` strictly requires `PET` (throws a clear validation error if paired with `HDPE`).
   - `reusable_shopping_bag` strictly requires `HDPE` (throws a clear validation error if paired with `PET`).
   - Qualitative actions (`composting_organic`, `general_waste_reduction`) strictly reject plastic resin materials.
   - Enforced at both the calculation engine runtime (`calculateWasteImpact`) and schema boundary (`WasteCalculationInputSchema.superRefine`).
4. **Custom Mass Bounds Enforcement (Level 5.5.1):** Enforced that `customItemMassGrams` strictly validates and rejects zero, negative values, `NaN`, `Infinity`, `-Infinity`, and values exceeding 1000 g.
5. **Default Illustrative Mass Preservation:** Confirmed that when `customItemMassGrams` is omitted, the calculation engine deterministically preserves default illustrative masses of **18.5 g PET** (0.044 kg CO2e/bottle) and **5.5 g HDPE** (0.009 kg CO2e/bag).
6. **Resin Material Mapping Integrity:** Verified that EPA WARM resin source-reduction factors are preserved and strictly matched to corresponding resins ($-2.17\,\text{MTCO}_2\text{E/ton} = 2.392\,\text{kg CO}_2\text{e/kg}$ for PET; $-1.42\,\text{MTCO}_2\text{E/ton} = 1.565\,\text{kg CO}_2\text{e/kg}$ for HDPE).
7. **AI Anti-Hallucination Guardrails:** Added strict regex validation patterns in `impact-schema.ts` and system prompt directives prohibiting false claims that Danish EPA reports 5.5 g HDPE bags, EPA/BMC established 18.5 g bottles, illustrative assumptions are certified industry averages, or resin factors represent complete finished-product lifecycle emissions.

---

## 1. Audit Findings & Corrective Actions

### 1.1 Danish EPA LCA (2018) & HDPE Carry Bag Audit

| Evaluation Item | Pre-Audit Claim (Level 5.4) | Verified Primary Literature Reality | Level 5.5 / 5.5.1 Corrective Action |
|---|---|---|---|
| **Primary Source** | Danish EPA LCA (2018), Table 2.1 | Danish EPA, *Life Cycle Assessment of Grocery Carrier Bags* (2018), Table 2, Page 26 | Removed claim that 5.5 g is reported by this study. |
| **Material Evaluated in Study** | Relabeled as HDPE | Evaluates LDPE (simple: 17.9 g, average: 24.2 g, rigid handle: 29.0 g), PP, paper, and cotton | Confirmed Danish EPA evaluates LDPE, not HDPE. LDPE data is never relabeled as HDPE. |
| **5.5 g Item Mass Status** | "Reported in Danish EPA Table 2.1" | Not found in study; typical thin Indian/global retail bag benchmark | Reclassified as an **explicitly selected illustrative project assumption** without claiming external verification. |
| **Mass Variation Disclosure** | Brief footnote | Commercial bag masses vary significantly (~4.5 g ultra-thin to 15 g+ compliant with Indian 50-micron rules) | Explicitly disclosed commercial mass variation in registry, UI, formula steps, and assumptions. |
| **Configurability & Bounds** | Hardcoded 5.5 g | User cannot configure specific bag mass or material | Made `customItemMassGrams` (1–1000g) and `assumedMaterial` independently configurable. |

### 1.2 US EPA WARM v15 & PET Bottle Audit

| Evaluation Item | Pre-Audit Claim (Level 5.4) | Verified Primary Literature Reality | Level 5.5 / 5.5.1 Corrective Action |
|---|---|---|---|
| **EPA WARM v15 Role** | Attributed 18.5 g mass to EPA/BMC | EPA WARM provides resin factors ($-2.17\,\text{MTCO}_2\text{E/ton}$ PET). Does not certify 18.5 g container mass | Removed attribution of 18.5 g mass to US EPA or Beverage Marketing Corporation. |
| **18.5 g Mass Status** | "Certified/verified industry benchmark" | Internal illustrative benchmark scenario for single-serve 500ml cold-fill PET bottle | Reclassified as an **explicitly selected illustrative project assumption**. |
| **Mass Variation Disclosure** | Narrow range cited | Commercial 500ml PET bottles vary from ~9.9 g to 13 g (lightweight water) to 24 g+ (carbonated soda) | Added explicit variation disclosures across all documentation, UI, and factor entries. |
| **Configurability & Bounds** | Hardcoded 18.5 g | Fixed calculation only | `customItemMassGrams` (1–1000g) enables custom bottle mass inputs with dynamic avoided emissions. |

---

## 2. Mathematical & Material Mapping Integrity

All packaging calculations strictly adhere to WARM v15 source reduction factors applied solely to verified resin materials:

$$\text{Avoided CO}_2\text{e (kg)} = \text{Count Avoided} \times \left( \frac{\text{Assumed Mass (g)}}{1000} \right) \times \text{Resin Source Reduction Factor (kg CO}_2\text{e/kg)}$$

### Default Illustrative Scenarios:
1. **PET Water Bottle (Default Scenario):**
   - Assumed Material: `PET` (Polyethylene Terephthalate)
   - Assumed Item Mass: $18.5\,\text{g}$ ($0.0185\,\text{kg}$) — *Illustrative project assumption*
   - Resin Factor: $-2.17\,\text{MTCO}_2\text{E/ton} \times 1.10231 = 2.392\,\text{kg CO}_2\text{e/kg PET}$ (current mix)
   - Default Factor per Item: $0.0185 \times 2.392 = 0.04425 \to 0.044\,\text{kg CO}_2\text{e/bottle}$
2. **HDPE Carry Bag (Default Scenario):**
   - Assumed Material: `HDPE` (High-Density Polyethylene)
   - Assumed Item Mass: $5.5\,\text{g}$ ($0.0055\,\text{kg}$) — *Illustrative project assumption*
   - Resin Factor: $-1.42\,\text{MTCO}_2\text{E/ton} \times 1.10231 = 1.565\,\text{kg CO}_2\text{e/kg HDPE}$ (current mix)
   - Default Factor per Item: $0.0055 \times 1.565 = 0.00861 \to 0.009\,\text{kg CO}_2\text{e/bag}$

### Custom Configured Scenarios:
- **Example: 12 g Ultra-lightweight PET Bottle:**
  $$\text{Avoided} = 20 \times 0.012\,\text{kg} \times 2.392\,\text{kg CO}_2\text{e/kg} = 0.574\,\text{kg CO}_2\text{e}$$
- **Example: 8 g Retail HDPE Bag:**
  $$\text{Avoided} = 15 \times 0.008\,\text{kg} \times 1.565\,\text{kg CO}_2\text{e/kg} = 0.188\,\text{kg CO}_2\text{e}$$

---

## 3. Code Modifications & Integrity Enhancements

### 3.1 Material-Factor Mismatch Validation (`src/lib/impact/impact-calculator.ts`)
```typescript
if (input.assumedMaterial !== undefined) {
  if (input.itemType === "reusable_water_bottle" && input.assumedMaterial !== "PET") {
    throw new Error(
      `Invalid material-factor combination: itemType 'reusable_water_bottle' requires material 'PET' (received '${input.assumedMaterial}'). Mismatched material combinations are not permitted.`
    );
  }
  if (input.itemType === "reusable_shopping_bag" && input.assumedMaterial !== "HDPE") {
    throw new Error(
      `Invalid material-factor combination: itemType 'reusable_shopping_bag' requires material 'HDPE' (received '${input.assumedMaterial}'). Mismatched material combinations are not permitted.`
    );
  }
  if (
    (input.itemType === "composting_organic" || input.itemType === "general_waste_reduction") &&
    input.assumedMaterial
  ) {
    throw new Error(
      `Invalid material-factor combination: qualitative itemType '${input.itemType}' does not accept plastic resin material '${input.assumedMaterial}'.`
    );
  }
}
```

### 3.2 Schema-Level Mismatch & Bounds Enforcement (`src/lib/validation/impact-schema.ts`)
```typescript
export const WasteCalculationInputSchema = z
  .object({
    itemType: z.enum([
      "reusable_water_bottle",
      "reusable_shopping_bag",
      "composting_organic",
      "general_waste_reduction",
    ]),
    countAvoided: z.number().int().nonnegative().max(10000),
    customItemMassGrams: z.number().positive().max(1000).optional(),
    assumedMaterial: z.enum(["PET", "HDPE"]).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.assumedMaterial) {
      if (data.itemType === "reusable_water_bottle" && data.assumedMaterial !== "PET") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Invalid material-factor combination: itemType 'reusable_water_bottle' requires material 'PET'.",
          path: ["assumedMaterial"],
        });
      }
      if (data.itemType === "reusable_shopping_bag" && data.assumedMaterial !== "HDPE") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Invalid material-factor combination: itemType 'reusable_shopping_bag' requires material 'HDPE'.",
          path: ["assumedMaterial"],
        });
      }
      if (
        (data.itemType === "composting_organic" || data.itemType === "general_waste_reduction") &&
        data.assumedMaterial
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Invalid material-factor combination: itemType '${data.itemType}' does not accept plastic resin material.`,
          path: ["assumedMaterial"],
        });
      }
    }
  });
```

### 3.3 Regression Tests Added (`tests/unit/impact-calculator.test.ts`)
- **PET Bottle + PET Factor:** Verified valid calculation applying `WASTE_PET_BOTTLE_AVOIDED` ($0.044\,\text{kg CO}_2\text{e/item}$).
- **HDPE Bag + HDPE Factor:** Verified valid calculation applying `WASTE_PLASTIC_BAG_AVOIDED` ($0.009\,\text{kg CO}_2\text{e/item}$).
- **Mismatched Combinations Rejected:**
  - `reusable_water_bottle` + `HDPE` -> Throws error with informative message.
  - `reusable_shopping_bag` + `PET` -> Throws error with informative message.
  - `composting_organic` + `PET` -> Throws error with informative message.
- **Custom Mass Bounds Rejected:** Confirmed rejection of `0`, `-5`, `-0.01`, `NaN`, `Infinity`, `-Infinity`, `1001`, and `2500`.
- **Default Masses Confirmed:** Confirmed that default illustrative masses remain **18.5 g** for PET bottle and **5.5 g** for HDPE bag when omitted.
- **Schema-Level Validation Tested:** Confirmed that `WasteCalculationInputSchema.safeParse` rejects mismatched combinations and custom mass > 1000g.

---

## 4. Quality Gate Verification

| Gate | Command | Result | Details |
|---|---|---|---|
| **Unit & Integration Tests** | `npm run test` | ✅ **323 passed** | 30 test suites, 0 failures, 12 new Level 5.5/5.5.1 regression tests |
| **TypeScript Strict Checking** | `npm run typecheck` | ✅ **0 errors** | Strict type safety enforced across all modules |
| **ESLint Quality & Web Vitals** | `npm run lint` | ✅ **0 warnings / errors** | Full compliance with Next.js rules |
| **Production Build** | `npm run build` | ✅ **Completed** | All 11 static App Router routes compiled cleanly |

---

## 5. Strict Scope Compliance

- **Scope Adherence:** Only packaging material factor integrity, bounds validation, and regression tests were modified.
- **Modules Preserved:** Level 0–5.4 implementations (AQI ingestion, indoor air, daily routines, CEA electricity accounting, ARAI transport) remain completely intact and untouched.
- **Commits:**
  - Level 5.5 Commit: `1cb5a68` (`fix(level-5.5): finalize packaging mass provenance`)
  - Level 5.5.1 Commit: `f270446` (`fix(level-5.5.1): enforce packaging material factor integrity`)
- **Strict Stop:** Milestone complete. Level 6 has **NOT** been started.
