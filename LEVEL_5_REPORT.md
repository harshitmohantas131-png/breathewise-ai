# BreatheWiseAI — Level 5 Implementation Report: Sustainable Impact Analyzer

**Project:** BreatheWiseAI  
**Tagline:** Breathe smarter. Live cleaner.  
**Hackathon:** Google Prompt Wars Virtual Hackathon 2026 — Challenge 6  
**Milestone:** LEVEL 5 — Sustainable Impact Analyzer  
**Approved Baseline Commit:** `675863d`  
**Level 5 Commit Hash:** `2cefaf7`  
**Date:** November 23, 2026  

---

## 1. Executive Summary

Level 5 introduces the **Sustainable Impact Analyzer**, a comprehensive, empirical greenhouse gas accounting engine and GenAI-powered personalized sustainability planner. It enables urban individuals and families to quantify avoided carbon emissions ($\text{CO}_2$ and $\text{CO}_2\text{e}$) across Transportation, Household Electricity, Waste Reduction, and Daily Lifestyle.

The module pairs deterministic mathematical models grounded in authentic Indian institutional datasets (Central Electricity Authority, Automotive Research Association of India, Bureau of Energy Efficiency, The Energy and Resources Institute) and internationally recognized life-cycle assessment models (US EPA WARM, UNEP) with Google Gemini (`gemini-3.8-flash`) to generate structured, accessible, tailored lifestyle action plans.

Rigorous scientific safeguards prevent common greenwashing and pseudo-scientific claims:
- **Zero AQI Overclaiming:** Strictly prohibits claiming that individual carbon reductions directly lower citywide ambient $\text{PM}_{2.5}$ or immediate $\text{AQI}$.
- **Transparent Formula Provenance:** Every calculation displays its underlying arithmetic, baseline factors, alternative factors, and institutional source citations.
- **Zero Fabricated Numbers:** Activities lacking robust life-cycle factors (such as residential organic composting) are explicitly handled as qualitative-only practices with zero fabricated metrics.
- **Server-Side Recomputation:** Client-submitted carbon values are rejected; all calculations are independently evaluated server-side.

---

## 2. Files Created and Modified

### Created Files
| File Path | Description |
| :--- | :--- |
| `src/lib/impact/factor-registry.ts` | Verified institutional emission factor registry and source provenance metadata (CEA, ARAI, DMRC, DTC, BEE, US EPA). |
| `src/lib/impact/impact-calculator.ts` | Unified deterministic calculation engine for transportation, electricity, waste, and aggregate action impact. |
| `src/lib/impact/action-library.ts` | Structured action library with 15 practical eco-actions across 4 categories with effort levels and citations. |
| `src/lib/validation/impact-schema.ts` | Strict Zod request/response validation schemas and anti-unsupported claim validators. |
| `src/lib/ai/sustainability-planner.ts` | Server-only Gemini service using `gemini-3.8-flash` with OpenAPI schema typing and deterministic fallback. |
| `src/app/api/sustainable-impact/route.ts` | Server-side `POST` endpoint with 32 KB limit, 15 req/min rate limiter, server recomputation, and `no-store` headers. |
| `src/hooks/use-sustainable-impact.ts` | Client state management hook handling selections, local ledger persistence, inputs, and server synchronization. |
| `src/components/impact/sustainable-impact-shell.tsx` | Full interactive UI with Overview, Action Explorer, Comparison Calculator, Personalized Plan, and Progress Tracking. |
| `tests/unit/factor-registry.test.ts` | Unit tests for emission factors, institutional URLs, and non-negative constraints (5 tests). |
| `tests/unit/action-library.test.ts` | Unit tests for action metadata, unique IDs, category coverage, and institutional source links (4 tests). |
| `tests/unit/sustainability-planner.test.ts` | Unit tests for Gemini prompt isolation, anti-hallucination rejection, and offline deterministic fallback (11 tests). |
| `tests/unit/sustainable-impact-state.test.ts` | Unit tests for client UI state, toggles, filters, progress bar, and empty state logic (7 tests). |
| `tests/integration/api-sustainable-impact.test.ts` | Integration tests for `POST /api/sustainable-impact` (200, 413, 429, 400, server-side recomputation) (6 tests). |

