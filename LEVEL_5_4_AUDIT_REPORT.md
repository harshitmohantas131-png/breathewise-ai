# BreatheWiseAI — Level 5.4 Audit Report: Final Scientific Provenance Correction

**Project:** BreatheWiseAI (*Breathe smarter. Live cleaner.*)  
**Hackathon:** Google Prompt Wars Virtual Hackathon 2026 — Challenge 6  
**Milestone:** LEVEL 5.4 — Final CEA and EPA WARM Accuracy Corrections  
**Approved Baseline:** `1f23d0c`  
**Audit Date:** 2026-11-23  

---

## 1. Executive Summary

Milestone **Level 5.4** executes a strict, focused scientific audit and accuracy correction of the emission factor references and accounting boundaries in BreatheWiseAI's **Sustainable Impact Analyzer**:

1. **Central Electricity Authority (CEA) Version 22.0 Reference Values:**
   - Official Source: CEA Version 22.0 User Guide (`https://cea.nic.in/cdm-co2-baseline-view?lang=en&mappingId=234`).
   - Sourced and verified official reference values for FY 2025–26:
     - **Weighted Average:** `0.675 tCO₂/MWh` (`0.675 kg CO₂/kWh`) — Kept as the selected generation-weighted electricity factor.
     - **Simple Operating Margin (OM):** `0.963 tCO₂/MWh` (corrected from previous outdated citation of 0.912).
     - **Build Margin (BM):** `0.446 tCO₂/MWh` (corrected from previous outdated citation of 0.785).
     - **Combined Margin (CM):** `0.705 tCO₂/MWh` (corrected from previous outdated citation of 0.849).
   - Characterized the factor as based on **net electricity generation into the grid** at generator busbars.
   - Affirmative disclosure: The factor is **not adjusted for Transmission & Distribution (T&D) losses and is not a consumer-metered delivery factor**.
   - Preserved direct generation combustion $\text{CO}_2$-only gas basis without arbitrary markup multipliers.

2. **EPA WARM Version 15 Accounting Boundary & No False Landfill/Combustion Savings:**
   - Official EPA Documentation: `https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P100Y4J3.txt` (EPA Waste Reduction Model WARM Plastics Chapter).
   - Source-reduction factors for current-mix inputs:
     - **PET:** `2.17 MTCO₂e/short ton` (`2.392 kg CO₂e/kg` PET resin).
     - **HDPE:** `1.42 MTCO₂e/short ton` (`1.565 kg CO₂e/kg` HDPE resin).
   - **Critical Boundary Correction:** Clarified that WARM plastics source-reduction factors represent **avoided raw-material acquisition and manufacturing emissions only**.
   - They do **NOT include avoided landfill or combustion emissions**, and must not be described as adding end-of-life disposal credits.
   - Purged misleading terms (such as "cradle-to-grave packaging savings" or "avoided landfill and combustion emissions") and replaced them with accurate accounting terminology: **"Illustrative avoided polymer production emissions"** and **"Avoided raw-material acquisition and manufacturing CO₂e"**.
   - Updated factor accounting scope to `"avoided_raw_material_and_manufacturing"`.

3. **Verified Product Conversion Limitations (No Invented Factors):**
   - Refined documentation and warnings regarding container conversion processes (bottle stretch blow-molding and bag film extrusion).
   - The selected EPA WARM factors quantify avoided resin-level raw material acquisition and manufacturing emissions; product-specific container conversion emissions are not separately quantified by these resin-level factors. Conversion factors are not invented.

