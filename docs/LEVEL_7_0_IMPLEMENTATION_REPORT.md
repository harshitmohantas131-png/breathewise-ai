# BreatheWiseAI — Level 7.0 Implementation Report: Community Action & Pollution Response Intelligence

**Project:** BreatheWiseAI (*Breathe smarter. Live cleaner.*)  
**Hackathon:** Google Prompt Wars Virtual Hackathon 2026 — Challenge 6  
**Milestone:** LEVEL 7.0 — Community Action & Pollution Response Intelligence  
**Approved Baseline Commit:** `eced4ea` (`fix(level-6.0.1): finalize temporal comparison integrity`)  
**Date:** November 25, 2026  
**Status:** COMPLETE & FULLY VERIFIED

---

## 1. Executive Summary

Level 7.0 elevates **BreatheWiseAI** from an air-quality observation and comparison platform into an actionable, context-aware community pollution-response assistant. The milestone enables individuals, Resident Welfare Associations (RWAs), educational institutions, workplaces, and local communities to:
1. Access an evidence-based library of 16 community actions spanning transportation, household energy, waste management, and indoor air protection.
2. Receive deterministic, tier-based pollution response classifications that bridge live telemetry with operational readiness levels (baseline, advisory, alert, emergency response).
3. Generate personalized, grounded community action plans using Google Gemini (`gemini-3.8-flash`) hardened with strict anti-prompt-injection and anti-hallucination guardrails, backed by guaranteed deterministic offline fallbacks.
4. Plan, launch, and track collective community campaigns with deterministic, deduplicated Scope 1/2 vs Scope 3 carbon impact estimation and explicit non-verification disclosures.
5. Interact through an accessible, responsive dashboard (`/community-actions`) featuring catalog exploration, live advisor synthesis, and campaign planning.

---

## 2. Architecture & Modules Delivered

### 2.1 Domain Models & Runtime Validation
- **`src/types/community-action.ts`**: Comprehensive TypeScript domain models including:
  - `ActionCategory` (`transportation`, `household_energy`, `waste_management`, `indoor_air`)
  - `IntendedParticipantGroup` (`individual`, `household`, `rwa`, `educational_institution`, `workplace`, `local_business`)
  - `ActionDifficulty` (`easy`, `moderate`, `advanced`)
  - `ResponseTier` (`baseline`, `advisory`, `alert`, `emergency_response`)
  - `PollutionResponseClassification` with confidence scoring, statutory disclaimers, and data quality notes
  - `CommunityAction` with implementation steps, prerequisites, impact models, and institutional citations
  - `CommunityActionPlan` with executive summaries, prioritized actions, and role-specific directives
  - `CommunityCampaign` and `CampaignImpactEstimate` with status workflows and boundary separation
- **`src/lib/validation/community-action-schema.ts`**: Strict Zod runtime validation covering all requests, payloads, status transitions, and participant bounds (1 to 100,000).

### 2.2 Curated Action Library & Deterministic Planner
- **`src/lib/community/action-library.ts`**: 16 evidence-based actions across 4 categories:
  - *Transportation (4):* Public Transit Modal Shift, School/Office Carpool, Anti-Idling Drop-Off, EV Fleet Transition.
  - *Household Energy (4):* Solar Rooftop Micro-Generation, Community Energy Audit, Smart Thermal Zoning, Responsible Diesel Generator Protocol.
  - *Waste Management (4):* Decentralized Composting, Anti-Open-Burning Monitoring, Single-Use Packaging Reduction, E-Waste Collection Drive.
  - *Indoor Air Protection (4):* School/Office Air Filtration, Clean Air Community Sanctuary, Scheduled Ventilation Protocol, Low-VOC & Aerosol Source Control.
  - *Provenance:* Verifiable institutional benchmarks from CEA Version 22.0, ARAI, BEE India, DMRC, MoEFCC, and WHO.
- **`src/lib/community/action-planner.ts`**: Deterministic ranking algorithm matching current response tier, target group, difficulty, and pollutant severity. Guarantees 100% offline availability.

