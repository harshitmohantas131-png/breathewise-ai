# BreatheWiseAI — Level 5.3 Audit Report: Final Factor Provenance & Scope 2 Boundary Audit

**Project:** BreatheWiseAI (*Breathe smarter. Live cleaner.*)  
**Hackathon:** Google Prompt Wars Virtual Hackathon 2026 — Challenge 6  
**Milestone:** LEVEL 5.3 — Final Factor Provenance & Scope 2 Boundary Audit  
**Baseline Approved Commit:** `1f23d0c` (`fix(level-5.2): finalize emission factor provenance and accounting separation`)  
**Audit Date:** 2026-11-23  

---

## 1. Executive Summary

Milestone **Level 5.3** audits and hardens the scientific disclosures and accounting boundaries of the **Sustainable Impact Analyzer** module in BreatheWiseAI. Following the foundational boundary separations established in Level 5.2, Level 5.3 resolves the final two scientific nuances identified in the peer review:

1. **Central Electricity Authority (CEA) Grid Factor Scope 2 Boundary & T&D Losses:**
   - The official CEA Version 22.0 (August 2026) factor of **0.675 kg CO₂/kWh** (0.675 tCO₂/MWh) for FY 2025–26 represents the **generation-weighted average direct generation emission rate at generator busbars** including Renewable Energy Sources (RES).
   - **T&D Loss Disclosure:** When applied directly to consumer-metered or utility-billed electricity, this estimate evaluates generation-level emissions and **strictly excludes Transmission & Distribution (T&D) grid losses** (~15–20% in India). Describing 0.675 as a "fully loss-adjusted consumer-socket factor" without T&D markup was technically imprecise. The platform now affirmatively discloses that T&D losses are excluded, avoiding artificial markup while providing complete institutional provenance.
   - **Clear Separation from CDM Baselines:** The generation-weighted average is strictly distinguished from marginal baselines (Simple Operating Margin = 0.912 tCO₂/MWh, Build Margin = 0.785 tCO₂/MWh, Combined Margin = 0.849 tCO₂/MWh).
   - **Gas Basis:** Direct fossil generation combustion CO₂ only (not CO₂e, and not a full life-cycle factor; excludes upstream fuel extraction and refining).

2. **US EPA WARM Packaging Per-Item Mass Provenance & Finished-Product Conversion Limitation:**
   - **Illustrative Mass Benchmarks:** The per-item masses of **18.5 g** (500ml PET bottle) and **5.5 g** (single-use HDPE carry bag) are explicitly labeled as **illustrative product assumptions (representative benchmarks)**, rather than official or universal industry standards. Actual packaging weights vary significantly across manufacturers, bottle wall thicknesses (~9.9g ultra-lightweight to 24g+ rigid containers), and bag gauges (~4.5g ultra-thin to 15g+ heavy-duty carry bags).
   - **Source Provenance:** Beverage Marketing Corporation / US EPA WARM Containers Background for PET (18.5g); United Nations Environment Programme (UNEP) / Danish EPA Life Cycle Assessment of Grocery Carrier Bags (2018) for HDPE (5.5g).
   - **Finished-Product Conversion Limitation:** US EPA WARM Version 15 source reduction factors evaluate avoided raw material extraction, virgin polymer synthesis, and avoided end-of-life landfill/combustion. They **explicitly exclude container converting processes (such as bottle stretch blow-molding and film extrusion)**. The UI, methodology notes, and AI guardrails now affirmatively disclose that per-item figures represent avoided virgin polymer synthesis and disposal, not complete finished-product manufacturing lifecycles.
   - **Geographic Limitation:** US EPA WARM is a US-centric model and is never presented as an India-specific benchmark.

3. **Anti-Hallucination & AI Safeguards:**
   - Enhanced `validateNoUnsupportedEcoClaims` with comprehensive regex guards rejecting any AI generation claiming that EPA WARM is India-specific, that CEA 0.675 includes T&D losses, that bottle blow-molding or film extrusion is included, or that 18.5g / 5.5g are certified universal standards.

---

## 2. Factor Provenance & Methodology Summary