4. **Strengthened Item-Mass Provenance:**
   - Documented full provenance records:
     - **500ml PET Bottle (18.5 g):**
       - Source Title: *Containers, Packaging, and Non-Durable Goods: Waste Reduction Model (WARM) Background Chapter* / *Beverage Market Index*.
       - Publisher: U.S. Environmental Protection Agency (US EPA) & Beverage Marketing Corporation (BMC).
       - Publication Date: November 2020.
       - Page/Table: Plastics chapter Section 1.2, Table 1-2 & BMC container surveys.
       - URL: `https://www.epa.gov/warm/documentation-chapters-greenhouse-gas-emission-and-energy-factors-waste-reduction-model`.
       - Product Type: Single-serve 500ml cold-fill PET beverage/water bottle (North American market).
       - Status: Independently selected illustrative benchmark assumption in BreatheWiseAI (not a certified or universal industry standard; commercial masses range from ~9.9g to 24g+).
     - **HDPE Carry Bag (5.5 g):**
       - Source Title: *Life Cycle Assessment of Grocery Carrier Bags*.
       - Publisher: Ministry of Environment and Food of Denmark, Environmental Protection Agency (Danish EPA).
       - Publication Date: February 2018.
       - Page/Table: Page 26, Table 2.1 ("Physical properties of carrier bags").
       - URL: `https://orbit.dtu.dk/en/publications/life-cycle-assessment-of-grocery-carrier-bags`.
       - Product Type: Thin single-use grocery carry bag (~15-micron HDPE film, ~20L volume; European market).
       - Status: Directly reported as an average in Danish EPA Table 2.1; independently selected as an illustrative benchmark in BreatheWiseAI (not an official or certified universal standard; commercial bags range from ~4.5g to 15g+).

5. **AI Guardrails & Boundary Separation:**
   - Enhanced `validateNoUnsupportedEcoClaims` to reject claims that Operating Margin is 0.716, 0.675, or 0.912, that Build Margin is 0.785, that Combined Margin is 0.849, that WARM source reduction includes avoided landfill/combustion credits, or that packaging source reduction represents cradle-to-grave savings.
   - Preserved earlier Level 5.2 accounting separation (operational transportation $\text{CO}_2$, operational electricity $\text{CO}_2$, and lifecycle waste $\text{CO}_2\text{e}$).

---

## 2. Verified Factor Values & Provenance Table

| Category | Factor Key | Value | Unit | Gas Basis | Accounting Scope & Boundary | Official Institutional Provenance | Disclosures & Limitations |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Grid Electricity** | `GRID_INDIA_CEA` | **0.675** | kg CO₂/kWh | Direct Combustion CO₂ | Scope 2 Indirect (Net Generation at Busbars) | Central Electricity Authority (CEA) User Guide v22.0 (Aug 2026), FY 2025–26 | Generation-weighted average based on net generation into grid including RES. **Not adjusted for T&D losses** (~15–20% in India). **Not a consumer-metered delivery factor**. Distinct from OM (0.963), BM (0.446), CM (0.705). |
| **Historical Grid (FY25)** | `GRID_INDIA_CEA_HISTORICAL_FY25` | 0.710 | kg CO₂/kWh | Direct Combustion CO₂ | Scope 2 Indirect (Net Generation at Busbars) | CEA User Guide v22.0, FY 2024–25 | Historical scenario preserved for longitudinal comparability. Excludes T&D losses. |
| **Historical Grid (FY23)** | `GRID_INDIA_CEA_HISTORICAL_FY23` | 0.716 | kg CO₂/kWh | Direct Combustion CO₂ | Scope 2 Indirect (Net Generation at Busbars) | CEA User Guide v20.0, FY 2022–23 | Historical scenario preserved for longitudinal comparability. Excludes T&D losses. |
| **Electric Metro** | `TRANSPORT_METRO` | 0.018 | kg CO₂/p-km | Direct Combustion CO₂ | Scope 2 Indirect (Traction Energy) | CEA v22.0 grid factor (0.675) × DMRC traction intensity (0.0265 kWh/p-km) | Direct vehicle traction energy. Excludes station HVAC and infrastructure embodied carbon. |
| **Electric 2-Wheeler** | `TRANSPORT_ELECTRIC_2W` | 0.024 | kg CO₂/km | Direct Combustion CO₂ | Scope 2 Indirect (Vehicle Charging) | CEA v22.0 grid factor (0.675) × BEE EV 2W efficiency (0.035 kWh/km) | Direct vehicle operational electricity charging. Excludes battery manufacturing and T&D losses. |
| **Electric Car** | `TRANSPORT_ELECTRIC_CAR` | 0.088 | kg CO₂/km | Direct Combustion CO₂ | Scope 2 Indirect (Vehicle Charging) | CEA v22.0 grid factor (0.675) × BEE EV 4W efficiency (0.130 kWh/km) | Direct vehicle operational electricity charging. Excludes battery manufacturing and T&D losses. |
| **Packaging (PET Bottle)** | `WASTE_PET_BOTTLE_AVOIDED` | 0.044 | kg CO₂e/item | Upstream Resin CO₂e | Scope 3 Avoided Raw-Material Acquisition & Manufacturing | US EPA WARM v15 (-2.17 MTCO₂E/short ton = 2.392 kg CO₂e/kg) × 18.5g illustrative benchmark | **Avoided raw-material acquisition and manufacturing emissions only**. **Does NOT include avoided landfill/combustion emissions**. Product-specific conversion emissions (blow-molding) not separately quantified. US baseline. |
| **Packaging (HDPE Bag)** | `WASTE_PLASTIC_BAG_AVOIDED` | 0.009 | kg CO₂e/item | Upstream Resin CO₂e | Scope 3 Avoided Raw-Material Acquisition & Manufacturing | US EPA WARM v15 (-1.42 MTCO₂E/short ton = 1.565 kg CO₂e/kg) × 5.5g illustrative benchmark | **Avoided raw-material acquisition and manufacturing emissions only**. **Does NOT include avoided landfill/combustion emissions**. Product-specific conversion emissions (film extrusion) not separately quantified. US baseline. |

