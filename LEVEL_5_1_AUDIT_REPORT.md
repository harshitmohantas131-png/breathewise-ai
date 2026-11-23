# BreatheWiseAI — Level 5.1 Emission Factor & Carbon Accounting Audit Report

**Project:** BreatheWiseAI  
**Tagline:** Breathe smarter. Live cleaner.  
**Hackathon:** Google Prompt Wars Virtual Hackathon 2026 — Challenge 6  
**Milestone:** LEVEL 5.1 — Emission Factor & Carbon Accounting Audit  
**Approved Baseline Commit:** `675863d` (Level 4.1.1)  
**Level 5 Baseline Commit:** `3b910f4`  
**Current Audit Milestone:** Level 5.1 Complete  

---

## 1. Executive Summary

Following the initial implementation of the Sustainable Impact Analyzer in Level 5, this targeted Level 5.1 audit systematically reviewed, hardened, and harmonized the entire scientific carbon accounting foundation of BreatheWiseAI.

All mathematical models, institutional emission registries, Zod validation guards, Gemini system prompts, interactive comparison calculators, and automated tests were audited against official primary publications from the **Central Electricity Authority (CEA)**, **Automotive Research Association of India (ARAI)**, **The Energy and Resources Institute (TERI)**, **Bureau of Energy Efficiency (BEE)**, and the **United States Environmental Protection Agency (US EPA WARM v15)**.

### Key Audit Outcomes
1. **CEA Grid Electricity Classification:** Corrected the mislabeling of the $0.716\,\text{kg CO}_2/\text{kWh}$ factor. Identified and classified it as the official **Weighted Average Grid Emission Rate Including Renewable Energy Sources (RES)** for **FY 2022–23** from CEA Version 20.0, suitable for location-based Scope 2 consumer electricity accounting (distinct from the Simple Operating Margin).
2. **Harmonized Transport Boundaries & Gas Basis:** Harmonized all 9 transit modes to a common **operational boundary** (Scope 1 tailpipe or Scope 2 traction/charging electricity) and a common **$\text{CO}_2$** gas basis per **passenger-kilometer (p-km)**, eliminating boundary mismatches.
3. **Active Mobility Scope Qualification:** Added explicit safeguards clarifying that while walking and cycling have zero direct operational tailpipe emissions, they do **not** have zero lifecycle emissions (due to bicycle manufacturing materials, maintenance, and dietary caloric replenishment).
4. **EPA WARM v15 Packaging Mass Conversions:** Converted base short-ton factors to verified item masses ($18.5\,\text{g}$ for $500\,\text{ml}$ PET bottles $\rightarrow 0.044\,\text{kg CO}_2\text{e/bottle}$; $5.5\,\text{g}$ for thin HDPE grocery carry bags $\rightarrow 0.010\,\text{kg CO}_2\text{e/bag}$) and added mandatory break-even reuse disclosures ($>50$ uses for stainless steel bottles; $>100$ uses for cotton totes).
5. **BEE Energy Efficiency Guidance:** Qualified the ~6% per 1°C AC thermostat saving as an engineering rule-of-thumb rather than a guaranteed household reduction, documenting the physical variables (ambient temperature, insulation, inverter compressor modulation).
6. **Zero Regression:** All 30 test suites and **296 automated tests** passed with zero failures, alongside clean TypeScript typecheck, zero ESLint warnings, and a successful production build.

---

## 2. CEA Grid Electricity Factor Correction

### 2.1 The Misclassification Issue
In the initial Level 5 implementation, the value `0.716 kg CO2/kWh` was labeled as an "operating-margin factor" and with the unit `kg CO2e/kWh`.

### 2.2 Official CEA Provenance & Classification
The Central Electricity Authority (CEA), Ministry of Power, Government of India publishes the *CO2 Baseline Database for the Indian Power Sector*.

- **Official Publication:** *CO2 Baseline Database for the Indian Power Sector, User Guide Version 20.0* (Published December 2024, reporting FY 2022–23).
- **Official Portal Link:** `https://cea.nic.in/cdm-co2-baseline-view/`
- **Exact CEA Classification:** In CEA Version 20.0, **$0.716\,\text{tCO}_2/\text{MWh} = 0.716\,\text{kg CO}_2/\text{kWh}$** is the **All-India Weighted Average Emission Rate Including Renewable Energy Sources (RES)**.
- **Operating Margin Distinction:** The Simple Operating Margin (OM) in the same database is distinct and higher (~$0.912\,\text{tCO}_2/\text{MWh}$ in v22.0) because it excludes low-cost, must-run resources such as hydro, nuclear, and renewables.
- **Latest Version 22.0 Series (August 2026):**
  - FY 2024–25 Weighted Average Rate (including RES): **$0.710\,\text{tCO}_2/\text{MWh}$** ($0.710\,\text{kg CO}_2/\text{kWh}$).
  - FY 2025–26 Weighted Average Rate (including RES): **$0.675\,\text{tCO}_2/\text{MWh}$** ($0.675\,\text{kg CO}_2/\text{kWh}$).
  - FY 2024–25 Simple Operating Margin (OM): **$0.912\,\text{tCO}_2/\text{MWh}$**.