| Category | Factor Key | Value | Unit | Gas Basis | Accounting Scope & Boundary | Provenance / Publication | Limitations & Disclosures |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Grid Electricity** | `GRID_INDIA_CEA` | **0.675** | kg CO₂/kWh | Direct Combustion CO₂ | Scope 2 Indirect (Generation at Busbars) | Central Electricity Authority (CEA) User Guide v22.0 (Aug 2026), FY 2025–26 | Generation-weighted average including RES. **Excludes T&D losses** (~15–20% in India) and upstream fuel extraction. Distinct from OM (0.912), BM (0.785), CM (0.849). |
| **Historical Grid (FY25)** | `GRID_INDIA_CEA_HISTORICAL_FY25` | 0.710 | kg CO₂/kWh | Direct Combustion CO₂ | Scope 2 Indirect (Generation at Busbars) | CEA User Guide v21.0, FY 2024–25 | Historical scenario preserved for longitudinal comparability. Excludes T&D losses. |
| **Historical Grid (FY23)** | `GRID_INDIA_CEA_HISTORICAL_FY23` | 0.716 | kg CO₂/kWh | Direct Combustion CO₂ | Scope 2 Indirect (Generation at Busbars) | CEA User Guide v20.0, FY 2022–23 | Historical scenario preserved for longitudinal comparability. Excludes T&D losses. |
| **Electric Metro** | `TRANSPORT_METRO` | 0.018 | kg CO₂/p-km | Direct Combustion CO₂ | Scope 2 Indirect (Traction Energy) | CEA v22.0 grid factor (0.675) × DMRC traction intensity (0.0265 kWh/p-km) | Recalculated using FY 2025–26 grid rate. Excludes transit station HVAC and construction. |
| **Electric 2-Wheeler** | `TRANSPORT_ELECTRIC_2W` | 0.024 | kg CO₂/km | Direct Combustion CO₂ | Scope 2 Indirect (Vehicle Charging) | CEA v22.0 grid factor (0.675) × BEE EV 2W efficiency (0.035 kWh/km) | Direct vehicle operational electricity charging. Excludes battery manufacturing and T&D losses. |
| **Electric Car** | `TRANSPORT_ELECTRIC_CAR` | 0.088 | kg CO₂/km | Direct Combustion CO₂ | Scope 2 Indirect (Vehicle Charging) | CEA v22.0 grid factor (0.675) × BEE EV 4W efficiency (0.130 kWh/km) | Direct vehicle operational electricity charging. Excludes battery manufacturing and T&D losses. |
| **Packaging (PET Bottle)** | `WASTE_PET_BOTTLE_AVOIDED` | 0.044 | kg CO₂e/item | Cradle-to-Grave Life-Cycle CO₂e | Scope 3 Avoided Waste & Virgin Resin | US EPA WARM v15 (-2.17 MTCO₂E/ton = 2.392 kg CO₂e/kg) × 18.5g illustrative benchmark | **Illustrative 18.5g assumption** (BMC/EPA). **Excludes bottle blow-molding conversion energy**. US model geographic limits. |
| **Packaging (HDPE Bag)** | `WASTE_PLASTIC_BAG_AVOIDED` | 0.009 | kg CO₂e/item | Cradle-to-Grave Life-Cycle CO₂e | Scope 3 Avoided Waste & Virgin Resin | US EPA WARM v15 (-1.42 MTCO₂E/ton = 1.565 kg CO₂e/kg) × 5.5g illustrative benchmark | **Illustrative 5.5g assumption** (UNEP/Danish EPA). **Excludes film extrusion conversion energy**. US model geographic limits. |

---

## 3. Files Audited and Updated

1. **`src/types/sustainable-impact.ts`:**
   - Extended `EmissionFactorEntry` with:
     - `tdLossesExcluded?: boolean`
     - `finishedProductConversionExcluded?: boolean`
     - `itemMassGrams?: number`
     - `itemMassProvenance?: { source: string; productType: string; date: string; isIllustrativeAssumption: boolean; variationNotes: string; }`
2. **`src/lib/impact/factor-registry.ts`:**
   - Updated `FACTOR_SOURCES.CEA_2026` notes documenting generator busbar boundary, direct combustion CO₂ only, explicit T&D loss exclusion, and distinction from OM/BM/CM.
   - Updated `FACTOR_SOURCES.EPA_WARM_2023` notes documenting virgin polymer synthesis boundary and finished-product conversion exclusions.
   - Updated `GRID_INDIA_CEA`, `GRID_INDIA_CEA_HISTORICAL_FY25`, `GRID_INDIA_CEA_HISTORICAL_FY23` with `tdLossesExcluded: true`, generation-weighted average naming, and explicit assumptions.
   - Updated `WASTE_PET_BOTTLE_AVOIDED` and `WASTE_PLASTIC_BAG_AVOIDED` with `isIllustrative: true`, `finishedProductConversionExcluded: true`, `itemMassGrams`, and complete `itemMassProvenance` records detailing source citations and mass variation across packaging types.