### 2.3 Multi-Standard Pollution Response Classification
- **`src/lib/community/pollution-response.ts`**: Deterministic mapping of ambient observations into operational tiers:
  - *CPCB NAQI (0–500):* Good/Satisfactory → `baseline`, Moderate → `advisory`, Poor → `alert`, Very Poor/Severe → `emergency_response`.
  - *US EPA AQI (0–500):* Good/Moderate → `baseline`, USG → `advisory`, Unhealthy → `alert`, Very Unhealthy/Hazardous → `emergency_response`.
  - *OpenWeather (1–5 ordinal):* 1–2 → `baseline`, 3 → `advisory`, 4 → `alert`, 5 → `emergency_response`.
  - *Data Quality Handling:* Penalizes telemetry stale >60 min; flags unverified modelled coordinates; degrades safely to conservative precautionary tiers on missing telemetry.
  - *Statutory Precedence:* Explicitly notes that advisory guidance does not supersede statutory emergency orders (e.g., GRAP in Delhi-NCR).

### 2.4 Server-Side Gemini Community Advisor
- **`src/lib/ai/system-prompts.ts`**: `BREATHEWISE_COMMUNITY_ADVISOR_SYSTEM_PROMPT` enforcing role-specific directives, local exposure mitigation framing, and anti-hallucination rules.
- **`src/lib/ai/community-advisor.ts`**:
  - Model: `gemini-3.8-flash` via `@google/genai` with OpenAPI schema validation.
  - Server-only execution boundary (`import "server-only"`).
  - Anti-prompt-injection defense detecting token override attacks.
  - Anti-hallucination regex guard rejecting claims that local action alters regional ambient AQI or guarantees pollution eradication.
  - Deterministic fallback: provides identical contract structure even when API keys are absent or requests fail.

### 2.5 Community Campaign Impact Engine & Store
- **`src/lib/community/campaign-manager.ts`**:
  - In-memory campaign store with full lifecycle management (`planning` → `active` → `completed` / `paused`).
  - Action deduplication: prevents counting duplicate action IDs in impact calculations.
  - Carbon boundary separation:
    - Operational Scope 1/2 $\text{CO}_2$ (transit, electricity) reported separately in `potentialMonthlyOperationalCO2Kg`.
    - Avoided lifecycle Scope 3 $\text{CO}_2\text{e}$ (packaging waste) reported separately in `potentialMonthlyLifecycleCO2eKg`.
  - Honest disclosure: flags `isIndependentlyVerified: false` on all impact estimates.

### 2.6 Server API Routes & Security
- **`src/app/api/community/action-plan/route.ts`**:
  - POST handler accepting location IDs or coordinates and target participant groups.
  - Enforces 32 KB payload limit (returns 413 `PAYLOAD_TOO_LARGE`).
  - Rate limited at 20 requests/minute per client IP (`communityActionRateLimiter`).
  - Resolves location, queries telemetry, classifies pollution response, and synthesizes action plan.
- **`src/app/api/community/campaigns/route.ts`**:
  - GET, POST, PATCH handlers for campaign retrieval, creation, and status updates.
  - Enforces 32 KB payload limit and 30 requests/minute rate limit (`campaignRateLimiter`).
  - Server-side impact recalculation from validated action library.

### 2.7 Interactive Dashboard & Navigation
- **`src/components/community/community-action-shell.tsx` & `src/app/community-actions/page.tsx`**:
  - Three distinct tabs: Action Catalog, AI Advisor, and Campaign Planner.
  - Dynamic category filters, participant group selectors, difficulty tags, and drawer details.
  - Live response tier banner, telemetry badge, and role-specific action guidance.
  - Interactive campaign creator with real-time recalculation of collective impact potential.
- **Navigation:** Added "Community Actions" (`/community-actions`) with Lucide `Megaphone` icon to sidebar and site configuration.

---

## 3. Scientific & Carbon Accounting Integrity

