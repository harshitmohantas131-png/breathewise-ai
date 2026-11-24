# BreatheWiseAI — LEVEL 6.0: Community Air Quality Intelligence Foundation Report

**Project:** BreatheWiseAI  
**Tagline:** Breathe smarter. Live cleaner.  
**Hackathon:** Google Prompt Wars Virtual Hackathon 2026 — Challenge 6  
**Milestone:** LEVEL 6.0 — Community Air Quality Intelligence Foundation  
**Approved Baseline Commit:** `c97bde7`  
**Resulting Git Commit:** `84d3639`  
**Completion Date:** 2026-11-24  

---

## 1. Executive Summary

Level 6.0 introduces the **Community Air Quality Intelligence Foundation** for BreatheWiseAI. It establishes a scientifically sound, community-oriented air quality observation and comparison architecture that allows users to explore neighborhood-level monitoring locations, compare observed pollutant conditions, inspect data freshness, and understand data coverage—all backed by strict scientific guardrails.

This milestone lays the domain contracts, calculation engines, secure API endpoints, and geospatial UI without exceeding the foundation milestone scope.

---

## 2. Baseline Audit & Verification

- **Approved Baseline Commit:** `c97bde7` (`fix(level-5.5.1): enforce packaging material factor integrity`).
- **Pre-existing Quality Baseline:** 323 passing unit and integration tests across 30 test suites.
- **Scope Discipline:** Incremental development strictly within the existing Next.js 14 App Router project. All Levels 0 through 5.5.1 features, types, calculation engines, AI planners, and security layers are fully preserved.

---

## 3. Core Architecture & Implemented Components

### 3.1 Monitoring Classification & Scientific Integrity
Air quality measurement systems exhibit fundamentally distinct physics, operational envelopes, and error profiles. The domain explicitly formalizes:
```typescript
export type MonitoringClassification =
  | "physical_station"    // Reference monitor (e.g. CPCB CAAQMS, US EPA FRM/FEM)
  | "low_cost_sensor"     // Indicative optical particle counter (e.g. PurpleAir)
  | "modelled_coordinate"; // Provider-reported coordinate model estimate
```

> [!IMPORTANT]
> **OpenWeather Provenance Rule (Audited in Level 6.0.1):** Standard coordinate queries to the OpenWeather Air Pollution API evaluate numerical model estimates. Specific assertions regarding underlying model sources (e.g. CAMS), spatial grid resolutions (e.g. 0.25° or ~25 km), and update frequencies are undisclosed by the provider and represented as "Undisclosed by provider". Curated coordinates are application-selected reference points and do not represent verified ground stations or whole neighborhoods.

### 3.2 Data Freshness Engine (`evaluateDataFreshness`)
Telemetry timestamps are categorized using deterministic thresholds:
- `fresh`: Timestamp is within the past 60 minutes.
- `stale`: Timestamp is between 60 and 180 minutes old.
- `outdated`: Timestamp is older than 180 minutes.
- `unknown`: Timestamp is missing or invalid.

### 3.3 Curated NCR Location Registry (`src/lib/community/location-registry.ts`)
Establishes 7 representative community monitoring nodes across the National Capital Region:
1. `delhi-anand-vihar`: Anand Vihar Community Point (East Delhi transport hub corridor)
2. `delhi-central`: Central Delhi Urban Core (Connaught Place commercial center)
3. `delhi-dwarka`: Dwarka Sub-City Residential (South-West Delhi near IGI corridor)
4. `delhi-rohini`: Rohini Residential Belt (North-West Delhi high-density zone)
5. `delhi-okhla`: Okhla Industrial Corridor (South-East Delhi mixed industrial zone)
6. `noida-sec62`: Noida Sector 62 Institutional Hub (Uttar Pradesh technology corridor)
7. `gurugram-cybercity`: Gurugram Cyber City Commercial (Haryana corporate expressway corridor)

Each entry contains explicit spatial resolution (`0.25° (~25 km grid cell)`), update frequency (`Hourly reanalysis`), and limitations notes disclosing gridded smoothing and micro-scale terrain exclusion.

### 3.4 Neighborhood Comparison Engine (`src/lib/community/comparison-engine.ts`)
The comparison engine deterministically computes differences across two or more locations:
- **Pollutant Deltas:** Absolute concentration differences and percentage variances.
- **AQI Scale Compatibility:** Verifies whether compared locations report on compatible AQI scales (CPCB vs US EPA vs OpenWeather).
- **Measurement Methodology Consistency:** Validates whether compared nodes share identical measurement physics (flagging comparisons between physical stations and modelled coordinates).
- **Temporal Alignment Validation:** Detects whether observation timestamps differ by more than 60 minutes.
- **Coverage Transparency:** Explicitly identifies unmonitored or missing pollutants per node.

### 3.5 Scientific & Public Health Guardrails
1. **Citywide Aggregation Prohibition:**
   > *"Neighborhood-level community observations and gridded coordinate models represent local micro-environments or regional grid points. They cannot be arithmetically averaged to compute an official citywide or regional Air Quality Index. Official statutory AQI values are calculated exclusively by designated environmental protection authorities using standardized 24-hour reference monitoring methods."*
2. **Neighborhood Safety Ranking Prohibition:**
   > *"Neighborhood pollution levels fluctuate continuously due to diurnal boundary-layer shifts, local wind vectors, traffic peaks, and seasonal meteorology. BreatheWiseAI does not rank neighborhoods as 'safer' or 'cleaner', as static rankings produce false safety assumptions and fail to reflect dynamic exposure realities."*