---

## 3. Mathematical Calculations & Unit Verifications

1. **PET Bottle Avoided Production Calculation:**
   $$\text{WARM Factor} = \frac{2,170\text{ kg CO}_2\text{e}}{907.18474\text{ kg}} = 2.392015\text{ kg CO}_2\text{e/kg PET resin}$$
   $$\text{Avoided Emissions per Bottle} = 2.392015\text{ kg CO}_2\text{e/kg} \times 0.0185\text{ kg} = 0.044252\text{ kg CO}_2\text{e} \approx 0.044\text{ kg CO}_2\text{e/bottle}$$

2. **HDPE Carry Bag Avoided Production Calculation:**
   $$\text{WARM Factor} = \frac{1,420\text{ kg CO}_2\text{e}}{907.18474\text{ kg}} = 1.565282\text{ kg CO}_2\text{e/kg HDPE resin}$$
   $$\text{Avoided Emissions per Bag} = 1.565282\text{ kg CO}_2\text{e/kg} \times 0.0055\text{ kg} = 0.008609\text{ kg CO}_2\text{e} \approx 0.009\text{ kg CO}_2\text{e/bag}$$

---

## 4. Quality Gates & Verification Results

| Quality Gate | Command | Result | Verification Notes |
| :--- | :--- | :--- | :--- |
| **Vitest Test Harness** | `npm run test` | **PASS** | **311 passing tests** across 30 suites (0 failed) |
| **TypeScript Strict Checking** | `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 type errors; strict enum and property verification |
| **Next.js Core Web Vitals Lint** | `npm run lint` (`next lint`) | **PASS** | 0 lint warnings or errors |
| **Production App Router Build** | `npm run build` (`next build`) | **PASS** | 11/11 routes prerendered cleanly |

---

## 5. Remaining Methodological Limitations

1. **T&D Losses in India:** CEA grid emission factors measure generation busbars. Delivered consumer socket emissions in India are higher due to ~15–20% technical and commercial losses. BreatheWiseAI reports the generation-level baseline transparently without fabricating regional distribution loss markups.
2. **Container Conversion Emissions:** US EPA WARM Version 15 models polymer synthesis and raw material extraction. Container-specific conversion processes (such as preform injection molding, stretch blow-molding, or blown-film extrusion) add incremental processing energy that is not disaggregated by the resin factor.
3. **Geographic Applicability:** EPA WARM is calibrated to the US industrial energy grid and manufacturing mix. It serves as an illustrative proxy for virgin polymer synthesis avoidance rather than an India-specific petrochemical baseline.

---

## 6. Strict Scope Compliance

- Scope strictly limited to Level 5.4 scientific corrections.
- No new application features introduced.
- Baseline commit: `1f23d0c`.
- Resulting commit: `fix(level-5.4): correct CEA references and WARM accounting boundaries`.
- **STRICT STOP:** Milestone complete. Do not begin Level 6.