- **Gas Basis Rigor:** CEA baseline databases exclusively report direct generation fossil fuel combustion **$\text{CO}_2$**. They do **not** report $\text{CO}_2\text{e}$ (upstream coal mining, methane leaks, and $\text{N}_2\text{O}$ are not included).
- **Accounting Suitability:** The Weighted Average factor (including RES) is the standard methodologically sound factor for **location-based Scope 2 consumer electricity socket accounting** under the GHG Protocol Scope 2 Guidance, as it reflects the average emissions intensity of the generation fleet delivering electrons to consumer households. The Operating Margin (OM) is specifically designed for Clean Development Mechanism (CDM) additionality baselines.

---

## 3. Transportation Emission Factor Harmonization

### 3.1 Accounting Scope and Boundary Harmonization
Comparing life-cycle emissions against direct tailpipe emissions creates an invalid mathematical subtraction. In Level 5.1, all transport modes are harmonized to:
1. **Accounting Scope:** Direct Operational (Scope 1 tailpipe combustion for petroleum vehicles; Scope 2 generation electricity for electric transit).
2. **Functional Unit:** Normalized to **passenger-kilometers (p-km)**.
3. **Gas Basis:** Harmonized to **$\text{CO}_2$** (because electric rail and EV charging derive from the Indian grid where CEA factors are reported in $\text{CO}_2$).

### 3.2 Harmonized Transport Factor Registry

| Transit Mode | Registry ID | Source & Methodology | Scope | Functional Unit | Value | Gas Basis |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Private Petrol Car (Solo)** | `TRANSPORT_PETROL_CAR_SOLO` | ARAI MIDC BS-VI ($16.2\,\text{km/L}$, $2.31\,\text{kg CO}_2/\text{L}$) | Scope 1 Operational | passenger-km | $0.142\,\text{kg CO}_2/\text{p-km}$ | $\text{CO}_2$ |
| **Private Diesel Car (Solo)** | `TRANSPORT_DIESEL_CAR_SOLO` | ARAI MIDC BS-VI ($19.4\,\text{km/L}$, $2.68\,\text{kg CO}_2/\text{L}$) | Scope 1 Operational | passenger-km | $0.138\,\text{kg CO}_2/\text{p-km}$ | $\text{CO}_2$ |
| **Ride-Hail / Taxi (Solo)** | `TRANSPORT_CAB_SOLO` | ARAI MIDC + 10% urban deadhead cruising | Scope 1 Operational | passenger-km | $0.155\,\text{kg CO}_2/\text{p-km}$ | $\text{CO}_2$ |
| **Electric Metro Rail** | `TRANSPORT_METRO` | DMRC CarbonLite ($0.0265\,\text{kWh/p-km} \times 0.716$) | Scope 2 Operational | passenger-km | $0.019\,\text{kg CO}_2/\text{p-km}$ | $\text{CO}_2$ |
| **Municipal City Bus** | `TRANSPORT_CITY_BUS` | DTC & TERI CNG fleet ($1.58\,\text{kg CO}_2/\text{v-km} \div 35\,\text{p}$) | Scope 1 Operational | passenger-km | $0.045\,\text{kg CO}_2/\text{p-km}$ | $\text{CO}_2$ |
| **Electric 2-Wheeler (EV)** | `TRANSPORT_ELECTRIC_2W` | ARAI Urban EV ($0.035\,\text{kWh/km} \times 0.716$) | Scope 2 Operational | passenger-km | $0.025\,\text{kg CO}_2/\text{p-km}$ | $\text{CO}_2$ |
| **Electric Passenger Car** | `TRANSPORT_ELECTRIC_CAR` | ARAI Urban EV ($0.130\,\text{kWh/km} \times 0.716$) | Scope 2 Operational | passenger-km | $0.093\,\text{kg CO}_2/\text{p-km}$ | $\text{CO}_2$ |
| **Carpooling (2 Persons)** | `TRANSPORT_CARPOOL_2P` | Vehicle baseline $\div 2$ passenger occupancy | Scope 1 Operational | passenger-km | $0.071\,\text{kg CO}_2/\text{p-km}$ | $\text{CO}_2$ |
| **Active Mobility (Walk/Bike)** | `TRANSPORT_ACTIVE` | Zero direct tailpipe combustion | Scope 1 Operational | passenger-km | $0.000\,\text{kg CO}_2/\text{p-km}$ | $\text{CO}_2$ |
| **Remote Work (Telecommute)** | `TRANSPORT_REMOTE_WORK` | Commute vehicular travel eliminated | Scope 1 Operational | passenger-km | $0.000\,\text{kg CO}_2/\text{p-km}$ | $\text{CO}_2$ |