### Modified Files
| File Path | Description of Changes |
| :--- | :--- |
| `src/types/sustainable-impact.ts` | Extended domain types for actions, categories, emission factors, calculations, and personalized plans while preserving legacy Level 0 types. |
| `src/lib/calculations/impact-calculator.ts` | Re-exported from unified `src/lib/impact/impact-calculator.ts` to eliminate duplicate logic and maintain 100% backward compatibility. |
| `src/lib/security/rate-limiter.ts` | Added dedicated `impactRateLimiter` singleton instance (15 req/60s per client IP). |
| `src/lib/ai/system-prompts.ts` | Added `BREATHEWISE_SUSTAINABILITY_PLANNER_SYSTEM_PROMPT` with strict scientific and prompt-injection safeguards. |
| `src/components/sustainable-impact/impact-shell.tsx` | Re-exported `SustainableImpactShell` as `ImpactShell` for backward compatibility. |
| `src/app/sustainable-impact/page.tsx` | Updated page header and layout to render `SustainableImpactShell`. |
| `src/components/dashboard/dashboard-shell.tsx` | Integrated Sustainable Impact card displaying active tracked actions and direct link to `/sustainable-impact` without fabricated dummy metrics. |
| `tests/unit/impact-calculator.test.ts` | Expanded unit tests covering all deterministic models, numerical validation, and conversions while preserving legacy tests (24 tests). |
| `README.md` | Documented Level 5 architecture, calculation methodology, factor provenance, API specifications, and test metrics. |
| `docs/ARCHITECTURE.md` | Updated system architecture specification with Level 5 technical design, formulas, and security controls. |

---

## 3. Calculation Methodologies & Emission Factor Provenance

### 3.1 Mathematical Formulations
1. **General Avoided Emissions Principle:**
   $$\text{Avoided Emissions} = \text{Baseline Emissions} - \text{Alternative Emissions}$$
2. **Transportation Model:**
   $$\text{Avoided Emissions} = \text{Distance (km)} \times \text{Trips/Week} \times \text{Weeks} \times (\text{EF}_{\text{baseline}} - \text{EF}_{\text{alternative}})$$
   - Solo Petrol Car Baseline: $0.142\,\text{kg CO}_2/\text{km}$ (1.2L BS-VI compact petrol passenger car at ~16.2 km/L).
   - Solo Diesel Car Baseline: $0.138\,\text{kg CO}_2/\text{km}$ (1.5L BS-VI compact diesel car at ~19.4 km/L).
   - Electric Metro Transit (DMRC): $0.019\,\text{kg CO}_2\text{e/passenger-km}$ (electrified rapid transit at urban load factor).
   - City Bus (DTC/TERI): $0.045\,\text{kg CO}_2\text{e/passenger-km}$ (CNG and electric transit fleet average).
   - Electric Two-Wheeler: $0.025\,\text{kg CO}_2\text{e/km}$ (0.035 kWh/km grid consumption $\times$ 0.716 kg/kWh).
   - Carpooling (2 Occupants): $0.071\,\text{kg CO}_2/\text{km}$ (50% passenger vehicle allocation).
   - Active Mobility (Walking/Cycling) & Remote Work: $0.000\,\text{kg CO}_2/\text{km}$ direct tailpipe emissions.
3. **Household Electricity Model:**
   $$\text{Avoided Emissions (kg CO}_2\text{e)} = \text{Electricity Saved (kWh)} \times \text{Grid Emission Factor (kg CO}_2\text{e/kWh)}$$
   - Grid Factor: $0.716\,\text{kg CO}_2/\text{kWh}$ (Central Electricity Authority Baseline Database v20.0, December 2024).
   - BEE AC Rule: Raising setpoint from 20°C to 24°C saves ~24% compressor power (~1.5 kWh/day or ~45 kWh/month).
   - BEE LED Retrofit: Replacing five 60W incandescent lamps with 9W LEDs saves 51W per fixture (0.255 kWh/day or ~20 kWh/month).
