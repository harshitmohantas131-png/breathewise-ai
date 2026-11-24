# BreatheWiseAI — LEVEL 6.0.1: Community Data Provenance & Comparison Integrity Audit Report

**Project:** BreatheWiseAI  
**Tagline:** Breathe smarter. Live cleaner.  
**Hackathon:** Google Prompt Wars Virtual Hackathon 2026 — Challenge 6  
**Milestone:** LEVEL 6.0.1 — Community Data Provenance & Comparison Integrity Audit  
**Baseline Commit:** `0653402` (amended from `84d3639`)  
**Resulting Git Commit:** `f719a38`  
**Completion Date:** 2026-11-24  

---

## 1. Executive Summary

Level 6.0.1 conducts a comprehensive scientific audit and hardening of the Level 6.0 Community Air Quality Intelligence Foundation. It systematically addresses provider provenance over-assertions, clarifies reference coordinate classification and naming, enforces strict mathematical comparison rules for OpenWeather's ordinal 1–5 AQI, and ensures that methodologically incompatible observations (such as physical ground sensors versus modelled coordinate estimates) suppress misleading numerical comparative deltas while displaying individual observations honestly.

---

## 2. Audit Findings & Implemented Corrections

### 2.1 OpenWeather Provider Provenance Remediation
- **Audit Finding:** Previous registry and schema entries asserted that OpenWeather's Air Pollution API is definitively based on the Copernicus Atmosphere Monitoring Service (CAMS), has a 0.25° spatial grid resolution (~25 km grid cell), and updates via hourly reanalysis. While CAMS reanalysis is a known regional modeling framework, OpenWeather's public API documentation does not formally guarantee or disclose the exact underlying transport model, grid resolution, or reanalysis update frequency for any arbitrary coordinate.
- **Correction Applied:**
  - Removed all assertions of CAMS, 0.25° grid, ~25 km resolution, and hourly reanalysis from provider names, source descriptions, limitations notes, map legends, UI labels, and tests.
  - Represented underlying model sources, spatial grid resolution, and model update schedules as `"Undisclosed by provider"`.
  - Did not replace one unsupported resolution claim with another speculative figure.

### 2.2 Location Classification and Naming
- **Audit Finding:** Curated coordinate points were previously titled with implied neighborhood representation (e.g. "Central Delhi Urban Core", "Anand Vihar Community Point"), which could mislead users into believing the coordinate represents an entire municipal ward or a physical ground monitoring station.
- **Correction Applied:**
  - Renamed all seven NCR entries as application-selected reference points:
    1. `delhi-anand-vihar`: Anand Vihar Reference Point (Modelled Coordinate)
    2. `delhi-central`: Central Delhi Reference Point (Modelled Coordinate)
    3. `delhi-dwarka`: Dwarka Reference Point (Modelled Coordinate)
    4. `delhi-rohini`: Rohini Reference Point (Modelled Coordinate)
    5. `delhi-okhla`: Okhla Reference Point (Modelled Coordinate)
    6. `noida-sec62`: Noida Sector 62 Reference Point (Modelled Coordinate)
    7. `gurugram-cybercity`: Gurugram Cyber City Reference Point (Modelled Coordinate)
  - Explicitly stated in limitations notes: *"Modelled coordinate estimate for an application-selected reference point; does not represent a physical ground monitoring station or the entire neighborhood. Underlying data sources, spatial grid resolution, and model update schedules are undisclosed by the provider."*

### 2.3 OpenWeather AQI Comparison Rules & Ordinal Mathematics
- **Audit Finding:** OpenWeather's AQI is an ordinal 1–5 qualitative index (1=Good, 2=Fair, 3=Moderate, 4=Poor, 5=Very Poor). Calculating percentage differences on an ordinal scale is mathematically invalid. Furthermore, mapping 1–5 values into continuous 0–500 color bands caused Poor (index 4) and Very Poor (index 5) ratings to be falsely rendered in green as `aqi <= 50`.
- **Correction Applied:**
  - **No Percentage Deltas on Ordinal Scales:** `aqiComparison.percentDifference` is strictly set to `null` when comparing OpenWeather observations. The comparison reports integer category step differences (e.g. +1 or +2 steps), with an explicit notice that percentage variances are mathematically invalid on ordinal scales.
  - **Never Treated as 0–500:** Updated map and card color functions (`getAqiColor`) to evaluate `scale === "openweather"` separately, accurately mapping 1 (Good = Green), 2 (Fair = Lime), 3 (Moderate = Yellow), 4 (Poor = Orange), and 5 (Very Poor = Red).
  - **Cross-Scale Delta Suppression:** Comparing incompatible AQI scales (e.g. CPCB NAQI 0–500 vs OpenWeather 1–5) strictly suppresses numerical AQI deltas (`numericalDelta: null`, `status: "incompatible_scales"`).
  - **Independent Pollutant Concentration Comparisons:** When AQI scales diverge, individual criteria pollutant concentrations in µg/m³ (e.g. PM2.5, PM10, NO2) continue to calculate concentration deltas and percentage variances independently, provided units and measurement methodologies are compatible.

### 2.4 Measurement Methodology Compatibility
- **Audit Finding:** When comparing a physical monitoring station (`physical_station`) with a modelled coordinate estimate (`modelled_coordinate`), computing direct numerical deltas suggests equivalence between localized ground-level sensor physics and regional atmospheric model simulations.
- **Correction Applied:**
  - Evaluates `measurementTypeCompatibility`. When methodologies diverge:
    - Individual observations are preserved and displayed in `valuesByLocation`.
    - Numerical comparative deltas are strictly suppressed (`item.difference: null`, `item.percentDifference: null`, `item.isComparable: false`).
    - An explanatory notice is attached: *"Comparative delta suppressed: Direct comparison between physical monitoring stations and provider-reported coordinate model estimates is methodologically incompatible."*
  - Temporal alignment (>120m divergence) and pollutant unit mismatches similarly suppress comparative deltas.