### 3.3 Dynamic Vehicle Occupancy Conversion
The calculation engine now dynamically handles user-specified vehicle occupancy $N$:
$$\text{Emission Factor per p-km} = \frac{\text{Vehicle Emission Factor (v-km)}}{N}$$
If a user specifies a carpool of 2 commuters in a private petrol car, the engine computes $0.142 / 2 = 0.071\,\text{kg CO}_2/\text{p-km}$.

### 3.4 Active Mobility Lifecycle Qualification
Walking and cycling produce zero operational tailpipe emissions ($0.000\,\text{kg CO}_2/\text{km}$), but are explicitly qualified in the registry, UI, AI prompts, and validation guards:
> **Scientific Caveat:** Active mobility has zero direct operational tailpipe emissions, but does NOT have zero lifecycle emissions. Bicycles embody manufacturing materials (aluminum, steel, rubber), tire wear, and dietary caloric replenishment ($\sim 5\text{--}15\,\text{g CO}_2\text{e/km}$).

---

## 4. Waste Factor Provenance & Mass Conversions (EPA WARM v15)

### 4.1 Base Source Reduction Factors
Published factors in the US EPA Waste Reduction Model (WARM) Version 15 are reported in metric tons of carbon dioxide equivalent per short ton of material avoided:
- **PET Material Source Reduction Factor:** $-2.17\,\text{MTCO}_2\text{E / short ton}$
- **HDPE Material Source Reduction Factor:** $-1.68\,\text{MTCO}_2\text{E / short ton}$

Conversion to metric units ($1\,\text{short ton} = 907.185\,\text{kg}$):
$$\text{PET Factor} = \frac{2,170\,\text{kg CO}_2\text{e}}{907.185\,\text{kg}} = 2.392\,\text{kg CO}_2\text{e / kg PET}$$
$$\text{HDPE Factor} = \frac{1,680\,\text{kg CO}_2\text{e}}{907.185\,\text{kg}} = 1.852\,\text{kg CO}_2\text{e / kg HDPE}$$

### 4.2 Verified Item Mass & Unit Conversions
1. **Single-Use 500ml PET Beverage Bottle:**
   - Standard documented empty container mass: **$18.5\,\text{g}$** ($0.0185\,\text{kg}$).
   - *(Note: Ultra-lightweight water bottles weigh $\sim 9.9\,\text{g}$ yielding $\sim 0.024\,\text{kg CO}_2\text{e}$).*
   - Avoided emission per bottle:
     $$0.0185\,\text{kg PET} \times 2.392\,\text{kg CO}_2\text{e/kg} = 0.04425\,\text{kg CO}_2\text{e} \approx \mathbf{0.044\,\text{kg CO}_2\text{e / bottle}}$$
2. **Single-Use HDPE Plastic Carry Bag:**
   - Standard documented $15\text{--}20\,\mu\text{m}$ grocery carry bag mass: **$5.5\,\text{g}$** ($0.0055\,\text{kg}$).
   - Avoided emission per bag:
     $$0.0055\,\text{kg HDPE} \times 1.852\,\text{kg CO}_2\text{e/kg} = 0.01018\,\text{kg CO}_2\text{e} \approx \mathbf{0.010\,\text{kg CO}_2\text{e / bag}}$$

### 4.3 Embodied Manufacturing & Break-Even Reuse Thresholds
The audit added mandatory disclosures acknowledging that durable reusable products carry significant embodied manufacturing footprints:
- **Stainless Steel Water Bottle:** Requires **$>50$ uses** to break even against single-use PET bottles.
- **Cotton / Jute Tote Bag:** Requires **$>100$ uses** to break even against thin HDPE carry bags.