4. **Waste & Packaging Model:**
   - Single-Use 500ml PET Bottle Avoided: $0.0828\,\text{kg CO}_2\text{e/bottle}$ (US EPA WARM v15 cradle-to-grave LCA).
   - Single-Use HDPE Plastic Carry Bag Avoided: $0.0158\,\text{kg CO}_2\text{e/bag}$ (UNEP Single-Use Plastics LCA meta-analysis).
   - Qualitative Diversion (Composting): Marked `isQualitativeOnly: true` with zero numerical carbon claims.

### 3.2 Sourced Registry Provenance
All sources feature active documentation links and institutional ownership:
- **CEA (2024):** Central Electricity Authority, Ministry of Power, Government of India (`https://cea.nic.in/cdm-co2-baseline-database/`)
- **ARAI & TERI (2022):** Automotive Research Association of India (`https://www.araiindia.com`)
- **DMRC & TERI (2023):** Delhi Metro Rail Corporation (`https://www.delhimetrorail.com`)
- **DTC & TERI (2022):** The Energy and Resources Institute (`https://www.teriin.org`)
- **BEE (2023):** Bureau of Energy Efficiency, Ministry of Power (`https://beeindia.gov.in`)
- **US EPA (2023):** Waste Reduction Model (WARM) Version 15 (`https://www.epa.gov/warm`)
- **UNEP (2022):** United Nations Environment Programme Life Cycle Initiative (`https://www.unep.org`)

---

## 4. Gemini Architecture & Anti-Hallucination Safeguards

1. **Model Configuration:** Configured to use `process.env.GEMINI_MODEL || "gemini-3.8-flash"` through the official `@google/genai` SDK (`^3.6.1`).
2. **Server-Only Isolation:** `src/lib/ai/sustainability-planner.ts` enforces `import "server-only"`; `GEMINI_API_KEY` is never bundled to the browser.
3. **Structured OpenAPI Output:** Enforced using `responseMimeType: "application/json"` and `@google/genai` OpenAPI Type schema with fields: `summary`, `recommendations`, `quickWins`, `longTermHabits`, `distinctionNote`, `limitations`, and `generatedAt`.
4. **Anti-Hallucination Guard (`validateNoUnsupportedEcoClaims`):**
   - Automatically rejects plans asserting that individual eco-actions will directly reduce citywide ambient AQI or PM2.5 concentrations.
   - Prohibits promises of 100% clean air or total pollution eradication.
   - Verifies the mandatory inclusion of the atmospheric distinction explaining that carbon mitigation affects cumulative greenhouse footprint over time, but does not alter immediate local particulate concentrations.
5. **Deterministic Offline Fallback:** If Gemini is unconfigured, times out (>15s), or produces invalid output, `generateDeterministicFallbackPlan` provides a complete, high-quality, scientifically sound plan based on verified calculations.

---

## 5. API Security Controls

- **Endpoint:** `POST /api/sustainable-impact`
- **Request Size Enforcement:** Strict 32 KB limit checked via `Content-Length` header and buffer stream byte length; returns 413 `PAYLOAD_TOO_LARGE`.
- **Per-Client Rate Limiting:** Dedicated `impactRateLimiter` allowing 15 requests per 60 seconds per validated client IP; returns 429 `RATE_LIMITED` with `Retry-After`.
- **Server-Side Recomputation:** Client calculations are rejected; all metrics are recomputed server-side from raw inputs.
- **Cache Directives:** Responds with `Cache-Control: no-store, no-cache, must-revalidate` and `Pragma: no-cache`.

---

## 6. User Interface & Dashboard Integration

- **Route:** `/sustainable-impact`
- **Impact Overview:** Metrics cards for Total Avoided Emissions (kg CO2e), Transportation, Household Energy, and Waste, with an honest empty state when 0 actions are tracked, and a methodology disclosure card.
- **Action Explorer:** Filterable by category and keyword search; action cards with category badges, effort levels (low, medium, high), environmental rationale, expandable implementation steps, and source hyperlinks.
- **Comparison Calculator:** Interactive scenario tester for Commute Transit, Household Energy, and Waste Packaging displaying live arithmetic steps (`Baseline - Alternative = Avoided`) and source citations.
- **Personalized Plan:** Gemini recommendations with badges distinguishing calculated vs. qualitative guidance, quick wins, long-term habits, and atmospheric distinction disclosures.
- **Progress Tracking:** Personal self-tracking habit checklist with accessible progress bar and explicit non-certified ledger disclaimer.
- **Dashboard Integration:** Summary card on the main dashboard (`/dashboard`) showing active tracked actions and a direct link to `/sustainable-impact` without fabricating dummy carbon numbers.