| Principle | Implementation in Level 7.0 |
| :--- | :--- |
| **Ordinal AQI Integrity** | OpenWeather qualitative 1–5 index is classified directly into response tiers without conversion into a continuous 0–500 scale. |
| **Boundary Separation** | Operational Scope 1/2 $\text{CO}_2$ (fuel combustion, grid electricity) is never conflated with Scope 3 lifecycle packaging $\text{CO}_2\text{e}$. |
| **Grid Electricity Factor** | CEA Version 22.0 generation-weighted factor of $0.675\text{ kg CO}_2\text{/kWh}$ applied with explicit net-generation at busbar classification. |
| **Non-Verification Notice** | All community campaign calculations explicitly flag `isIndependentlyVerified: false` to avoid deceptive carbon credit implications. |
| **Macro-Meteorological Guardrails** | AI and UI explicitly state that community actions reduce personal and local exposure, but cannot alter regional atmospheric temperature inversions or citywide ambient AQI. |
| **Zero Fabricated Metrics** | Actions without peer-reviewed empirical formulas (e.g. anti-open-burning vigilance, indoor ventilation) are reported with qualitative indicators only. |

---

## 4. Quality Gate Verification

All four quality gates passed cleanly with zero errors or warnings:

```bash
# 1. TypeScript Strict Typecheck
npm run typecheck
> tsc --noEmit
# Exit code: 0 (0 errors)

# 2. ESLint Core Web Vitals
npm run lint
> next lint
# Exit code: 0 (No ESLint warnings or errors)

# 3. Vitest Unit & Integration Test Suite
npm run test
> vitest run
# Result: 38 test files passed (38)
#         402 tests passed (402)
# Duration: 4.66s

# 4. Next.js Production Build
npm run build
> next build
# Result: Compiled successfully
#         All 13 static pages prerendered (including /community-actions)
#         All API routes compiled
# Exit code: 0
```

---

## 5. Test Suite Breakdown (402 Passing Tests)

| Category / Component | Test Suite File | Tests Passed |
| :--- | :--- | :---: |
| **Community Action Library** | `tests/unit/community-action-library.test.ts` | 6 |
| **Pollution Response Classification** | `tests/unit/pollution-response.test.ts` | 13 |
| **Gemini Community Advisor** | `tests/unit/community-advisor.test.ts` | 5 |
| **Community Campaign Manager** | `tests/unit/community-campaign.test.ts` | 14 |
| **Community Action API Routes** | `tests/integration/community-action-api.test.ts` | 10 |
| **Community Air Quality & Insights** | `tests/unit/community-comparison.test.ts`, `community-schema.test.ts`, `community-api.test.ts` | 31 |
| **Sustainable Impact & Factor Registry** | `tests/unit/factor-registry.test.ts`, `impact-calculator.test.ts`, `sustainability-planner.test.ts`, `api-sustainable-impact.test.ts` | 80 |
| **Indoor Air Quality & Ventilation** | `tests/unit/indoor-knowledge.test.ts`, `indoor-air-schema.test.ts`, `indoor-planner.test.ts`, `cadr-calculator.test.ts`, `indoor-air-route.test.ts` | 58 |
| **Daily Routine & Assistant** | `tests/unit/routine-schema.test.ts`, `routine-context.test.ts`, `routine-planner.test.ts`, `assistant-schema.test.ts`, `assistant-route.test.ts`, `daily-routine-route.test.ts` | 82 |
| **Core AQI, Security & Rate Limiting** | `tests/unit/aqi-calculator.test.ts`, `rate-limiter.test.ts`, `gemini-client.test.ts`, `openweather-normalization.test.ts`, `cache.test.ts`, `location-resolver.test.ts`, etc. | 103 |
| **Total** | **38 Test Suites** | **402** |

---

## 6. Scope Compliance & Strict Stop

- **Target Milestone:** LEVEL 7.0 — Community Action & Pollution Response Intelligence.
- **Approved Baseline:** `eced4ea`.
- **Pre-existing Feature Integrity:** All Level 0–6.0.1 capabilities remain 100% operational and covered by passing tests.
- **Strict Scope Boundary:** No social networking, live user chat rooms, or real-time GPS tracking introduced.
- **Status:** READY FOR LEVEL 7.0 COMMIT. STRICT STOP: Do not begin Level 7.1.