### 4.4 Organic Waste Composting
Residential organic waste diversion remains strictly marked `isQualitativeOnly: true` ($0.00\,\text{kg CO}_2\text{e}$ calculated). No fabricated residential methane capture numbers are assigned in the absence of verified on-site gas monitoring.

---

## 5. Bureau of Energy Efficiency (BEE) Energy Guidance

1. **AC Temperature Setpoint Guidance:**
   - The BEE rule-of-thumb (~6% compressor energy savings per 1°C increase between 20°C and 26°C) is retained as an **estimated engineering guideline**, NOT a guaranteed household reduction.
   - The registry, UI, and AI instructions explicitly explain that actual household savings depend on ambient temperature, relative humidity, room volume, building envelope insulation, and inverter compressor modulation.
2. **LED Lighting Retrofit Formula:**
   - Exposes a transparent engineering formula:
     $$\text{kWh Saved} = \frac{(60\,\text{W} - 9\,\text{W}) \times \text{hours/day} \times \text{days} \times \text{fixtures}}{1000\,\text{W/kW}}$$
   - Replacing 5 lamps operating 5 hours/day over 30 days saves $38.25\,\text{kWh/month}$ (or $\sim 20\text{--}25\,\text{kWh/month}$ for 3 fixtures).

---

## 6. Calculation Engine Safety & Boundary Safeguards

In `src/lib/impact/impact-calculator.ts`:
- **Boundary Guard:** Rejects subtracting cradle-to-grave lifecycle factors from operational tailpipe factors without explicit harmonization:
  ```ts
  if (!isBaselineOperational || !isAlternativeOperational) {
    throw new Error("Boundary mismatch: cannot compare operational transit emissions with life-cycle emissions without boundary harmonization.");
  }
  ```
- **Scope & Gas Basis Display:**
  - Transportation: reported in **$\text{kg CO}_2$** (operational tailpipe/grid).
  - Household Electricity: reported in **$\text{kg CO}_2$** (Scope 2 location-based grid).
  - Waste Reduction: reported in **$\text{kg CO}_2\text{e}$** (cradle-to-grave lifecycle).
  - Aggregate Total: reported as theoretical total $\text{kg CO}_2\text{e}$ with explicit methodology notes explaining that electricity and transit represent direct/operational $\text{CO}_2$ ($1\,\text{kg CO}_2 \equiv 1\,\text{kg CO}_2\text{e}$ in GWP) while waste represents cradle-to-grave $\text{CO}_2\text{e}$.

---

## 7. Quality Assurance & Verification Results

All tests, type checking, linting, and production builds were executed and verified:

```
Test Files  30 passed (30)
     Tests  296 passed (296)
  Duration  4.59s

TypeScript Typecheck: 0 errors (tsc --noEmit clean)
ESLint: No warnings or errors (next lint clean)
Next.js Production Build: Compiled successfully, all 11 pages prerendered/dynamic
```

### Breakdown of Test Suites
- `tests/unit/impact-calculator.test.ts` (25 tests): Verified p-km conversions, occupancy scaling, CEA 0.716 kg CO2/kWh, EPA WARM v15 packaging conversions ($0.88\,\text{kg}$ for 20 bottles, $0.15\,\text{kg}$ for 15 bags), total aggregation ($42.33\,\text{kg CO}_2\text{e}$), boundary mismatch rejection, and numerical validation.
- `tests/unit/factor-registry.test.ts` (9 tests): Verified CEA v20.0 and v22.0 provenance, official URLs, Weighted Average classification, transport operational $\text{CO}_2$ harmonization, active mobility lifecycle caveats, and EPA WARM conversions.
- `tests/unit/sustainability-planner.test.ts` (13 tests): Verified OpenAPI schema adherence, anti-hallucination checks rejecting false operating margin claims and false zero-lifecycle claims, and deterministic fallback.
- `tests/unit/sustainable-impact-state.test.ts` (7 tests): Verified client UI state, action toggling, category filtering, search, and dynamic updates.
- `tests/integration/api-sustainable-impact.test.ts` (6 tests): Verified server recalculation from raw inputs, 32 KB payload limit (413), 15 req/min rate limit (429), and no-store headers.
- **25 Other Pre-existing Suites:** All 236 pre-existing tests across Levels 0–4.1.1 passed without any regressions.

---

## 8. Milestone Completion & Strict Stop

Level 5.1 is complete. All emission factors, institutional citations, carbon accounting boundaries, and calculation models are fully harmonized and scientifically defensible.

**Strict Scope Stop:** As instructed, development is halted after Level 5.1. Level 6 is not initiated.