3. **`src/lib/impact/impact-calculator.ts`:**
   - Updated `METHODOLOGY_DISCLAIMER` to disclose CEA generation-weighted factor (excluding T&D losses) and EPA WARM resin-only factors with illustrative masses (excluding container converting).
   - Updated `calculateElectricityImpact` step description and formula strings to state `[excludes T&D losses]`.
   - Updated `calculateWasteImpact` step descriptions and formula strings to state illustrative mass benchmarks (18.5g, 5.5g) and conversion exclusions (`excludes blow-molding`, `excludes film extrusion`).
   - Updated `calculateTotalActionImpact` methodology notes with comprehensive boundary disclosures.
4. **`src/lib/impact/action-library.ts`:**
   - Updated `energy_ac_temperature_setpoint` and `energy_led_retrofit` to explicitly disclose T&D loss exclusion in electricity grid assumptions.
   - Updated `waste_reusable_water_bottle` and `waste_reusable_shopping_bag` to document illustrative benchmark assumptions and conversion exclusions.
5. **`src/lib/ai/system-prompts.ts`:**
   - Updated `BREATHEWISE_SUSTAINABILITY_PLANNER_SYSTEM_PROMPT` to enforce CEA generation-weighted terminology at busbars (excluding T&D losses) and packaging illustrative mass / conversion exclusions.
6. **`src/lib/ai/sustainability-planner.ts`:**
   - Updated planner prompt delimiters and boundaries with Level 5.3 specifications.
7. **`src/lib/validation/impact-schema.ts`:**
   - Added regex guards to `FORBIDDEN_AIR_QUALITY_CLAIMS`:
     - Rejects claims that EPA WARM is India-specific.
     - Rejects claims that CEA 0.675 includes T&D losses.
     - Rejects claims that bottle blow molding, film extrusion, or finished product conversion is included.
     - Rejects claims that 18.5g or 5.5g is an official, certified, or universal standard weight.
8. **`src/components/impact/sustainable-impact-shell.tsx`:**
   - Updated stat cards and calculator select options to display `(excludes T&D losses)` for electricity and `(illustrative benchmark; excludes container blow-molding/extrusion)` for packaging waste.
9. **`tests/unit/factor-registry.test.ts`:**
   - Added tests verifying `tdLossesExcluded: true`, generation-weighted average terminology, `itemMassProvenance`, illustrative assumption classification, and conversion exclusions.
10. **`tests/unit/impact-calculator.test.ts`:**
    - Verified step descriptions and formulas reflect `excludes T&D losses`, illustrative bottle/bag benchmarks, and conversion exclusions.
11. **`tests/unit/sustainability-planner.test.ts`:**
    - Added anti-hallucination tests verifying rejection of invalid boundary claims.
12. **`docs/ARCHITECTURE.md` & `README.md`:**
    - Updated documentation to reflect Level 5.3 factor provenance, Scope 2 boundary classifications, and test pass counts.

---

## 4. Verification and Quality Gates

| Verification Gate | Command | Result | Notes |
| :--- | :--- | :--- | :--- |
| **Unit & Integration Tests** | `npm run test` (Vitest) | **PASS** (307/307 passed across 30 suites) | 100% deterministic calculations verified |
| **TypeScript Typecheck** | `npm run typecheck` (`tsc --noEmit`) | **PASS** (0 errors) | Strict type contracts verified |
| **ESLint Quality Check** | `npm run lint` (`next lint`) | **PASS** (0 warnings/errors) | Core web vitals & strict linting compliant |
| **Production Build** | `npm run build` (`next build`) | **PASS** (11/11 pages statically prerendered) | Optimized standalone App Router build |

---

## 5. Strict Scope Compliance

- **No New Features Introduced:** The changes strictly audit and correct factor provenance, Scope 2 boundaries, and packaging conversions.
- **No Unrelated Code Touched:** Air quality telemetry, daily routine planner, and indoor air modules remain intact.
- **Baseline Preserved:** All 30 test suites continue to pass without network dependencies or live API key requirements.
- **STRICT SCOPE STOP:** Level 5.3 is complete. Do not begin Level 6.