### 3.6 Secure Community API Route (`/api/community/air-quality`)
- **Methods:** `GET` (query-param filtered or full list) and `POST` (JSON body requesting specific `locationIds` or bounding box).
- **Rate Limiting:** Dedicated `communityRateLimiter` configured for 30 requests/minute per client IP (returns 429 `RATE_LIMITED` with `Retry-After`).
- **Payload Size Security:** Enforces 32 KB maximum payload limit on POST bodies (returns 413 `PAYLOAD_TOO_LARGE`).
- **Partial Failure Resilience:** If an upstream query fails for one location, the API does not abort the entire request. Successfully queried locations return valid telemetry while failed nodes report `reading: null` with an explanatory error notice.
- **Cache Headers:** `Cache-Control: no-store, no-cache, must-revalidate` ensures users always receive latest real-time evaluations.

### 3.7 Geospatial & Comparative UI (`/community-insights`)
- **Route:** `src/app/community-insights/page.tsx` with dedicated navigation link in sidebar and site config.
- **View Switcher:** Split View (Map + Comparative Cards), Map Only, Table Only.
- **Interactive Leaflet Map (`src/components/community/community-map.tsx`):**
  - Next.js dynamic client import with SSR disabled to prevent `window` reference errors.
  - Distinct SVG DivIcons: circular markers for `modelled_coordinate`, square/diamond markers for `physical_station`.
  - Color-coded AQI badges with interactive popups displaying localized multi-pollutant concentrations.
  - **No False Continuous Heatmaps:** Avoids deceptive continuous interpolation meshes that suggest micro-scale station coverage where only regional gridded estimates exist.
- **Comparative Analysis Table:** Side-by-side pollutant grid highlighting differences, percentage variances, and coverage gaps.
- **Prominent Guardrail Disclaimers:** Visible callouts enforcing no-citywide-aggregation and no-safety-ranking rules.

---

## 4. Test Suite & Verification Results

### 4.1 Test Suites Added
1. `tests/unit/community-schema.test.ts` (10 tests)
   - Validates all 7 registered community locations against `CommunityLocationSchema`.
   - Strictly verifies that OpenWeather coordinates are classified as `modelled_coordinate` and state the 0.25° grid limitation.
   - Rejects invalid coordinates, invalid classifications, and missing required provenance.
   - Validates `CommunityAirQualityRequestSchema` (ID arrays, bounding boxes, size constraints).
   - Validates `evaluateDataFreshness` (<60m fresh, 60-180m stale, >180m outdated).
2. `tests/unit/community-comparison.test.ts` (7 tests)
   - Computes deterministic pollutant deltas and percentage variances.
   - Detects scale incompatibilities (CPCB vs EPA vs OpenWeather).
   - Flags measurement type mismatches (`physical_station` vs `modelled_coordinate`).
   - Flags temporal misalignment (>60 minutes difference).
   - Tracks missing pollutants across locations.
   - Verifies inclusion of mandatory citywide aggregation and safety ranking guardrails.
3. `tests/integration/community-api.test.ts` (8 tests)
   - `GET /api/community/air-quality` returns all 7 locations with 200 OK and no-store headers.
   - Filters by comma-separated `locations` query parameter.
   - Rejects invalid location IDs with 400 Bad Request.
   - Tolerates partial provider failures without failing the request (returns `reading: null`).
   - Enforces 30 requests/minute rate limit (returns 429 `RATE_LIMITED`).
   - `POST /api/community/air-quality` handles valid JSON payloads.
   - Enforces 32 KB payload size limit (returns 413 `PAYLOAD_TOO_LARGE`).
   - Handles malformed JSON gracefully with 400 Bad Request.

### 4.2 Quality Gate Summary

| Quality Gate | Command | Result | Details |
| :--- | :--- | :--- | :--- |
| **Unit & Integration Tests** | `npm run test` | **PASSED** | 348 passed across 33 test suites (0 failures) |
| **TypeScript Strictness** | `npm run typecheck` | **PASSED** | `tsc --noEmit` exited 0 (0 errors) |
| **Code Quality & Linting** | `npm run lint` | **PASSED** | `next lint` exited 0 (0 errors, 0 warnings) |
| **Production Build** | `npm run build` | **PASSED** | Optimized production build, all 12 routes generated |

---

## 5. Route Inventory After Level 6.0

```
Route (app)                              Size     First Load JS
┌ ○ /                                    175 B          94.6 kB
├ ○ /_not-found                          873 B          88.5 kB
├ ƒ /api/air-quality/current             0 B                0 B
├ ƒ /api/air-quality/forecast            0 B                0 B
├ ƒ /api/assistant/chat                  0 B                0 B
├ ƒ /api/community/air-quality           0 B                0 B  <-- New Level 6.0 API
├ ƒ /api/daily-routine                   0 B                0 B
├ ○ /api/health                          0 B                0 B
├ ƒ /api/indoor-air                      0 B                0 B
├ ƒ /api/sustainable-impact              0 B                0 B
├ ○ /assistant                           10.6 kB         113 kB
├ ○ /community-insights                  13.9 kB         117 kB  <-- New Level 6.0 Page
├ ○ /daily-routine                       10.1 kB         113 kB
├ ○ /dashboard                           9.13 kB         112 kB
├ ○ /indoor-air                          18.8 kB         122 kB
├ ○ /settings                            1.53 kB         104 kB
└ ○ /sustainable-impact                  30 kB           133 kB
```

---

## 6. Strict Scope Stop Confirmation

Level 6.0 establishes the foundation for community air quality intelligence. As specified in the instructions:
- **No features beyond Level 6.0** (e.g. social features, crowd-sourced sensors, community actions, or Level 6.1) have been introduced.
- Application state and all prior levels (Levels 0–5.5.1) remain completely intact and passing.