### 2.5 Registry and API Security Verification
- **Registry Association:** All seven curated coordinates are immutably tied to their respective identifiers on the server.
- **No Client Injection:** The API route queries upstream providers server-side using server-configured credentials; client payloads cannot inject arbitrary observations.
- **Bounding Box Guardrail:** `CommunityAirQualityRequestSchema` accepts optional `boundingBox` constraints, which strictly filter only among registered reference coordinates. Bounding box queries cannot trigger arbitrary coordinate requests or cause uncontrolled upstream load.
- **Transparent Partial Failure:** Failed upstream queries return `reading: null` with clear error metadata without failing valid nodes.
- **Timestamp Provenance:** Distinguishes provider measurement epochs (`observedAt`) from server retrieval times (`fetchedAt`).

---

## 3. Regression Testing & Verification

### 3.1 Test Suite Breakdown (351 Passing Tests across 33 Suites)

1. `tests/unit/community-schema.test.ts` (11 tests)
   - Validates all 7 registered community locations against `CommunityLocationSchema`.
   - Strictly verifies that OpenWeather coordinates are classified as `modelled_coordinate` and state that they are reference points.
   - Enforces Level 6.0.1 audit rules: explicitly asserts absence of unsupported CAMS, 0.25° grid, 25km, or hourly reanalysis claims.
   - Verifies that spatial resolution and update frequency are represented as undisclosed.
   - Validates coordinate bounds and bounding-box schema validation.
2. `tests/unit/community-comparison.test.ts` (9 tests)
   - Verifies handling of empty and single observations.
   - Computes accurate pollutant deltas between compatible observations.
   - Detects and flags AQI scale divergence between disparate systems.
   - Verifies that measurement methodology divergence (`physical_station` vs `modelled_coordinate`) suppresses misleading deltas (`difference: null`, `percentDifference: null`).
   - Strictly enforces OpenWeather AQI rules: ordinal index step reporting only, percentage difference strictly null, never treated as continuous 0–500.
   - Suppresses numerical AQI deltas between incompatible scales while allowing independent pollutant concentration comparisons.
   - Verifies temporal divergence suppression (>120m).
   - Tracks missing pollutants without fabricating numbers.
   - Enforces statutory citywide aggregation and neighborhood safety ranking prohibitions.
3. `tests/integration/community-api.test.ts` (8 tests)
   - Confirms GET/POST route handlers, rate limiting (30 req/min), 32KB payload limit, and partial failure resilience.

### 3.2 Quality Gates Summary

| Quality Gate | Command | Result |
| :--- | :--- | :--- |
| **Unit & Integration Tests** | `npm run test` | **351 passed across 33 test suites** (0 failures) |
| **TypeScript Strictness** | `npm run typecheck` | **0 errors** (`tsc --noEmit` exited 0) |
| **Code Quality & Linting** | `npm run lint` | **0 warnings, 0 errors** (`next lint` exited 0) |
| **Production Build** | `npm run build` | **All 12 static & dynamic routes compiled successfully** |

---

## 4. Modified & Created Files

1. `src/types/community.ts`: Updated `MonitoringClassification` docstrings, added `isComparable` and `suppressionReason` to `PollutantComparisonItem`, added `AQIComparisonResult`, updated `CommunityComparisonResult`.
2. `src/lib/community/location-registry.ts`: Audited all 7 entries, removed CAMS/0.25°/hourly claims, renamed as reference coordinates with undisclosed resolution.
3. `src/lib/community/comparison-engine.ts`: Implemented `aqiComparison` with strict ordinal and cross-scale rules; suppressed pollutant deltas on methodology mismatch, unit mismatch, or temporal divergence; updated disclaimers.
4. `src/lib/validation/community-schema.ts`: Added optional `boundingBox` schema with coordinate validation.
5. `src/app/api/community/air-quality/route.ts`: Removed CAMS/0.25° references from disclaimers and data quality notes; added reference point notices.
6. `src/components/community/community-map.tsx`: Fixed `getAqiColor` to handle OpenWeather 1–5 ordinal categories; updated marker labels, popup text, and map legend.
7. `src/components/community/community-insights-shell.tsx`: Updated active node card, observation badges, table view, and comparison table to render AQI row, ordinal step changes, and delta suppression reasons.
8. `tests/unit/community-schema.test.ts`: Added regression tests for provenance over-assertion absence.
9. `tests/unit/community-comparison.test.ts`: Added regression tests for OpenWeather ordinal AQI semantics, delta suppression, and independent pollutant comparisons.
10. `tests/integration/community-api.test.ts`: Cleaned up mock provider strings.
11. `README.md` & `docs/ARCHITECTURE.md`: Documented Level 6.0.1 audit corrections and updated test baselines.
12. `docs/LEVEL_6_0_IMPLEMENTATION_REPORT.md`: Updated to align with Level 6.0.1 provenance rules.
13. `docs/LEVEL_6_0_1_AUDIT_REPORT.md`: Created comprehensive audit report.

---

## 5. Strict Scope Stop Confirmation

Level 6.0.1 is strictly an audit and hardening milestone addressing community data provenance and comparison semantics. No features beyond Level 6.0.1 (e.g. Level 6.1 or social features) have been introduced.