---

## 7. Verification Results

### 7.1 Automated Test Suite (Vitest)
```
 Test Files  30 passed (30)
      Tests  289 passed (289)
   Start at  14:52:14
   Duration  7.39s
```
- **Tests from Levels 0–4.1.1 (238 tests):** All passing without regressions.
- **New Level 5 Tests (51 tests):**
  - `tests/unit/impact-calculator.test.ts` (24 tests): Numerical validation, transportation, electricity, waste, formatting, backward compatibility.
  - `tests/unit/factor-registry.test.ts` (5 tests): Institutional provenance, factor ranges, CEA baseline validation.
  - `tests/unit/action-library.test.ts` (4 tests): Action schema, category coverage, working source URLs.
  - `tests/unit/sustainability-planner.test.ts` (11 tests): Schema validation, anti-unsupported claim rejection, Gemini mocking, fallback.
  - `tests/unit/sustainable-impact-state.test.ts` (7 tests): UI state management, action toggles, filters, progress bar.
  - `tests/integration/api-sustainable-impact.test.ts` (6 tests): Route contracts, 32 KB limit, rate limit, server-side recalculation.

### 7.2 TypeScript Strict Typecheck
```
> breathewise-ai@0.1.0 typecheck
> tsc --noEmit
(0 errors, clean output)
```

### 7.3 ESLint
```
> breathewise-ai@0.1.0 lint
> next lint
✔ No ESLint warnings or errors
```

### 7.4 Next.js Production Build
```
> breathewise-ai@0.1.0 build
> node -r ./scripts/patch-fs.js ./node_modules/next/dist/bin/next build

  ▲ Next.js 14.2.24
   Creating an optimized production build ...
 ✓ Compiled successfully
   Linting and checking validity of types ...
   Collecting page data ...
 ✓ Generating static pages (11/11)
   Finalizing page optimization ...
   Collecting build traces ...

Route (app)                              Size     First Load JS
┌ ○ /                                    175 B          94.1 kB
├ ○ /_not-found                          873 B            88 kB
├ ƒ /api/air-quality/current             0 B                0 B
├ ƒ /api/air-quality/forecast            0 B                0 B
├ ƒ /api/assistant/chat                  0 B                0 B
├ ƒ /api/daily-routine                   0 B                0 B
├ ○ /api/health                          0 B                0 B
├ ƒ /api/indoor-air                      0 B                0 B
├ ƒ /api/sustainable-impact              0 B                0 B
├ ○ /assistant                           10.5 kB         113 kB
├ ○ /daily-routine                       9.99 kB         112 kB
├ ○ /dashboard                           9.06 kB         111 kB
├ ○ /indoor-air                          18.7 kB         121 kB
├ ○ /settings                            1.45 kB         104 kB
└ ○ /sustainable-impact                  22.8 kB         125 kB
```

---

## 8. Known Limitations

1. **In-Memory Rate Limiting Scope:** Like previous milestones, `impactRateLimiter` is in-memory per Node.js process. In distributed multi-region serverless deployments, a distributed store (e.g. Redis / Upstash) should be used.
2. **Local Self-Tracking:** Action completions stored in browser `localStorage` reflect personal tracking habits and are explicitly disclosed as not constituting certified regulatory carbon credits or independently monitored atmospheric outcomes.
3. **Decentralized Waste Factor Constraints:** Methane emissions from decentralized composting vary based on aeration, pile moisture, and ambient temperature; in the absence of on-site telemetry, composting is treated as an ecological best practice rather than an empirical carbon offset.

---

## 9. Conclusion & Strict Stop Condition

Level 5 (Sustainable Impact Analyzer) has been fully implemented, rigorously tested, and verified across all technical, scientific, and security specifications. All 289 automated tests pass cleanly, typechecking and linting succeed with zero errors, and the Next.js production build succeeds.

**STRICT SCOPE BOUNDARY:** Development is halted. Level 6 will NOT be started. Awaiting user review and milestone sign-off.
