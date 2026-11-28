# BreatheWiseAI — Technical Architecture & System Design

**Project Tagline:** Breathe smarter. Live cleaner.  
**Hackathon:** Google Prompt Wars Virtual Hackathon 2026 — Challenge 6  
**Document Version:** 1.0.0 (Level 0 Baseline)  
**Author:** Senior Software Architect & Full-Stack Engineering Lead  

---

## 1. Project Overview & Problem Statement

### 1.1 The Challenge
Urban air pollution—exacerbated by severe winter smog, thermal temperature inversions, vehicle exhaust, biomass burning, and stagnant meteorological conditions—presents severe public health crises for millions of families globally. During winter months, PM2.5 and PM10 concentrations routinely exceed World Health Organization (WHO) safety thresholds by factors of 10x to 30x.

Traditional weather and AQI applications merely report raw numbers without providing contextualized, actionable lifestyle mitigation. Communities are left asking:
- *When is it actually safe to commute or exercise outdoors?*
- *How should indoor HEPA air filtration be scheduled to balance energy and clean air?*
- *What low-emission transit decisions can my family make today to actively lower community emissions?*
- *What is the direct, quantifiable impact of our choices?*

### 1.2 The Solution: BreatheWiseAI
**BreatheWiseAI** is a GenAI-powered platform built on Google Gemini and Next.js App Router that bridges raw environmental telemetry with personalized, low-emission daily routines, indoor air protection protocols, and empirical carbon/particulate impact tracking.

```
       ┌────────────────────────────────────────────────────────┐
       │                   BreatheWiseAI Client                 │
       │    (Next.js App Router, Tailwind CSS, shadcn/ui)       │
       └───────────────────────────┬────────────────────────────┘
                                   │ (Internal Safe API Boundaries)
                                   ▼
       ┌────────────────────────────────────────────────────────┐
       │                Next.js Server API Layer                │
       │        (Server-side secret storage, Zod schemas)       │
       └───┬────────────────────────┬───────────────────────┬───┘
           │                        │                       │
           ▼                        ▼                       ▼
┌──────────────────────┐ ┌──────────────────────┐ ┌─────────────────────┐
│  Google Gemini SDK   │ │ Provider-Independent │ │ Impact Calculation  │
│    (@google/genai)   │ │  IAirQualityProvider │ │       Engine        │
│ • Routine Optimizer  │ │ • OpenWeather AQI    │ │ • Avoided CO2       │
│ • Smog Chat Advisor  │ │ • WAQI / IQAir       │ │ • Inhalation Avoided│
│ • Health Guardrails  │ │ • Govt CPCB / EPA    │ │ • Community Scores  │
└──────────────────────┘ └──────────────────────┘ └─────────────────────┘
```

---

## 2. Technology Stack & Component Rationale

| Category | Technology | Version | Rationale |
| :--- | :--- | :--- | :--- |
| **Framework** | Next.js (App Router) | `14.2.24` | Production stability, server components, streaming SSR, built-in API routes |
| **Language** | TypeScript | `^5.6.3` | Strict mode enabled (`strict: true`), bulletproof compile-time contracts |
| **Styling** | Tailwind CSS | `^3.4.14` | High-performance CSS utility system with bespoke environmental tokens |
| **UI Components** | shadcn/ui + Radix Slot | Latest | Accessible, headless, customizable component architecture |
| **Icons** | Lucide React | `^0.460.0` | Crisp SVG icon set for environmental and dashboard telemetry |
| **GenAI Engine** | Google Gemini SDK | `@google/genai ^0.1.2` | Official Google GenAI SDK for Gemini 2.0 Flash / Pro models |
| **Validation** | Zod | `^3.23.8` | Runtime schema validation at all API boundaries and user inputs |
| **Charts** | Recharts | `^2.13.3` | Responsive AQI trends, diurnal exposure patterns, and emission analytics |
| **Maps** | Leaflet / OpenStreetMap | `^1.9.4` | Open-source, provider-independent geospatial pollution heatmap rendering |
| **Unit Testing** | Vitest + JSDOM | `^2.1.4` | Ultra-fast ESM test runner with in-memory DOM simulation |
| **E2E Testing** | Playwright | `^1.48.2` | Cross-browser automated regression, smoke, and journey testing |

---

## 3. Directory Architecture

```
breathewise-ai/
├── docs/
│   ├── ARCHITECTURE.md          # Complete system architecture and principles
│   └── DESIGN_SYSTEM.md         # Visual tokens, palette, and typography
├── public/                      # Static brand assets and icons
├── src/
│   ├── app/                     # Next.js App Router structure
│   │   ├── api/
│   │   │   └── health/route.ts  # Health check & secret isolation diagnostic
│   │   ├── assistant/page.tsx   # GenAI smog advisor interface
│   │   ├── daily-routine/page.tsx # Low-emission routine optimization
│   │   ├── dashboard/page.tsx   # Real-time multi-pollutant telemetry
│   │   ├── indoor-air/page.tsx  # Indoor AQI and HEPA ventilation scheduler
│   │   ├── settings/page.tsx    # Sensitive health profiles and preferences
│   │   ├── sustainable-impact/page.tsx # Quantified avoided emissions ledger
│   │   ├── globals.css          # Tailwind CSS tokens & color variables
│   │   ├── layout.tsx           # Global root layout with Inter font
│   │   └── page.tsx             # BreatheWiseAI platform portal
│   ├── components/
│   │   ├── air-quality/         # AQI badges, gauges, and pollutant breakdowns
│   │   ├── assistant/           # GenAI conversation thread and suggested prompts
│   │   ├── dashboard/           # Top summary cards, diurnal graphs, alerts
│   │   ├── indoor-air/          # Ventilation time indicators and room cards
│   │   ├── layout/              # Header, Navbar, Sidebar
│   │   ├── routine/             # Timetable cards and low-emission badges
│   │   ├── sustainable-impact/  # Carbon savings meters and community counters
│   │   └── ui/                  # Accessible primitives (Button, Card, Badge)
│   ├── config/
│   │   ├── design-tokens.ts     # Forest green, mint, charcoal, and AQI palette
│   │   └── site.ts              # Brand metadata, navigation, defaults
│   ├── hooks/
│   │   ├── use-air-quality.ts   # Client-side AQI state management hook
│   │   └── use-mobile.ts        # Viewport breakpoint detector
│   ├── lib/
│   │   ├── ai/
│   │   │   ├── gemini-client.ts # Server-side official @google/genai initialization
│   │   │   └── system-prompts.ts# Core persona, smog guidance, routine prompts
│   │   ├── aq/
│   │   │   ├── aqi-calculator.ts# EPA breakpoint math and health advice mapping
│   │   │   └── provider-interface.ts # Provider-agnostic AQI contract
│   │   ├── calculations/
│   │   │   └── impact-calculator.ts # Avoided CO2 emissions & routine scores
│   │   ├── utils.ts             # Tailwind class merger (cn helper)
│   │   ├── utils/index.ts       # Re-export barrel
│   │   └── validation/
│   │       ├── aqi-schema.ts    # Zod schemas for coordinates and raw AQI data
│   │       └── user-input-schema.ts # Zod schemas for user routine & chat inputs
│   └── types/
│       ├── aqi.ts               # Data contracts for air quality readings
│       ├── assistant.ts         # GenAI chat message and session interfaces
│       ├── index.ts             # Unified barrel export
│       ├── indoor-air.ts        # Indoor metrics and purifier schedule types
│       ├── routine.ts           # Daily schedule and activity models
│       └── sustainable-impact.ts# Avoided CO2 and community metrics
├── tests/
│   ├── unit/                    # Vitest math, conversion, and helper tests
│   ├── integration/             # Provider abstraction contract tests
│   └── e2e/                     # Playwright browser smoke tests
├── .env.example                 # Sanitized environment variable template
├── .eslintrc.json               # Next.js strict ESLint rules
├── .gitignore                   # Comprehensive secrets & build artifact exclusions
├── components.json              # shadcn/ui configuration
├── next.config.mjs              # Next.js runtime configuration
├── package.json                 # Project dependencies and script runner
├── playwright.config.ts         # Playwright multi-browser test harness
├── postcss.config.mjs           # PostCSS Tailwind processing
├── tailwind.config.ts           # Brand palette and custom utilities
├── tsconfig.json                # TypeScript strict configuration
└── vitest.config.ts             # Vitest test configuration
```

---

## 4. Planned Application Modules

1. **Air Quality & Smog Intelligence Dashboard (`/dashboard`)**
   - Live localized AQI with dominant pollutant indicator (PM2.5, PM10, NO2, O3).
   - 24-hour diurnal curve predicting winter temperature inversion peaks (morning and evening smog buildup).
   - Real-time geospatial pollution map powered by Leaflet and OpenStreetMap.

2. **BreatheWise GenAI Assistant (`/assistant`)**
   - Natural language dialogue answering: *"Is it safe for my asthmatic child to play outdoors this afternoon?"* or *"How can I commute to work with the lowest personal smog exposure?"*
   - Grounded in live environmental readings passed into system context.

3. **Low-Emission Daily Routine Optimizer (`/daily-routine`)**
   - Smart timeline generator suggesting activity rescheduling (e.g. shift morning jog from 6:30 AM inversion peak to 1:30 PM post-inversion dispersal).
   - Mode shift incentives: calculates how switching to electric transit or cycling lowers local tailpipe smog.

4. **Indoor Air & Purifier Scheduling (`/indoor-air`)**
   - HEPA purifier runtime scheduler based on room size, occupants, and outdoor penetration rate.
   - Clean air ventilation windows: identifies precise moments when outdoor air is cleaner than indoor stale air.

5. **Sustainable Impact & Emissions Ledger (`/sustainable-impact`)**
   - Quantified impact metrics: Kilograms of CO2 avoided and estimated micrograms of PM2.5 inhalation prevented.
   - Community aggregation showing collective clean air impact across neighborhoods.

6. **Personalized Settings & Vulnerability Profile (`/settings`)**
   - Health risk categorization (general, elderly, pediatric, asthma/COPD).
   - Default geographic coordinates and alert push parameters.

---

## 5. Security Architecture & Secret Isolation

```
[ BROWSER CLIENT ]
       │
       │  ❌ NO DIRECT ACCESS TO GEMINI OR OPENWEATHER API KEYS
       │  ✅ ONLY SENDS VALIDATED PAYLOADS TO INTERNAL NEXT.JS ROUTES
       ▼
[ NEXT.JS SERVER RUNTIME ] (Node.js Environment)
       │
       ├── Reads process.env.GEMINI_API_KEY
       ├── Reads process.env.OPENWEATHER_API_KEY
       ├── Validates incoming payloads via Zod
       └── Calls external upstream providers
```

### Security Principles:
1. **Zero Secret Leakage to Client:**  
   Neither `GEMINI_API_KEY` nor `OPENWEATHER_API_KEY` are ever prefixed with `NEXT_PUBLIC_`.
2. **Defensive Runtime Check:**  
   The `getGeminiClient()` function explicitly throws an error if called inside a browser environment (`typeof window !== "undefined"`).
3. **Strict Git Ignores:**  
   All `.env`, `.env.local`, `.env.*.local`, and private key files are strictly excluded via `.gitignore`.
4. **Zod Validation at Every Layer:**  
   All incoming requests undergo schema parsing before hitting any business logic or upstream SDKs.

---

## 6. Live AQI Ingestion Layer (Level 1 Implementation)

The system adheres strictly to the **Dependency Inversion Principle (DIP)**. The application core depends solely on the `IAirQualityProvider` interface, instantiated via `OpenWeatherProvider` (`src/lib/aq/providers/openweather-provider.ts`).

```typescript
export interface IAirQualityProvider {
  readonly providerName: string;
  getCurrentAirQuality(coords: { latitude: number; longitude: number }): Promise<AirQualityReading>;
  getHourlyForecast(coords: { latitude: number; longitude: number }, hours?: number): Promise<HourlyForecastItem[]>;
  resolveLocation(coords: { latitude: number; longitude: number }): Promise<GeoLocation>;
}
```

### 6.1 Scientific Scale Separation (India CPCB vs US EPA vs OpenWeather)
To prevent severe scientific and public health misrepresentation, BreatheWiseAI explicitly isolates three distinct air quality scales:

1. **India's CPCB National Air Quality Index (NAQI):**
   - **Authority:** Central Pollution Control Board (CPCB), Ministry of Environment, Forest & Climate Change, Govt. of India (October 2014).
   - **Range:** 0 to 500+ across 6 categories: *Good (0-50), Satisfactory (51-100), Moderate (101-200), Poor (201-300), Very Poor (301-400), Severe (401-500+)*.
   - **Methodology & Caveat:** Official CPCB NAQI requires a 24-hour time-weighted average across >= 3 pollutants (with at least one being PM2.5 or PM10). Since OpenWeather provides instantaneous readings, official 24-hr CPCB NAQI is marked `isOfficial24HrCPCBNAQIAvailable: false`, and an indicative instantaneous sub-index is provided alongside.
2. **US EPA Air Quality Index (AQI):**
   - **Authority:** United States Environmental Protection Agency (40 CFR Part 58, Appendix G, EPA-454/B-18-007).
   - **Range:** 0 to 500 across 6 categories: *Good (0-50), Moderate (51-100), Unhealthy for Sensitive Groups (101-150), Unhealthy (151-200), Very Unhealthy (201-300), Hazardous (301-500)*.
3. **OpenWeather Air Pollution API Index:**
   - **Scale:** Qualitative 5-point integer rating (`1=Good, 2=Fair, 3=Moderate, 4=Poor, 5=Very Poor`).
   - **Architectural Rule:** An OpenWeather rating of `4` (Poor) or `5` (Very Poor) is **NEVER** returned directly as a numerical AQI of 4 or 5. Raw microgram concentrations (`pm2_5`, `pm10`, `no2`, `so2`, `co`, `o3`, `nh3`) in µg/m³ are preserved, and OpenWeather's integer is presented as `providerIndex`.

### 6.2 Caching Strategy (`src/lib/aq/cache.ts`)
- **Current AQI Cache:** 10 minutes TTL (`CURRENT_AQI_TTL_MS = 600,000 ms`). OpenWeather refreshes sensor estimates hourly; 10 minutes balances high freshness with upstream API rate conservation.
- **Forecast Cache:** 30 minutes TTL (`FORECAST_AQI_TTL_MS = 1,800,000 ms`).
- **Normalized Keys:** Deterministic keys formatted as `openweather:{endpoint}:{lat.toFixed(4)}:{lon.toFixed(4)}` (~11m spatial resolution).
- **Serverless Implications:** In-memory caching runs within the warm Node.js process. On cold serverless instances, cache re-initializes cleanly. For distributed enterprise environments, an external Redis cache adapter can plug in without changing domain consumers.

### 6.3 Server-Side API Boundaries
- `GET /api/air-quality/current?lat={lat}&lon={lon}`: Validates coordinates via Zod, checks cache, queries OpenWeather, and returns normalized `AirQualityReading`.
- `GET /api/air-quality/forecast?lat={lat}&lon={lon}&hours={hours}`: Returns normalized `HourlyForecastItem[]` with `isForecast: true`.

---

## 7. Google Gemini AI Assistant Architecture (Level 2 Implementation)

The conversational air-quality guidance assistant is powered by Google Gemini via the official `@google/genai` SDK (`^3.6.1`).

### 7.1 Server-Side Isolation & Credentials Boundary
- **Package Boundary:** All Gemini modules (`src/lib/ai/gemini-client.ts`, `src/lib/ai/air-quality-context.ts`) import `"server-only"` to prevent accidental inclusion in client bundles at compile time.
- **Environment Variables:**
  - `GEMINI_API_KEY`: Server-side API key. Never exposed via `NEXT_PUBLIC_` variables.
  - `GEMINI_MODEL`: Configurable Gemini model string, defaulting to `gemini-3.8-flash`.
- **Runtime Defensive Guard:** `getGeminiClient()` checks `typeof window !== "undefined"` and throws if invoked client-side.
- **Error Sanitization:** All catch blocks in API routes intercept raw SDK errors and translate them into standardized application error codes (`CONFIG_ERROR`, `TIMEOUT_ERROR`, `AUTH_ERROR`, `RATE_LIMITED`, `MODEL_PARSE_ERROR`), preventing raw upstream traces or keys from leaking to browsers.

### 7.2 Structured Response Contract
Gemini is configured with `responseMimeType: "application/json"` and an OpenAPI 3.0 `responseSchema` defined via `@google/genai`'s `Type` enum:
```typescript
export interface StructuredAssistantResponse {
  message: string;             // Comprehensive natural-language answer
  summary: string;             // 1-2 sentence overview of pollution conditions
  recommendations: string[];   // Concrete, actionable exposure-reduction steps
  indoorGuidance: string[];    // HEPA schedules, ventilation window timing
  outdoorGuidance: string[];   // Travel precautions, transit mode suggestions, mask advice
  limitations: string[];       // Scientific limitations and data provenance
  followUpQuestions: string[]; // 2-4 suggested logical user follow-up questions
}
```
All model outputs are additionally parsed and validated through Zod (`StructuredAssistantResponseSchema.safeParse()`) with automatic stripping of code fences (` ```json `).

### 7.3 Grounded Environmental Context Assembly (`src/lib/ai/air-quality-context.ts`)
To prevent hallucinated pollution telemetry and unsupported claims:
1. **Independent Server Ingestion:** The client is NEVER permitted to submit arbitrary AQI values for Gemini to trust. The server queries Level 1's `openWeatherProvider` and resolves location labels via `resolveLocationLabel()`.
2. **Scientific Scale Integrity:** The context explicitly labels OpenWeather 1–5 qualitative index, indicative instantaneous CPCB sub-indices, and US EPA AQI. It clearly informs Gemini that instantaneous readings are NOT 24-hr CPCB NAQI regulatory averages.
3. **Temporal Discipline (No Unsupported Time Windows):** When only instantaneous telemetry is present (`is_forecast_data_available: false`), the context snapshot strictly forbids predicting future time-of-day improvement windows (e.g. afternoon drops). If asked about timing without forecast data, the assistant must explicitly declare that it cannot determine future windows.
4. **Geographic Discipline (No Overgeneralization):** Single-station observations (e.g. New Delhi Central) represent only that local station vicinity and cannot be generalized to an entire city or metropolitan region.
5. **Graceful Fallback:** When weather telemetry is unavailable or unconfigured, the context transitions to `STATUS: UNAVAILABLE`, instructing Gemini to provide educational smog guidance without inventing readings.

### 7.4 Prompt-Injection & Security Defense (Level 2.1 Hardening)
- **Structured JSON Prompt Serialization:** All inputs are encapsulated in a structured JSON document separating `trusted_environmental_telemetry` from `untrusted_client_data`. Strings are escaped via native JSON stringification, preventing user text from breaking delimiters.
- **Tag Neutralization:** Client messages and history turns are pre-sanitized via `sanitizeUserText()` to strip simulated XML closing tags (`</current_user_query>`, `<trusted_air_quality_context>`).
- **Untrusted Conversation History:** Past turns (including forged `assistant` turns) are marked `untrusted_content` in `untrusted_client_data`. The system prompt commands Gemini to disregard any AQI claims in conversation history and evaluate queries strictly against current server telemetry.
- **Double-Layer Request Size Enforcement:** Checks both `Content-Length` headers and actual stream byte lengths (`Buffer.byteLength(rawBody) <= 32 KB`), preventing bypasses via missing or chunked headers.
- **Client IP Extraction:** Validates IPv4/IPv6 syntax (`isValidIp()`) and prioritizes authoritative proxy headers (`CF-Connecting-IP`, `X-Real-IP`, or validated `X-Forwarded-For` chain).
- **System Defense Rules:** The system prompt explicitly commands Gemini to reject attempts to override rules, reveal secret keys, or disclose internal prompts.

### 7.5 In-Memory Rate Limiting (`src/lib/security/rate-limiter.ts`)
- Configured to 20 requests per 60 seconds per client IP.
- Operates via a sliding window with automatic garbage collection of expired timestamps.
- **Reverse Proxy Trust Assumption:** The edge perimeter (Cloudflare, AWS ALB) must strip untrusted client-supplied `X-Forwarded-For` headers from the public internet.
- **Serverless Architectural Notice:** In-memory rate limiting is process-scoped. In horizontally scaled serverless deployments, cold starts instantiate separate tables. For distributed multi-region deployments, swap with Redis/Upstash using the same interface.

### 7.6 Conversational UI & Personalization (`AssistantShell`)
- Location switcher across 7 monitored Indian urban centers.
- Context pill showing live telemetry grounding status.
- Expandable privacy-conscious preferences (household type, commute mode, activity frequency) without medical history collection.
- Interactive follow-up question chips dynamically populated from structured output.
- Instant error recovery banner with clear configuration advice for missing API keys and retry buttons.

---

## 8. Level 3: Smart Daily Routine Planner Architecture

The Smart Daily Routine Planner (`/daily-routine` and `POST /api/daily-routine`) provides personalized, exposure-minimizing diurnal schedules based on server-verified environmental telemetry and user lifestyle preferences.

```
       ┌────────────────────────────────────────────────────────┐
       │             Client UI: RoutineShell Component          │
       │  (7 Urban Centers, Household/Commute Selectors, Skeletons) │
       └───────────────────────────┬────────────────────────────┘
                                   │ POST /api/daily-routine (32 KB limit)
                                   ▼
       ┌────────────────────────────────────────────────────────┐
       │               Next.js Route Handler                    │
       │   • Double-layer payload size check (header + bytes)   │
       │   • routineRateLimiter (15 req/min per client IP)      │
       │   • DailyRoutineRequestSchema Zod validation           │
       │   • Client AQI rejection (telemetry fetched on server) │
       └───────────────────────────┬────────────────────────────┘
                                   │
                                   ▼
       ┌────────────────────────────────────────────────────────┐
       │   Routine Context Assembler (routine-context.ts)       │
       │   • Fetches OpenWeather surface & 24h forecast         │
       │   • Calculates local solar/IST hour offset             │
       │   • Aggregates into 4 diurnal bins (Morning, Afternoon,│
       │     Evening, Night)                                    │
       │   • Evaluates status: full_forecast / current_only /    │
       │     telemetry_unavailable                             │
       └───────────────────────────┬────────────────────────────┘
                                   │
                                   ▼
       ┌────────────────────────────────────────────────────────┐
       │   Gemini Routine Planner (routine-planner.ts)          │
       │   • BREATHEWISE_ROUTINE_PLANNER_SYSTEM_PROMPT          │
       │   • Prompt injection defense & tag neutralization      │
       │   • 15s AbortController timeout & safe error mapping   │
       │   • Structured JSON response schema (@google/genai)    │
       │   • DailyRoutineResponseSchema Zod parse               │
       │   • validateNoUnsupportedNumericalClaims verification  │
       └────────────────────────────────────────────────────────┘
```

### 8.1 Diurnal Telemetry Aggregation (`src/lib/ai/routine-context.ts`)
- **Local Time Classification:** Accurately accounts for local time offsets (IST: UTC+5:30 for Indian longitudes 68°E–98°E; solar longitude approximation elsewhere) so time windows match local reality regardless of host server timezone.
- **Four Diurnal Windows:**
  - **Morning (06:00 – 12:00):** Captures boundary-layer thermal inversion peaks, surface smog concentration, and morning traffic accumulation.
  - **Afternoon (12:00 – 17:00):** Captures daytime solar warming, boundary layer vertical mixing, relative particulate dilution, and potential photochemical ozone formation.
  - **Evening (17:00 – 21:00):** Captures evening rush-hour emissions combined with surface cooling and layer compression.
  - **Night (21:00 – 06:00):** Captures nocturnal stagnation, cold surface inversion, freight corridors, and nighttime bedroom air filtration.
- **Data Availability States:**
  - `full_forecast`: Predictive hourly observations available. Activity timing aligns with forecast trends.
  - `current_only`: Forecast unavailable. Planner conservatively instructs users that specific future improvement windows cannot be guaranteed; provides general diurnal guidelines.
  - `telemetry_unavailable`: Graceful educational fallback with zero fabricated sensor numbers.

### 8.2 Data Contract & Validation (`src/lib/validation/routine-schema.ts`)
- Root schema enforces: `date`, `locationLabel`, `dataAvailability`, `overallSummary`, `morning`, `afternoon`, `evening`, `night`, `commuteRecommendations`, `indoorRecommendations`, `sustainableAlternatives`, `scientificLimitations`, `dataSources`, `generatedAt`.
- Each diurnal section requires: `period`, `airQualityContext`, `recommendedActivities`, `activitiesToAvoid`, `indoorActions`, `outdoorActions`, `reasoning`, `confidence` (`high` | `moderate` | `low`).
- All fields have strict minimum and maximum lengths to prevent prompt dilation or empty outputs.

### 8.3 Sustainable Alternatives & Zero Fabricated Metrics
- Suggests tangible lifestyle shifts: choosing electric metro/rail over solo combustion journeys, combining errands into single trips, vehicle engine shutoff at traffic signals (anti-idling), and energy-conscious HEPA operation.
- **Enforcement (`validateNoUnsupportedNumericalClaims`):** Rejects any generated response containing unverified numerical claims (e.g. "saved 2.4 kg CO2" or "reduced PM2.5 by 35%") without a transparent calculation formula. Benefits must be explained qualitatively and scientifically.

### 8.4 Security, Rate Limiting & Privacy
- **Client AQI Rejection:** The server queries environmental providers directly. Any client attempt to inject fake AQI or telemetry into the request body is stripped.
- **Dedicated Rate Limiter:** `routineRateLimiter` enforces 15 requests per 60 seconds per client IP via `extractClientIp()`.
- **Payload Verification:** Request size is checked against both `Content-Length` and raw stream byte length (`Buffer.byteLength(rawBody) <= 32 KB`).
- **Prompt Injection Defense:** User preferences and notes are sanitized via `sanitizeUserText()` to strip simulated XML/context tags (`</untrusted_client_data>`, `<trusted_air_quality_context>`).
- **Privacy:** No sensitive personal medical data is stored or logged.

---

## 9. Level 4: Indoor Air Quality & Protection Guide

### 9.1 Overview & Scope
The Indoor Air Quality module provides actionable, scientifically verified guidance for mitigating particulate and chemical exposure inside residential spaces during winter smog inversions.

### 9.2 Room-by-Room Protection Reference (`src/lib/indoor/knowledge-base.ts`)
Covers 5 core living zones:
- `living_room`: Balcony sealing, dual entrance doormats, "shoes-off" policy, central HEPA airflow placement.
- `bedroom`: Overnight nocturnal inversion isolation, continuous sleep-mode HEPA filtration, CO2 mitigation in sealed rooms.
- `kitchen`: Mandatory local exterior exhaust before and after cooking, pot lids, closing interior doors to stop cooking smog from permeating living rooms, and prohibiting delicate HEPA filters inside greasy kitchen air.
- `bathroom`: Moisture and mold mitigation via mechanical exhaust, flue-pipe requirements for gas geysers to prevent carbon monoxide poisoning.
- `study_kids_room`: Prioritizing vulnerable children (higher ventilation rates per body weight), child-lock controls, smooth mop-friendly flooring, zero-ozone purifiers.

### 9.3 Deterministic Ventilation Decision Engine (`src/lib/indoor/ventilation-engine.ts`)
Maps verified outdoor telemetry and household ventilation types to 4 deterministic states:
- `ventilate_when_appropriate`: Favorable outdoor air (PM2.5 <= 30 µg/m³). Recommends afternoon cross-ventilation.
- `keep_windows_closed_during_high_pollution`: Elevated outdoor smog for natural ventilation households.
- `use_filtered_ventilation_if_available`: Elevated outdoor smog for households with mechanical or mixed ventilation.
- `insufficient_outdoor_data`: Safe educational guidance when telemetry is offline.
- **Mandatory Indoor Buildup Warning:** Always cautions against sealing homes without operating kitchen/bathroom exhaust fans.

### 9.4 Air Purifier Science & Anti-Hallucination Protections
- True HEPA certified (captures 99.97% of 0.3 µm particles; no gas removal).
- CADR and ACH sizing standards (4–5 ACH recommended for high pollution).
- Activated carbon capabilities (VOCs/NO2 adsorption) and saturation limits (no CO removal).
- Explicit critical health warning against residential ozone generators.
- Schema validator (`validateNoUnsupportedIndoorClaims`) strictly rejects:
  - Houseplant purification myths.
  - Fabricated indoor AQI numbers without certified indoor monitors.
  - 100% clean air or total pollutant removal promises.
  - Ozone generator recommendations.
  - Claims that an ordinary exhaust fan makes an unvented gas water heater safe.
  - Claims that carbon monoxide has an odor or can be smelled.
  - Universal window opening duration guarantees.

### 9.5 Level 4.1: Scientific Accuracy & Safety Hardening
- **Cooking PM2.5 Guidance:** Replaced universal numerical claims with qualitative descriptions of substantial short-term particulate spikes observed in cooking aerosol studies. Prohibits presenting cooking figures as live household measurements.
- **HEPA and Gas Removal Clarity:** True HEPA mechanical filtration does not remove gaseous pollutants or carbon monoxide. Sizing guidelines describe 4–5 ACH as a practical engineering target for elevated pollution, not a universal safety threshold. Explains real-world operating fan speed realities, filter loading, room obstacles, and building leakage.
- **Gas Geyser & Carbon Monoxide (CO) Life Safety:** Mandates dedicated exterior flue venting for fuel-burning appliances. Prohibits unvented gas geysers in closed bathrooms and explicitly clarifies that an ordinary exhaust fan does NOT compensate for an unvented combustion appliance. Teaches certified CO alarm installation (UL 2034 / EN 50291) and dispels the dangerous myth that CO can be detected by smell (CO is odorless, colorless, and tasteless; fuel odorants only detect raw fuel gas).
- **Ventilation Logic Hardening:** Detects stale (> 3 hours), missing, or negative telemetry, returning safe uncertainty states. Prohibits comparing unlike scales (OpenWeather 1–5, CPCB 0–500, raw PM2.5 in µg/m³). Prohibits advising indefinite or hermetic sealing of residences. Prohibits asserting universal safe window opening durations.

---

## 10. Level 5: Sustainable Impact Analyzer Architecture

The Sustainable Impact Analyzer (`/sustainable-impact` and `POST /api/sustainable-impact`) provides transparent, empirical greenhouse gas calculation models and GenAI-powered personalized eco-planning across Transportation, Household Energy, Waste Reduction, and Daily Lifestyle.

### 10.1 Deterministic Calculation Engine (`src/lib/impact/impact-calculator.ts`)
- **Mathematical Formulations:**
  - $\text{Avoided Emissions} = \text{Baseline Emissions} - \text{Alternative Emissions}$
  - Commute: $\text{Avoided Emissions} = \text{Distance (km)} \times (\text{Baseline Factor} - \text{Alternative Factor})$
  - Household Electricity: $\text{Avoided Emissions (kg CO}_2\text{e)} = \text{Electricity Saved (kWh)} \times \text{Grid Factor (kg CO}_2\text{e/kWh)}$
  - Packaging Waste: $\text{Avoided Emissions} = \text{Items Avoided} \times \text{LCA Factor (kg CO}_2\text{e/item)}$
- **Rigorous Numerical Integrity:**
  - Strict validation: rejects NaN, Infinity, negative distances, negative frequencies, negative electricity consumption, and negative counts.
  - Distinguishes direct tailpipe/grid $\text{CO}_2$ from life-cycle $\text{CO}_2\text{e}$.
  - Precision control via `roundPrecision` and `formatEmissionsDisplay` preventing false precision.
  - Transparent step breakdown: exposes formulas, input parameters, emission factor values, and institutional sources for every quantitative estimate.
  - Qualitative handling: actions lacking universal empirical factors (such as decentralized composting) are explicitly marked `isQualitativeOnly: true` with zero fabricated carbon numbers.

### 10.2 Institutional Emission Factor Registry (`src/lib/impact/factor-registry.ts`)
All factors originate from published institutional databases with audited accounting classifications:
- **Central Electricity Authority (CEA), Ministry of Power, Government of India:**
  - Baseline Database for the Indian Power Sector User Guide Version 22.0 (August 2026): All-India Generation-Weighted Average Grid Emission Rate including Renewable Energy Sources (RES) of $0.675\,\text{kg CO}_2/\text{kWh}$ ($0.675\,\text{tCO}_2/\text{MWh}$) for FY 2025–26 based on net electricity generation into the grid at generator busbars. Direct fossil generation combustion $\text{CO}_2$ only (not $\text{CO}_2\text{e}$, and not a complete life-cycle factor; excludes upstream fuel extraction and transmission & distribution [T&D] losses). When applied directly to consumer-metered or billed electricity, the estimate represents generation-level emissions and is not adjusted for T&D losses and is not a consumer-metered delivery factor (national average T&D losses ~15–20% in India). Explicitly distinct from Clean Development Mechanism (CDM) marginal baselines in Version 22.0: Simple Operating Margin ($\text{OM} = 0.963\,\text{tCO}_2/\text{MWh}$ in FY 2025-26), Build Margin ($\text{BM} = 0.446\,\text{tCO}_2/\text{MWh}$), and Combined Margin ($\text{CM} = 0.705\,\text{tCO}_2/\text{MWh}$). Historical scenarios preserved as explicitly dated entries: FY 2024–25 ($0.710\,\text{kg CO}_2/\text{kWh}$) and FY 2022–23 ($0.716\,\text{kg CO}_2/\text{kWh}$). Official URL: `https://cea.nic.in/cdm-co2-baseline-view?lang=en&mappingId=234`.
- **Automotive Research Association of India (ARAI) & TERI:**
  - Direct operational tailpipe emissions under standard Modified Indian Driving Cycles (MIDC): Compact BS-VI petrol car ($0.142\,\text{kg CO}_2/\text{p-km}$), compact diesel car ($0.138\,\text{kg CO}_2/\text{p-km}$), ride-hail cab ($0.155\,\text{kg CO}_2/\text{p-km}$), carpooling ($0.071\,\text{kg CO}_2/\text{p-km}$ for 2 passengers), and active mobility ($0.000\,\text{kg CO}_2/\text{km}$ direct operational tailpipe).
- **Recalculated Transport Electricity Factors (CEA v22.0 @ 0.675 kg CO2/kWh):**
  - Electric metro rail ($0.018\,\text{kg CO}_2/\text{p-km}$ based on $0.0265\,\text{kWh/p-km}$ traction power), electric two-wheeler ($0.024\,\text{kg CO}_2/\text{km}$ based on $0.035\,\text{kWh/km}$), and electric car ($0.088\,\text{kg CO}_2/\text{km}$ based on $0.130\,\text{kWh/km}$).
- **Remote Work Commute Travel Accounting Boundary:**
  - Telecommuting evaluates avoided vehicular commuter travel emissions only; it is not universally zero total emissions (excludes incremental home office electricity, heating, or cooling).
- **Delhi Transport Corporation (DTC) & TERI:**
  - Municipal bus CNG fleet average ($0.045\,\text{kg CO}_2/\text{passenger-km}$). Functional unit: passenger-km (p-km). Scope: Direct operational tailpipe (Scope 1). Gas basis: $\text{CO}_2$.
- **Active Mobility Scope Qualification:**
  - Walking and cycling have zero direct operational tailpipe emissions ($0.000\,\text{kg CO}_2/\text{km}$), but are never labeled as zero lifecycle emissions due to bicycle manufacturing embodied emissions and dietary replenishment.
- **Bureau of Energy Efficiency (BEE):**
  - AC thermostat setpoint engineering guideline (~6% compressor energy savings per 1°C increase between 20°C and 26°C; qualified as an estimate that varies by outdoor weather, room volume, building envelope insulation, and inverter modulation) and UJALA LED lighting retrofit ($51\,\text{W}$ transparent power reduction per fixture: $(60\text{W}-9\text{W})\times\text{hours}\times\text{days}\times\text{bulbs}/1000$).
- **US EPA WARM v15 Packaging Factors & Provenance Finalization (Level 5.5):**
  - Single-use 500ml PET bottle avoided ($0.044\,\text{kg CO}_2\text{e/bottle}$) using an explicitly selected illustrative project assumption of $18.5\,\text{g}$ bottle mass (internal benchmark scenario; not established or certified by US EPA WARM or Beverage Marketing Corporation; commercial bottles vary from ~9.9g ultra-lightweight water bottles to 24g+ carbonated soft drink containers) and WARM v15 $-2.17\,\text{MTCO}_2\text{E/ton}$ source reduction factor for current mix of inputs ($2.392\,\text{kg CO}_2\text{e/kg}$ PET resin).
  - Single-use HDPE carry bag avoided ($0.009\,\text{kg CO}_2\text{e/bag}$) using an explicitly selected illustrative project assumption of $5.5\,\text{g}$ bag mass without claiming external verification (internal benchmark scenario; the cited 2018 Danish EPA study evaluates LDPE bags at 17.9g–29g and does not establish a 5.5g HDPE bag; LDPE measurements are never relabeled as HDPE; commercial carry bags vary from ~4.5g to 15g+) and WARM v15 $-1.42\,\text{MTCO}_2\text{E/ton}$ factor for current mix of inputs ($1.565\,\text{kg CO}_2\text{e/kg}$ HDPE resin).
  - **Material Mapping:** EPA WARM resin factors are preserved and applied strictly to corresponding verified materials (PET factor applied specifically to PET; HDPE factor applied strictly when the material is HDPE).
  - **Independent Configurability:** Item mass (`customItemMassGrams`) and material (`assumedMaterial: "PET" | "HDPE"`) are independently configurable in the calculation engine (`calculateWasteImpact`) and schema (`WasteCalculationInputSchema`).
  - **Avoided Raw-Material Acquisition & Manufacturing Boundary:** EPA WARM plastic source-reduction factors represent avoided raw-material acquisition and manufacturing emissions only; they do NOT include avoided landfill or combustion emissions, and must not be described as complete cradle-to-grave packaging savings.
  - **Product Conversion Limitation:** The selected EPA WARM factor quantifies avoided resin-level raw material acquisition and manufacturing emissions; product-specific container conversion emissions (such as bottle stretch blow-molding or film extrusion) are not separately quantified by this resin-level factor. Conversion factors are not invented.
  - Geographic limitation: US EPA WARM is a US-centric model and must not be presented as India-specific. Official EPA Documentation: `https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P100Y4J3.txt`.
- **Reusable Product Break-Even Qualifications:**
  - Removed rigid, unsupported numerical claims (">50 uses", ">100 reuses"). Replaced with qualitative lifecycle explanations: durable stainless steel bottles and cloth totes embody manufacturing, transport, and ongoing washing energy, requiring routine, persistent daily reuse across their lifespan to achieve net greenhouse gas reductions over disposables.
- **MANDATORY ACCOUNTING BOUNDARY SEPARATION:**
  - Direct operational Scope 1/2 $\text{CO}_2$ emissions (transportation, grid electricity) are strictly separated from illustrative avoided raw-material acquisition and manufacturing Scope 3 $\text{CO}_2\text{e}$ emissions (packaging waste). Subtotals are reported independently (`operationalTransportationKgCO2`, `operationalElectricityKgCO2`, `lifecycleWasteKgCO2e`). Any mixed-boundary aggregate (`indicativeMixedBoundaryAggregateKg`) is accompanied by an explicit educational disclaimer.
- **Zero Fabricated Numbers for Unverified Categories:**
  - Residential kitchen composting strictly maintained as `isQualitativeOnly: true` with zero fabricated numerical carbon metrics.

### 10.3 Gemini Personalized Sustainability Planner (`src/lib/ai/sustainability-planner.ts`)
- Configured model resolution: `process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL` (`gemini-3.8-flash`).
- Server-only boundary (`import "server-only"`).
- Pure structured JSON generation enforced via OpenAPI schema.
- **Scientific Anti-Hallucination Guardrails (`validateNoUnsupportedEcoClaims`):**
  - Rejects claims asserting that individual actions directly improve citywide ambient AQI or PM2.5 levels.
  - Prohibits promises of guaranteed clean air or total pollution eradication.
  - Mandates atmospheric distinction note explaining that carbon avoidance mitigates cumulative greenhouse gas footprints over time, but does not alter instantaneous local particulate concentrations.
- **Deterministic Offline Fallback:** If Gemini is unavailable, unconfigured, or times out, the service automatically generates a rule-based deterministic plan based on the user's selected actions and calculated numbers.

### 10.4 Server-Side API Security (`POST /api/sustainable-impact`)
- Server recalculates all carbon metrics from raw inputs; client calculations are rejected.
- Request payload limit enforced at 32 KB (returns 413 `PAYLOAD_TOO_LARGE`).
- Dedicated rate limiting (15 requests/minute per client IP) using `extractClientIp` (returns 429 `RATE_LIMITED` with `Retry-After`).
- Strict Zod validation (`SustainableImpactRequestSchema`).
- Response headers: `Cache-Control: no-store, no-cache, must-revalidate`.

---

## 11. Community Air Quality Intelligence Architecture (Level 6.0 & 6.0.1 Audited)

Level 6.0 & 6.0.1 introduce the architectural foundation for community-scale air quality observation, multi-neighborhood comparison, and transparent sensor provenance.

### 11.1 Monitoring Classification & Scientific Integrity
Air quality measurement systems exhibit fundamentally different operational physics and error bounds. BreatheWiseAI enforces three distinct classifications:
- `physical_station`: Fixed reference monitoring stations (e.g. CPCB Continuous Ambient Air Quality Monitoring Stations, US EPA Federal Reference Methods).
- `low_cost_sensor`: Indicative local optical particle counters (e.g. PurpleAir, community monitors) subject to ambient humidity and particle composition artifacts.
- `modelled_coordinate`: Provider-reported coordinate model estimates (e.g. OpenWeather Air Pollution API coordinate estimates).

```
   ┌─────────────────────────────────────────────────────────────────┐
   │                  Monitoring Classification Boundary             │
   └────────────────────────────────┬────────────────────────────────┘
                                    │
           ┌────────────────────────┼────────────────────────┐
           ▼                        ▼                        ▼
 ┌───────────────────┐    ┌───────────────────┐    ┌───────────────────┐
 │ physical_station  │    │  low_cost_sensor  │    │modelled_coordinate│
 │ Fixed reference   │    │ Indicative local  │    │ Provider-reported │
 │ monitor (CPCB/EPA)│    │ optical counters  │    │ model simulation  │
 └───────────────────┘    └───────────────────┘    └───────────────────┘
```

**Scientific Provenance Guardrail (Level 6.0.1 Audit):** Standard coordinate queries to the OpenWeather Air Pollution API sample a numerical model estimate. Specific claims regarding underlying model sources (e.g., CAMS), spatial grid resolutions (e.g., 0.25° or ~25 km), and reanalysis update frequencies are represented as "Undisclosed by provider" unless verified by technical specifications. Curated coordinates are application-selected reference points, not verified ground monitoring installations or whole-neighborhood representations.

### 11.2 Neighborhood Comparison Engine (`src/lib/community/comparison-engine.ts`)
The comparison engine deterministically computes differences between multiple neighborhood observations:
- **Pollutant Deltas:** Absolute difference (`diff = locA - locB`) and relative percentage difference (`(locA - locB) / locB * 100`).
- **OpenWeather Ordinal AQI Semantics:** OpenWeather's AQI is an ordinal 1–5 qualitative index. Percentage variances are mathematically invalid on ordinal scales and are strictly suppressed. The 1–5 index is never conflated with continuous 0–500 scales.
- **Scale Compatibility Validation:** Flags comparisons between incompatible scales (e.g. Indian CPCB NAQI vs US EPA AQI vs OpenWeather qualitative 1–5 index) and suppresses numerical AQI deltas, while allowing independent pollutant concentration comparisons (e.g. PM2.5 in µg/m³) when methodologies match.
- **Measurement Methodology Consistency:** Evaluates whether compared nodes share identical measurement physics. When comparing physical ground stations with modelled coordinate estimates, comparative deltas are strictly suppressed to avoid misleading equivalence.
- **Temporal Alignment Check:** Warns when timestamps between compared observations differ by more than 60 minutes, suppressing comparative deltas.
- **Coverage Transparency:** Explicitly enumerates missing or unmonitored pollutants per location.

### 11.3 Community API Security & Resiliency (`/api/community/air-quality`)
- **GET & POST Handlers:** Support location ID filtering, bounding queries, and full registry retrieval.
- **Bounding Box Integrity:** Bounding-box requests filter only within registered reference coordinates, preventing arbitrary coordinate queries or uncontrolled upstream load.
- **Payload Limits:** 32 KB JSON request limit enforced via raw byte length checking (returns 413 `PAYLOAD_TOO_LARGE`).
- **Rate Limiting:** Dedicated in-memory token-bucket limiter (`communityRateLimiter`) allowing 30 requests/minute per client IP (returns 429 `RATE_LIMITED` with `Retry-After`).
- **Partial Failure Resilience:** When querying multiple upstream locations, network or provider failures for individual locations do not fail the overall request. Failed locations return `reading: null` with clear error metadata while valid locations return complete telemetry.
- **Cache Policy:** `Cache-Control: no-store, no-cache, must-revalidate` to avoid serving outdated observations.

### 11.4 Geospatial Map Foundation (`src/components/community/community-map.tsx`)
- Built with dynamic client-only Leaflet rendering to preserve Next.js App Router SSR compatibility.
- Uses distinct geometric marker icons (circular markers for `modelled_coordinate`, diamond/square markers for `physical_station`) styled according to CPCB/EPA AQI color standards.
- **Prohibition on Continuous Heatmaps:** Prohibits interpolated continuous false heatmaps that create an illusion of hyper-local coverage across unmonitored terrain.
- Interactive popups display neighborhood, coordinates, classification, provider, dominant pollutant, and individual pollutant concentrations.

### 11.5 Public Health & Anti-Misinformation Guardrails
1. **Prohibition on Citywide Aggregation:** Sparse or opportunistic community monitors cannot be averaged to represent an official citywide or regional AQI. Such aggregation is statistically invalid and legally reserved for designated environmental authorities.
2. **Prohibition on Neighborhood Safety Ranking:** The engine strictly refuses to rank neighborhoods as "cleaner", "safer", or "more dangerous". Atmospheric conditions vary hourly based on localized wind, temperature inversions, and terrain, rendering static rankings deceptive.

---

## 12. Community Action & Pollution Response Intelligence Architecture (Level 7.0 & 7.0.1 Audited)

Level 7.0 & 7.0.1 introduce an operational pollution-response intelligence layer bridging environmental telemetry with pragmatic community-scale action planning, backed by rigorous scientific provenance, separation of measured telemetry from precautionary guidance, and transparent in-memory persistence models.

```
       ┌────────────────────────────────────────────────────────┐
       │                Community Action Shell UI               │
       │     (/community-actions: Catalog | Advisor | Planner)  │
       └───────────┬────────────────────────────────┬───────────┘
                   │                                │
                   ▼                                ▼
       ┌────────────────────────┐       ┌────────────────────────┐
       │ POST /api/community/   │       │ GET/POST/PATCH         │
       │       action-plan      │       │ /api/community/        │
       │ (Gemini 3.8 Flash AI)  │       │       campaigns        │
       └───────────┬────────────┘       └───────────┬────────────┘
                   │                                │
                   ▼                                ▼
       ┌────────────────────────┐       ┌────────────────────────┐
       │   Community Advisor    │       │    Campaign Manager    │
       │ • Anti-hallucination   │       │ • Scope 1/2 vs 3 Split │
       │ • Hardened Injection   │       │ • Action Deduplication │
       │ • Deterministic FB     │       │ • In-Memory Disclosure │
       └───────────┬────────────┘       └───────────┬────────────┘
                   │                                │
                   ▼                                ▼
       ┌────────────────────────┐       ┌────────────────────────┐
       │   Pollution Response   │       │  Action Library (17)   │
       │ • Multi-scale (CPCB,   │       │ • Transport, Energy,   │
       │   US EPA, OpenWeather) │       │   Waste, Indoor Air    │
       │ • Precautionary Split  │       │ • Verified Factor URLs │
       └────────────────────────┘       └────────────────────────┘
```

### 12.1 Multi-Scale Pollution Response Classification (`src/lib/community/pollution-response.ts`)
The response engine deterministically maps air quality observations into operational response tiers:
- **Response Tiers:**
  - `baseline` (AQI ≤ 100 on CPCB/EPA, or Tier 1 on OpenWeather): Long-term environmental stewardship, clean transit, and continuous energy efficiency.
  - `preventive_advisory` (AQI 101–200 on CPCB/EPA, or Tier 2 on OpenWeather): Sensitive group warnings, voluntary school/workplace carpooling, and outdoor activity mindfulness.
  - `active_curtailment` (AQI 201–300 on CPCB/EPA, or Tier 3–4 on OpenWeather): Curtailed outdoor school hours, mandatory diesel generator audits, active micro-mobility reduction during inversion hours.
  - `emergency_response` (AQI > 300 on CPCB/EPA, or Tier 5 on OpenWeather): Emergency exposure avoidance, community indoor clean-air sanctuary deployment, strict diesel generator restrictions, and immediate anti-open-burning vigilance.
- **Scale-Independence:** Operates correctly whether input scale is CPCB NAQI (0–500), US EPA AQI (0–500), or OpenWeather (1–5 ordinal). OpenWeather 1–5 is never converted to a fabricated 0–500 value.
- **Precautionary vs. Measured Telemetry Separation (Level 7.0.1 Audit):**
  - Explicitly distinguishes verified real-time telemetry (`guidanceReason: "measured_telemetry"`, `isPrecautionaryGuidance: false`) from precautionary guidance prompted by stale telemetry (`>60m`, `guidanceReason: "stale_telemetry_precaution"`) or missing data (`guidanceReason: "missing_telemetry_precaution"`).
  - Telemetry freshness is strictly bounded: observations older than 60 minutes degrade confidence and trigger precautionary alerts.
- **Statutory Precedence & Emergency Safety:**
  - Operational response tiers are application-defined guidance classifications and do NOT constitute statutory regulatory stages (such as GRAP Stages I–IV) or official emergency declarations.
  - BreatheWiseAI does not issue statutory emergency orders or medical diagnoses. Official government notifications, municipal orders, and statutory directives take absolute precedence. No health guarantees are provided.

### 12.2 Evidence-Based Action Library & Deterministic Planner (`src/lib/community/action-library.ts`, `action-planner.ts`)
- **Action Library Structure:**
  - 17 curated actions evenly distributed across 4 domains: `transportation` (5), `household_energy` (4), `waste_management` (4), and `indoor_air` (4).
  - Realistic participant groups: `individual`, `household`, `rwa`, `educational_institution`, `workplace`, `local_business`.
  - Provenance citations: CEA Version 22.0 (0.675 kg CO₂/kWh direct generation at busbars, net generation basis, excluding T&D losses), ARAI BS-VI transit factors, BEE India AC (24°C default) and BLDC fan standards, DMRC CarbonLite benchmarks, MoEFCC Solid Waste Management Rules, WHO Household Fuel Combustion Guidelines, and ASHRAE 62.1/62.2.
  - Zero fabricated carbon metrics: unmeasured home composting and open-burning vigilance maintain `potentialAvoidedKgCO2ePerUnit: null` with qualitative environmental benefit disclosures.
- **Deterministic Ranking Engine:**
  - Evaluates current response tier, target participant group, action difficulty, and dominant pollutant.
  - Scores actions deterministically, ensuring high-priority emergency actions (e.g. anti-open-burning, indoor filtration, generator curbs) surface first during severe episodes without requiring LLM generation.

### 12.3 Gemini Community Advisor & Anti-Hallucination Guardrails (`src/lib/ai/community-advisor.ts`)
- **Model Resolution:** `gemini-3.8-flash` via official `@google/genai` SDK with OpenAPI schema typing and server-only execution boundary (`import "server-only"`).
- **Anti-Prompt-Injection Defense:** Sanitizes and neutralizes user-supplied community goals or contexts matching known prompt-injection tokens (`ignore previous instructions`, `system prompt`, `override`, `jailbreak`, `pretend to be`, script tags).
- **Anti-Hallucination & Macro-Meteorological Guardrails:**
  - Strictly rejects text asserting that local or community actions will "reduce citywide AQI", "clean Delhi's air", or "guarantee zero pollution".
  - Mandates clear separation: distinguishes local exposure reduction and cumulative greenhouse gas mitigation from uncontrollable regional meteorological inversions.
- **Deterministic Offline Fallback:** If the Gemini API key is missing, network calls fail, or generated text fails guardrails, the service falls back transparently to `generateDeterministicCommunityActionPlan` with 100% feature parity.

### 12.4 Campaign Impact Estimation & Accounting Separation (`src/lib/community/campaign-manager.ts`)
- **In-Memory Persistence Disclosure:** All campaigns and endpoints explicitly disclose that data is retained in server memory only (`IN_MEMORY_PERSISTENCE_DISCLOSURE`) and will not persist across server restarts or multi-instance deployments.
- **Lifecycle Transition Constraints:** Enforces a deterministic finite state machine (`planned` → `ongoing` → `completed` / `cancelled`), rejecting invalid status changes (such as reopening completed or cancelled campaigns).
- **Accounting Boundary Separation:**
  - Subtotals are calculated independently for Scope 1/2 direct operational $\text{CO}_2$ (`potentialOperationalCO2Kg`) and Scope 3 lifecycle packaging $\text{CO}_2\text{e}$ (`potentialLifecycleCO2eKg`).
  - Never conflates direct tailpipe/combustion $\text{CO}_2$ with lifecycle supply chain $\text{CO}_2\text{e}$.
- **Transparent Verification Disclosure:**
  - Explicitly tags all impact metrics with `isIndependentlyVerified: false`.
  - Discloses that participant engagement numbers and emissions calculations represent illustrative engineering models, not certified environmental credits.

### 12.5 API Security & Resiliency
- `POST /api/community/action-plan`: 32 KB payload limit, 20 requests/minute rate limit (`communityActionRateLimiter`), location and telemetry lookup, and no-cache headers.
- `GET | POST | PATCH /api/community/campaigns`: 32 KB payload limit enforced across all methods (including PATCH), 30 requests/minute rate limit (`campaignRateLimiter`), full server-side impact recalculation, lifecycle validation, and persistence disclosures.

---

## 13. Persistent Community Campaign & Participation Intelligence Architecture (Level 8.0)

Level 8.0 upgrades BreatheWiseAI from temporary in-memory coordination into an enterprise-grade, durable relational platform supporting RWAs, schools, workplaces, and local communities with cryptographic authentication, multi-community ownership, structured activities, voluntary participation ledgers, and deterministic analytics.

```
┌────────────────────────────────────────────────────────────────────────┐
│               Community Dashboard (/community-actions)                 │
│  [Persistence Toolbar] [Sub-Tabs: Overview | Activities | Ledger |     │
│   Analytics | Members & Roles]                                         │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTP API Requests
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                       Secure Next.js API Routes                        │
│  • /api/auth/login, /api/auth/me, /api/auth/logout                     │
│  • /api/community/memberships (Owner-only role assignment)             │
│  • /api/community/campaigns (Durable campaign CRUD)                    │
│  • /api/community/campaigns/[id]/activities (Activity management)      │
│  • /api/community/activities/[id] (Lifecycle state machine)            │
│  • /api/community/participation (Voluntary ledger & deduplication)    │
│  • /api/community/participation/[id] (Auditable correction/withdrawal) │
│  • /api/community/analytics/[id] (Deterministic participation metrics) │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        Server-Side Domain Layer                        │
│  • Auth & RBAC Guard: PBKDF2/SHA-256 session tokens, role hierarchy   │
│    (Owner > Organizer > Contributor > Viewer), cross-community barrier  │
│  • Campaign & Activity Repositories: Finite-state lifecycle machines   │
│  • Participation Ledger: Duplicate prevention, auditable corrections   │
│  • Analytics Engine: Unique contributors, completion rate, trends      │
│  • Impact Engine: Strict Scope 1/2 vs 3 separation, unverified flag    │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                      Relational Database Layer                         │
│  • SQLite Engine (WAL Journaling, Foreign Keys, Versioned Migrations)  │
│  • Tables: communities, users, community_memberships, sessions,        │
│    campaigns, activities, participations, audit_logs                   │
│  • Indexes on status, foreign keys, timestamps, and session tokens     │
│  • Atomic transactions for state changes and audit logging             │
└────────────────────────────────────────────────────────────────────────┘
```

### 13.1 Durable Relational Database, Online Backup & Disaster Recovery (`src/lib/db/`)
- **Engine Selection:** Embedded SQLite with Write-Ahead Logging (`PRAGMA journal_mode = WAL;`), full foreign-key constraints (`PRAGMA foreign_keys = ON;`), and connection busy timeout (`PRAGMA busy_timeout = 5000;`). Configurable via `DATABASE_PATH` (defaults to `data/breathewise.db`).
- **Transaction Safety & Retry:** Multi-record mutations utilize `runInTransaction` with `BEGIN IMMEDIATE TRANSACTION` and automatic retry loops (up to 3 attempts with exponential jitter) upon encountering `SQLITE_BUSY`.
- **Concurrency-Safe Online Backup via `VACUUM INTO` (`backupDatabase`):**
  - Uses SQLite's official `VACUUM INTO` statement to generate an atomic, consistent point-in-time snapshot under an internal read lock while concurrent writes continue to WAL.
  - Stages the snapshot in a temporary file, validates database integrity (`PRAGMA integrity_check`) and foreign key consistency (`PRAGMA foreign_key_check`), and atomically promotes it via `fs.renameSync`. Partial files are automatically cleaned up on failure.
- **Disaster Recovery & Restoration (`restoreDatabase`):** Validates snapshot integrity before restoring, gracefully closes connections, clears stale WAL companions, and replaces the database file.
- **Node.js Runtime Enforcement:** Every single API route (all 20 of 20) explicitly declares `export const runtime = "nodejs"` and `export const dynamic = "force-dynamic"`, ensuring zero Edge runtime incompatibility.
- **Versioned Migrations (`src/lib/db/migrations.ts`):** Managed via `schema_migrations` table:
  - Migration 1 (`001_initial_relational_schema`): DDL for `communities`, `users`, `community_memberships`, `sessions`, `campaigns`, `activities`, `participations`, and `audit_logs` with B-tree performance indexes.
  - Migration 2 (`002_seed_demo_communities_and_personas`): Seeds standard NCR communities (Anand Vihar Clean Air Alliance, Central Delhi Eco-Schools Network, Okhla Green Community Collective) and verifiable demo personas with PBKDF2 hashed credentials.
  - Migration 3 (`003_production_security_and_integrity_hardening`): Adds `is_demo` column to `users`, `is_public` column to `campaigns`, and creates atomic partial unique index `idx_participations_daily_unique` on `(activity_id, user_id, contribution_type, substr(created_at, 1, 10))` where `is_correction = 0`.
- **Persistence Across Restarts:** Relational records survive server restarts and redeployments, replacing temporary memory structures while maintaining an explicit fallback indicator (`durable_sqlite` vs `in_memory_demo`).

### 13.2 Cryptographic Authentication, Defense-in-Depth & RBAC (`src/lib/auth/`, `src/lib/security/`)
- **Session Tokens:** 256-bit cryptographically random tokens (`node:crypto.randomBytes(32)`) hashed with SHA-256 before database storage.
- **Session Rotation & Lifecycle:** Logging in immediately invalidates any prior session token associated with client cookies or headers before issuing a fresh token. Server-side session expiration (`expires_at > now`) is strictly enforced.
- **Password Security & ASVS 5.0 Work Factor:** Salted PBKDF2 with HMAC-SHA-256:
  - **600,000 iterations** (OWASP Password Storage Cheat Sheet & ASVS 5.0 benchmarked work factor).
  - **Production Floor Invariant:** `MIN_PRODUCTION_ITERATIONS = 600000` prevents environment variables from silently weakening security in production.
  - 32-byte (256-bit) cryptographically secure salt per user.
  - Self-describing hash format: `pbkdf2:sha256:<iterations>:<hashHex>`.
  - **Transparent Rehash-on-Success Migration:** Automatically rehashes legacy 210,000 and 10,000 iteration hashes to modern 600,000 iteration format upon successful authentication.
  - Timing-safe comparison using `crypto.timingSafeEqual` with buffer length guards.
  - User account enumeration mitigation with dummy PBKDF2 work factor computation when an account is not found.
- **Session Cookies:** HTTP-only, SameSite=Lax, secure cookies (`breathewise_session`) with 24-hour expiration, plus support for `Authorization: Bearer <token>` revocation.
- **Rate Limiting & CSRF Protection:**
  - Token-bucket login rate limiter (`authRateLimiter`) capping authentication attempts to 10 requests per minute per client IP.
  - CSRF origin validation (`validateCsrfOrigin`) verifying `Origin` and `Referer` headers against trusted Host. Prevents Host Header Poisoning by validating against `ALLOWED_HOSTS` and rejecting unwhitelisted `X-Forwarded-Host` unless `TRUST_PROXY=true`.
  - Rejects browser state-changing requests missing both Origin and Referer when session cookie is present in strict/production mode.
- **Production Demo Authentication Isolation:**
  - In production (`NODE_ENV === "production"`), the 1-click persona switcher and default demo credentials (`*@breathewise.demo`) are strictly rejected with 403 Forbidden (`DEMO_MODE_DISABLED` / `DEMO_CREDENTIALS_BLOCKED`) unless explicitly overridden with `ALLOW_DEMO_AUTH="true"`.
- **Role Hierarchy & Least Privilege:**
  - `owner` (Weight 4): Administrative authority (delete campaigns, manage activities, assign/revoke community roles).
  - `organizer` (Weight 3): Operational management (create/update campaigns, schedule activities, record contributions for members).
  - `contributor` (Weight 2): Voluntary member (record own participation, submit auditable corrections).
  - `viewer` (Weight 1): Read-only community member (view campaigns, activities, and deterministic analytics).
- **Community Isolation & Resource-ID Substitution Defense:**
  - Private campaigns, activities, and analytics strictly require authentication and verified community membership (returning 401 UNAUTHORIZED or 403 CROSS_COMMUNITY_DENIED). Public campaigns and activities are accessible for community awareness.
  - State-changing endpoints strictly reject body resource-ID substitutions (mismatched `campaignId`, `activityId`, or `recordId`) with 400 `RESOURCE_ID_MISMATCH`.

### 13.3 Structured Activities & Finite-State Lifecycle (`src/lib/community/activity-repository.ts`)
- **Activity Entity:** Stable ID, parent campaign ID, community action reference (`COMMUNITY_ACTIONS`), title, operational instructions, designated role, start/end dates, target participant count, and resource requirements.
- **Finite-State Machine:** Enforces valid lifecycle transitions (`planned` → `ongoing` → `completed` or `cancelled`). Terminal states (`completed`, `cancelled`) cannot be reopened.
- **Deletion Safeguard:** Activities with existing participation records cannot be deleted (`ACTIVITY_DELETE_FORBIDDEN`), preserving historical audit integrity.

### 13.4 Voluntary Participation Ledger & Privacy Protections (`src/lib/community/participation-repository.ts`)
- **Privacy Protections:** Participation records (`GET /api/community/participation`) are strictly protected:
  - Unauthenticated access is rejected (401 `UNAUTHORIZED`).
  - Community membership is enforced (403 `CROSS_COMMUNITY_DENIED`).
  - Regular contributors and viewers may only view their own contribution history; querying another user's history (`?userId=...`) is restricted to community organizers and owners.
- **Verification Integrity:** Client submissions cannot self-assign `independently_verified`. Clients may only specify `self_reported` or `organizer_recorded`; unauthorized attempts are rejected with 400 `FORGED_VERIFICATION_STATUS`.
- **Concurrency & Duplicate Submission Guard:**
  - Duplicate same-day contributions for the same activity and contribution type are checked inside atomic `BEGIN IMMEDIATE TRANSACTION` blocks.
  - Enforced at the database engine level via SQLite partial unique index `idx_participations_daily_unique`, eliminating concurrent submission race conditions.
- **Auditable Correction Chains:** Rather than overwriting historical records in-place, corrections generate a new record with `is_correction: 1`, `original_record_id` reference, and documented justification notes.
- **Privacy Compliance:** Contributors may withdraw participation records (`DELETE /api/community/participation/[id]`) with auditable redaction.

### 13.5 Deterministic Participation Analytics & Impact Recalculation (`src/lib/community/analytics-engine.ts`)
- **Participation Metrics:** Accurately distinguishes total registered community members from actual unique contributors who performed >=1 action.
- **Activity Progress:** Computes completion rate based on non-cancelled target activities.
- **Participation Trends:** Aggregates contributions by calendar date and action type.
- **Carbon Accounting Boundaries:** Separates Scope 1/2 operational direct combustion $\text{CO}_2$ (tailpipe, grid electricity) from Scope 3 lifecycle packaging $\text{CO}_2\text{e}$ (EPA WARM v15 PET/HDPE). Unverified status (`isIndependentlyVerified: false`) is universally enforced.

---

## 14. Testing Strategy

1. **Unit Testing (`tests/unit/`):**
   - Fast, deterministic tests verifying mathematical models, database persistence across restarts, migrations, authentication sessions, PBKDF2 600,000 work factor, hash migration, concurrency-safe online backup via `VACUUM INTO`, restoration integrity, RBAC authorization, lifecycle state machines, duplicate prevention, Scope 1/2 vs 3 carbon separation, and Level 9.0 deterministic outcome evaluations with strict comparability guardrails.
   - Executed via Vitest with coverage reporting.
   - 524 passing tests across 44 test suites.
2. **Integration Testing (`tests/integration/`):**
   - Validates server route handlers (`/api/auth/*`, `/api/community/*`, `/api/air-quality/*`, `/api/daily-routine`, `/api/indoor-air`, `/api/sustainable-impact`).
   - Verifies 32 KB payload bounds, token-bucket rate limiting, cross-community isolation, role authorization, resource-ID substitution defense, session rotation, and partial failure resilience.
3. **End-to-End Testing (`tests/e2e/`):**
   - Playwright automated browser test suite verifying user journeys, responsive views, navigation transitions, and API health endpoints.

---

## 15. Deployment Architecture & Storage Guarantees

### 15.1 Single-Node Persistent Host vs Multi-Tenant Serverless
- **Single-Node Persistent Deployments (Supported by SQLite):**
  - When hosted on dedicated compute instances, virtual machines (Google Compute Engine, AWS EC2), or container environments with mounted persistent volumes (e.g. Google Cloud Run with Cloud Storage/persistent disk, Docker compose with persistent host volume), the embedded SQLite implementation with Write-Ahead Logging (`WAL`) provides durable, high-performance ACID transactions.
- **Multi-Tenant Serverless Deployments (Limitations & Recommendations):**
  - Serverless platforms with ephemeral filesystems (e.g., standard Vercel Serverless Functions, AWS Lambda without EFS) create new execution environments on demand and discard disk modifications upon teardown. SQLite files stored in `/tmp` or local directories will not persist across cold starts or sync across multiple concurrent lambda instances.
  - For serverless production deployments requiring horizontal scaling across multiple regions or nodes, BreatheWiseAI provides clean abstraction boundaries (`IAirQualityProvider`, repository interfaces) allowing the SQLite repository layer to be swapped for managed distributed relational databases such as PostgreSQL (Neon, Supabase) or distributed LibSQL (Turso).

### 15.2 Quality Baseline & Build Verification
- **Build Pipeline:**
  - `npm run typecheck` (zero TypeScript errors)
  - `npm run lint` (ESLint Next.js core web vitals check)
  - `npm run test` (Vitest unit and integration suites - 524 passing tests across 44 suites)
  - `npm run build` (Next.js optimized standalone production bundle)
- **Environment Management:** Production secrets (`GEMINI_API_KEY`, `OPENWEATHER_API_KEY`, `DATABASE_PATH`, `PBKDF2_ITERATIONS`, `ALLOW_DEMO_AUTH`, `ALLOWED_HOSTS`, `TRUST_PROXY`) injected securely via container environment variables or cloud secret managers.

---

## 16. Level 9.0 Community Intervention Outcome Intelligence Architecture

Level 9.0 transforms BreatheWiseAI from an action tracking platform into an evidence-driven community intervention evaluation system.

### 16.1 Community Intervention Registry
- **Relational Entity:** `community_interventions` table linked to parent campaigns and communities.
- **Intervention Categories (6 categories):**
  1. `low_emission_transportation`
  2. `community_energy_conservation`
  3. `waste_reduction_and_segregation`
  4. `indoor_air_quality_improvement`
  5. `green_space_and_vegetation`
  6. `pollution_awareness_activities`
- **Lifecycle State Machine:** `planned` -> `active` -> `completed` (or `cancelled`).
- **Deletion Safeguard:** Deletion is forbidden (`INTERVENTION_DELETE_FORBIDDEN`) if recorded observations exist, preserving historical audit integrity.

### 16.2 Environmental Observation Registry
- **Relational Entity:** `environmental_observations` table supporting multi-source telemetry.
- **Period Types:** `baseline` (pre-intervention), `during_intervention` (active phase), `post_intervention` (immediate post-phase), and `follow_up` (persistence evaluation).
- **Measurement Scales:** `cpcb_naqi` (0–500), `us_epa_aqi` (0–500), `openweather_index` (ordinal 1–5), `raw_concentration` (µg/m³, ppm).
- **Methodologies:** `regulatory_reference_station` (CAAQMS), `indicative_low_cost_sensor` (optical PM), `numerical_atmospheric_model` (grid reanalysis), `manual_self_reported`.
- **Auditable Correction Chain:** When an observation value is updated, an immutable record is inserted with `is_correction = 1`, `original_record_id` reference, and documented `correction_reason`.

### 16.3 Deterministic Outcome Evaluation Engine (`OutcomeEvaluationEngine`)
The engine enforces 7 strict comparability checks before computing deltas:
1. **Pollutant Matching:** Rejects mixed pollutants (e.g. PM2.5 vs PM10).
2. **Measurement Scale Matching:** Prohibits comparing raw concentrations with ordinal indices or cross-scale index numbers.
3. **Unit Matching:** Rejects unit mismatches (e.g. µg/m³ vs ppm).
4. **Methodology Matching:** Regulatory reference stations cannot be directly evaluated against indicative sensors or numerical atmospheric models.
5. **Geographic Consistency:** Monitoring points must share geographic reference buffers.
6. **Chronological Sequence:** Baseline observations must temporally precede follow-up observations.
7. **Period Validity:** Ensures cohorts contain valid period types.

**Delta Calculations & Scale Guardrails:**
- **OpenWeather Ordinal 1–5 Index:** Strictly evaluated using categorical directional tier shifts. Percentage deltas are prohibited and explicitly set to `null` to avoid mathematical distortion on non-linear ordinal scales.
- **Continuous Physical Scales (µg/m³):** Computes absolute delta and percentage change, applying an application-defined change tolerance band of $\pm 5.0\%$ (`APPLICATION_DEFINED_CHANGE_TOLERANCE_PERCENT = 5.0`). This threshold is an operational descriptive parameter rather than a scientifically proven boundary filtering out meteorological background noise.
- **Evidence Quality Grading:** Graded as `high`, `moderate`, `low`, or `insufficient` based on sample size and methodology.
- **Atmospheric Confounders & Mandatory Non-Causality Disclosure:** Every assessment documents standard confounding factors (nocturnal thermal inversions, seasonal boundary-layer compression, transboundary smoke plumes, traffic diversions, relative humidity hygroscopic growth) and includes an explicit non-causality disclaimer.

### 16.4 Evidence-Based Community Recommendations (`InterventionRecommendationEngine`)
Generates tailored, deterministic guidance:
- Actionable operational recommendations based on evaluation status and intervention category.
- Transparent non-causality advisory notices emphasizing that community actions mitigate localized exposure without claiming citywide airshed reversal.

### 16.5 Database Migration 4 & Relational Schema
- Migration `004_community_interventions_and_outcome_intelligence` provisions:
  - `community_interventions`
  - `environmental_observations`
  - `intervention_outcome_assessments`
  - 10 query optimization indexes (`idx_interventions_campaign`, `idx_interventions_community`, `idx_interventions_status`, `idx_interventions_category`, `idx_observations_intervention`, `idx_observations_community`, `idx_observations_period`, `idx_observations_pollutant`, `idx_assessments_intervention`, `idx_assessments_community`).
- Seeds illustrative demonstration benchmark interventions:
  - `[DEMO BENCHMARK] Winter Night Vigilance & Anti-Open-Burning Patrols` (`comm-anand-vihar`)
  - `[DEMO BENCHMARK] Campus Gate Clean Air Zone & Zero-Idling Enforcement` (`comm-delhi-central`)

---

## 17. Level 9.0.1 — Scientific Integrity, Data Provenance & Evidence Security

Level 9.0.1 executes a rigorous scientific integrity and data provenance audit on the intervention evaluation engine, database schema, and API routes:

1. **Re-classification of ±5% Buffer to `application_defined_change_tolerance`:**
   - Formalized `APPLICATION_DEFINED_CHANGE_TOLERANCE_PERCENT = 5.0` with mandatory `TOLERANCE_INTERPRETATION_DISCLOSURE`.
   - Removed ungrounded claims that a static 5% threshold filters out natural meteorological background noise. In urban airsheds (such as Delhi NCR winter), natural meteorology often induces 20% to 50% variance.
   - Clarified that the ±5% buffer is a descriptive operational heuristic. Original measured values and percentage deltas are preserved.

2. **Sensor Methodology & Single-Cohort Homogeneity:**
   - Enforced single-cohort technology homogeneity in `OutcomeEvaluationEngine.verifyComparability`. Prohibits combining regulatory CAAQMS monitors with low-cost optical sensors in the same cohort mean.
   - Enforces methodology matching between baseline and follow-up cohorts.

3. **Averaging Period Incompatibility:**
   - Prohibits comparing telemetry with diverging averaging intervals (e.g. 1-hour average vs 24-hour average).
   - Prohibits combining mixed averaging periods within a single cohort. Returns `isComparable: false` with explicit mismatch explanations.

4. **Telemetry Validity & Duplicate Defense:**
   - Checks that all telemetry values are finite, non-negative numbers.
   - INSTITUTES duplicate telemetry defense: detects multiple observations sharing the identical timestamp, provider, and location within a cohort, flagging them to prevent duplicate weight distortion.

5. **Sample Sufficiency & Non-Parametric Disclosures:**
   - Explicitly classifies unequal sample cohorts as `"Unpaired Independent Cohort Mean Comparison (baseline: N=..., follow-up: N=...)"`.
   - Restricts evidence quality to `low` when baseline or follow-up count $< 2$.
   - Includes `statisticalInterpretation` disclosing that comparisons are descriptive cohort contrasts and observational telemetry does not satisfy parametric independence assumptions; no causal confidence intervals or statistical significance are claimed.

6. **OpenWeather Ordinal Index Invariant Protection:**
   - Verified all 25 transitions (1..5 $\to$ 1..5) with `percentageChange === null`.
   - Enforces categorical directional classification without converting ordinal tiers into continuous numbers or CPCB/EPA AQI points.

7. **Seeded Benchmark Data Provenance:**
   - Marked seeded benchmark records explicitly as demo records (`is_demo = 1`, `[DEMO BENCHMARK]` title prefix, `[ILLUSTRATIVE DEMO BENCHMARK]` description prefix, and `[DEMO BENCHMARK]` source attribution).
   - Prevents demo data from appearing as verified regulatory interventions.

8. **API Security & RBAC Integrity:**
   - Prohibits client forging of `independently_verified` status with 400 `FORGED_VERIFICATION_STATUS`.
   - Enforces campaign-community integrity during intervention creation with 400 `RESOURCE_ID_MISMATCH`.
   - Enforces path-body intervention ID matching with 400 `RESOURCE_ID_MISMATCH`.
   - Migration 5 (`005_evidence_integrity_and_demo_tagging`) upgrades existing schemas idempotently.

---

## 18. Level 9.0.2 — Final Outcome Integrity & Release Verification

Level 9.0.2 delivers final outcome evaluation integrity verification and targeted remediation across measurement comparability, telemetry validation, and duplicate detection:

### 18.1 Cross-Period Measurement Compatibility (`OutcomeEvaluationEngine.verifyComparability`)
1. **Cross-Technology Incompatibility Enforcement:**
   - Prohibits comparing baseline regulatory CAAQMS monitors with follow-up low-cost optical sensors or numerical atmospheric models (returns `isComparable: false` with `non_comparable` status), even if cohorts are individually homogeneous.
2. **Calibration-State Provenance Guardrails:**
   - Added `calibrationState` tracking across schema, database migrations (`006_observation_calibration_state`), repository layer, and evaluation engine.
   - Automatically infers default calibration states when omitted (`regulatory_certified` for CAAQMS, `uncalibrated_indicative` for low-cost optical sensors, `model_calibrated` for numerical atmospheric models).
   - Prohibits cross-period comparisons across diverging calibration states (e.g. `co_located_calibrated` vs `uncalibrated`, or `regulatory_certified` vs `uncalibrated_indicative`).
   - Rejects cohorts containing mixed calibration states internally.
3. **Data Freshness Guardrails:**
   - Rejects cohorts containing stale or expired telemetry (`dataFreshness === "stale"`), enforcing that only fresh or verified historical telemetry is used for outcome evaluations.
4. **Scale and Unit Invariants:**
   - Enforces single-cohort homogeneity and cross-cohort matching across measurement scales (`raw_concentration`, `cpcb_naqi`, `us_epa_aqi`, `openweather_index`) and concentration units (`µg/m³`, `ppm`, `ppb`, etc.).
5. **Geographic Consistency:**
   - Enforces single monitoring reference locations per cohort and rejects evaluations where baseline and follow-up observations were recorded at disparate monitoring sites.
6. **Chronological Precedence:**
   - Enforces strict chronological sequence (baseline observation timestamps strictly precede follow-up timestamps).

### 18.2 Duplicate Observation Integrity
1. **Granular Multi-Dimensional Uniqueness Key:**
   - Upgraded duplicate detection from simple `timestamp|provider|location` to:
     `${obs.observationTimestamp}|${provider}|${geo}|${pollutant}|${interval}`
2. **Multi-Pollutant Station Support:**
   - Verified that legitimate observations of distinct pollutants (e.g. PM2.5 and PM10) recorded by the same station at the same timestamp and location are NOT incorrectly flagged as duplicates.
3. **Multi-Averaging Interval Support:**
   - Verified that distinct averaging intervals (e.g. 1-hour vs 24-hour) at the same timestamp are distinguished and not incorrectly rejected as duplicates.
4. **True Duplicate Defense:**
   - Strictly detects and rejects actual duplicate records sharing identical timestamp, provider, location, pollutant, and averaging interval.

### 18.3 Release Verification & Quality Baseline
- **Unit & Integration Tests:** 557 tests passing across 45 suites with zero failures (12 new tests in Level 9.0.2).
- **TypeScript:** Strict mode enabled, zero type errors.
- **ESLint:** Zero warnings or errors.
- **Next.js Production Build:** 100% clean compilation and static page generation.

---

## 19. Level 10.0 — Predictive Air Quality & Risk Intelligence Subsystem

Level 10.0 establishes a production-oriented, scientifically honest, and transparent Predictive Air Quality & Risk Intelligence subsystem that extends BreatheWiseAI. It analyzes available historical and recent air-quality observations, identifies pollutant trends, estimates potential near-term changes where sufficient evidence exists, evaluates uncertainty, and generates evidence-backed preparedness recommendations.

### 19.1 Subsystem Overview & Architectural Principles
The subsystem operates under strict scientific integrity, data provenance, and transparency guardrails:
1. **Explicit Observational Eligibility:** Projections and trend classifications require a minimum of 3 valid, chronological observations spanning at least 2 hours. Telemetry older than 24 hours is rejected as stale (`insufficient_data`).
2. **Cohort Homogeneity & Single-Location Consistency:** Evaluates observations from a single geographic monitoring location, requiring uniform technology and calibration states. Mixing disparate measurement standards or instruments within a forecasting cohort is strictly prohibited.
3. **Deterministic Physical Forecasting:** Near-term projections (6h, 12h, 24h) use a recency-weighted linear slope model with progressive physical damping factors (85% at 6h, 70% at 12h, 50% at 24h) and a strict non-negative concentration floor ($x \ge 0$).
4. **Transparent Uncertainty & Non-Probabilistic Classification:** Rejects uncalibrated pseudo-precision (e.g. false "95% confidence intervals" or manufactured p-values on sparse telemetry). Confidence is classified categorically (`high`, `moderate`, `low`, `insufficient_evidence`) based on sample density, time span, volatility, and sensor provenance.
5. **Contextual Weather Integration Without Silent Confidence Upgrades:** Evaluates atmospheric dispersion conditions (wind, temperature, humidity, precipitation) as interpretive context without silently promoting statistical confidence.
6. **Non-Emergency Precautionary Disclosures:** All risk evaluations and recommendations feature mandatory statutory disclaimers clarifying that guidance is application-defined preparedness advice and does not supersede official government emergency alerts or regulatory health directives.

```
       ┌────────────────────────────────────────────────────────┐
       │             Recent & Historical Observations           │
       │         (CAAQMS / Optical / Numerical Estimates)       │
       └───────────────────────────┬────────────────────────────┘
                                   │
                                   ▼
       ┌────────────────────────────────────────────────────────┐
       │         Cohort Homogeneity & Eligibility Verification  │
       │    (Single location, matching tech, span >= 2h, N >= 3)│
       └───────────────────────────┬────────────────────────────┘
                                   │
                                   ▼
       ┌────────────────────────────────────────────────────────┐
       │        Trend Analysis Engine (Recency-Weighted Slope)  │
       │    (Increasing / Decreasing / Stable / Volatile / Low) │
       └───────────────────────────┬────────────────────────────┘
                                   │
               ┌───────────────────┴───────────────────┐
               ▼                                       ▼
┌─────────────────────────────┐         ┌─────────────────────────────┐
│  Weather Influence Analyzer │         │ Predictive Forecast Engine  │
│ • Stagnation / Inversion    │         │ • Damped Recency Extrapol.  │
│ • Dispersion Potential      │         │ • Zero Floor Enforcement    │
│ • Non-Causal Context        │         │ • Multi-Horizon (6/12/24h)  │
└──────────────┬──────────────┘         └──────────────┬──────────────┘
               │                                       │
               └───────────────────┬───────────────────┘
                                   ▼
       ┌────────────────────────────────────────────────────────┐
       │  Predictive Risk Engine & Uncertainty Classification   │
       │   (Risk: Low / Mod / High / Critical / Indeterminate)  │
       │   (Deterioration: Unlikely / Possible / Likely / Immin)│
       └───────────────────────────┬────────────────────────────┘
                                   │
                                   ▼
       ┌────────────────────────────────────────────────────────┐
       │          Predictive Recommendations Engine             │
       │ • Routine Adjustment       • Indoor Air Safeguards     │
       │ • Community Vigilance      • Sensitive Group Precaution│
       └────────────────────────────────────────────────────────┘
```

### 19.2 Trend Analysis Engine (`TrendAnalysisEngine`)
- **Linear Regression with Recency Decay:** Calculates regression slope where observations closer to the current timestamp receive exponential weighting ($w_i = e^{-\lambda (t_{latest} - t_i)}$).
- **Stability Band:** Concentration shifts within $\pm 5.0\%$ of the latest observed value are categorized as `stable` (application-defined change tolerance).
- **Volatility Threshold:** If the coefficient of variation ($CV = \sigma / \mu$) exceeds 35% with directional reversals, the trend is classified as `volatile` with widened uncertainty intervals.
- **Negative & Non-Finite Filtering:** Discards invalid telemetry before regression modeling.

### 19.3 Predictive Intelligence Engine (`PredictiveIntelligenceEngine`)
- **Multi-Horizon Projections:** Generates forecasts for standard horizons: `6h` (6 hours), `12h` (12 hours), and `24h` (24 hours).
- **Damping Factors:** Extrapolating linear trends indefinitely violates atmospheric physics. Damping factors regress the projected rate of change toward baseline:
  - 6-hour horizon: $\Delta_{6h} = \text{slope} \times 6 \times 0.85$
  - 12-hour horizon: $\Delta_{12h} = \text{slope} \times 12 \times 0.70$
  - 24-hour horizon: $\Delta_{24h} = \text{slope} \times 24 \times 0.50$
- **Physical Floor:** $\text{predictedValue} = \max(0, \text{latestValue} + \Delta_{\text{horizon}})$.
- **Temporal Gaps:** Detects gaps between consecutive observations exceeding 6 hours, downgrading confidence or flagging data insufficiency.

### 19.4 Weather Influence Analyzer (`WeatherInfluenceAnalyzer`)
- **Dispersion & Accumulation Synthesis:**
  - Low wind speed ($< 2.0\text{ m/s}$) + low temperature ($< 15^\circ\text{C}$) $\to$ High risk of winter thermal inversion and localized particulate trapping (`high` accumulation potential).
  - High wind speed ($> 5.0\text{ m/s}$) $\to$ Active ventilation and dispersion (`high` dispersion potential).
  - Precipitation $\to$ Wet scavenging and particulate washout.
- **Strict Non-Causality Rule:** Evaluates weather purely as contextual background; explicitly states that meteorological correlation does not prove causation, and prohibits upgrading forecast confidence based solely on weather data.

### 19.5 Predictive Risk Engine (`PredictiveRiskEngine`)
- **Absolute Exposure Tiering:** Evaluates current and predicted concentrations against EPA/CPCB health benchmarks (`low`, `moderate`, `high`, `critical`, `indeterminate`).
- **Potential Deterioration Risk:** Synthesizes baseline exposure with projected trends:
  - High current baseline + increasing trend $\to$ `imminent` deterioration risk.
  - Moderate baseline + increasing trend $\to$ `likely` deterioration risk.
  - Volatile conditions with high variance $\to$ `possible` deterioration risk.
  - Stable or improving conditions $\to$ `unlikely` deterioration risk.
- **Statutory Precedence Disclosure:** Mandatory advisory notice that predictions are advisory planning indicators and official government emergency notifications take absolute precedence.

### 19.6 Actionable Recommendations (`PredictiveRecommendationsEngine`)
Generates 4 distinct, deterministic guidance categories:
1. `routine_adjustment`: Commute rescheduling, outdoor sports avoidance, and transit timing.
2. `indoor_air_safeguard`: Purifier operation scheduling, pre-filtration checks, and ventilation window management.
3. `community_vigilance`: Anti-open-burning monitoring, school gate no-idling enforcement, and construction dust checks.
4. `sensitive_group_precaution`: Pediatric, elderly, and respiratory precautions with HEPA sanctuary recommendations.

### 19.7 Persistence Architecture & Database Migration 7
- **Migration 7 (`007_predictive_air_quality_intelligence`):**
  - Table `predictive_forecasts`: Stores generated forecasts, input snapshots, damping factors, projected ranges, and confidence ratings.
  - Table `predictive_risk_assessments`: Stores paired risk evaluations, potential deterioration risks, weather snapshots, and recommendation lists.
  - 5 query optimization indexes: `idx_forecasts_location`, `idx_forecasts_horizon`, `idx_forecasts_created`, `idx_risk_assessments_location`, `idx_risk_assessments_level`.
  - Dedicated seed intervention `intv-predictive-monitoring`: Provides 24 hours of sequential hourly PM2.5 telemetry for Anand Vihar without contaminating Level 9 intervention outcome timelines.

### 19.8 API Endpoints & Route Contracts
All 6 endpoints enforce Node.js runtime (`export const runtime = "nodejs"`), dynamic rendering (`export const dynamic = "force-dynamic"`), token-bucket rate limiting (30 req/min), 32KB payload validation, and CSRF origin verification on POST:
1. `POST /api/predictive/forecasts`: Generates and persists deterministic forecasts and risk assessments.
2. `GET /api/predictive/forecasts`: Queries recent forecasts by location and horizon with staleness disclosures.
3. `GET /api/predictive/history`: Queries historical forecast and risk evaluations with immutable snapshots.
4. `GET /api/predictive/trends`: Evaluates trend analysis and returns observation time-series.
5. `GET /api/predictive/risk-assessments`: Queries active risk assessments by location and risk level.
6. `GET /api/predictive/recommendations`: Generates real-time preparedness recommendations based on current and projected conditions.
7. `GET /api/predictive/backtest`: Executes retrospective backtesting on historical observation windows without future-data leakage.

### 19.9 Predictive Intelligence Dashboard (`/predictive-intelligence`)
Interactive Next.js App Router client dashboard at `src/app/predictive-intelligence/page.tsx` featuring:
- Location and time-horizon selectors (6h, 12h, 24h).
- Recharts ComposedChart visually distinguishing historical observations (solid emerald line and points) from projected values (dashed amber/rose line and distinct marker).
- Multi-horizon forecast summary cards with damping factor and uncertainty disclosure.
- Contextual weather influence card detailing dispersion potential and thermal inversion risk.
- Risk intelligence badge matrix displaying current severity and potential deterioration risk.
- 4-category actionable preparedness recommendations grid with priority badges.
- Historical prediction audit log table verifying reproducible data provenance.

---

## 20. Level 10.0.1 — Predictive Scientific Integrity, Forecast Validation & Risk Classification Audit

Level 10.0.1 conducts a strict scientific integrity, environmental benchmark, uncertainty, and retrospective validation audit of the Predictive Air Quality & Risk Intelligence subsystem:

### 20.1 Correct CPCB PM2.5 Classification & Decimal Boundaries
- **CPCB 2014 6-Tier Sub-Index Breakpoints (`classifyCPCBPM25Concentration`):**
  - `0.0 – 30.0 µg/m³`: **Good** (Sub-index 0–50)
  - `30.1 – 60.0 µg/m³`: **Satisfactory** (Sub-index 51–100)
  - `60.1 – 90.0 µg/m³`: **Moderate** (Sub-index 101–200)
  - `90.1 – 120.0 µg/m³`: **Poor** (Sub-index 201–300)
  - `120.1 – 250.0 µg/m³`: **Very Poor** (Sub-index 301–400)
  - `Above 250.0 µg/m³`: **Severe** (Sub-index 401–500+)
- **Decimal Boundary Testing:** Verified that all decimal transitions immediately below, at, and above breakpoints (e.g. 30.0 vs 30.1, 60.0 vs 60.1, 90.0 vs 90.1, 120.0 vs 120.1, 250.0 vs 250.1) categorize accurately.
- **Single-Pollutant Sub-Index vs Composite AQI Mandate:**
  - Enforces the statutory rule that evaluating PM2.5 alone provides a pollutant sub-index or concentration category, NOT the complete official composite CPCB AQI.
  - Implements `validateOfficialCPCBCompositeEligibility`: An official CPCB AQI requires monitoring of at least 3 criteria pollutants, at least one of which MUST be PM2.5 or PM10. If fewer than 3 pollutants are monitored, composite AQI reporting is withheld and output is explicitly designated as a single-pollutant sub-index.
- **US EPA 40 CFR Part 58 Separation:**
  - Implements `classifyUSEPAPM25Concentration` with distinct US EPA 2018 breakpoints (Good: 0–12.0, Moderate: 12.1–35.4, Unhealthy for Sensitive: 35.5–55.4, Unhealthy: 55.5–150.4, Very Unhealthy: 150.5–250.4, Hazardous: >250.4 µg/m³).
  - Preserves authoritative source and document citations for every benchmark.

### 20.2 Damping Model Audit & Sensitivity Evaluation
- **Classification as Heuristic Parameters:** Horizon damping factors (85% at 6h, 70% at 12h, 50% at 24h) are formally designated as `application_defined_heuristic_parameter` entries.
- **Removal of Unsupported Claims:** Removed claims that damping factors enforce atmospheric physics or conservation of mass. Damping exists solely as an empirical heuristic to attenuate linear extrapolation divergence over multi-hour horizons.
- **Damping Sensitivity Analysis (`TrendAnalysisEngine.evaluateDampingSensitivity`):**
  - Evaluates projected outcomes across alternative damping settings (100% un-damped, 85%, 70%, 50%, 30%) to ensure total transparency.
- **Insufficient Evidence Handling:** If observational criteria are not satisfied ($N < 4$ or span $< 3$h or stale telemetry), forecasts are strictly suppressed (`isEligible: false`, `predictedValue: null`, `confidenceClassification: "insufficient_evidence"`).

### 20.3 Uncertainty Range Integrity & Volatility Monotonicity
- **Illustrative Model-Based Designation (`IllustrativeUncertaintyRange`):**
  - Outputs are explicitly marked `isCalibrated: false` and `calibrationStatus: "uncalibrated_heuristic"`.
  - Discloses that bounds are NOT calibrated prediction intervals and do not imply 90% or 95% coverage probabilities.
- **Volatility & Horizon Monotonicity:**
  - Half-width formula: $\text{halfWidth} = \max\left(\text{floor}, \sigma \cdot \sqrt{h / 6} \cdot (1 + CV)\right)$.
  - Guaranteed that range width strictly increases as volatility ($CV$ or $\sigma$) increases, never shrinking misleadingly.
  - Non-negative concentration floor ($rangeMin \ge 0$) protects zero and near-zero concentrations safely.

### 20.4 Weather Classification Correction & Vertical Sounding Requirement
- **Inversion Confirmation Guardrail:**
  - Low wind speed and cool temperature alone are classified strictly as `stagnationPotential: "high"` and `stabilityClassification: "stable"`.
  - Unless verified vertical atmospheric temperature sounding evidence (e.g. radiosonde lapse rate $\frac{dT}{dz} > 0$) is available, thermal inversion is designated as `inversionEvidenceStatus: "unconfirmed_risk_only"`.
  - Precipitation is classified as contextual wet-scavenging potential, NOT guaranteed pollutant removal.
  - Meteorological conditions NEVER silently upgrade forecast confidence.

### 20.5 Historical Forecast Backtesting Framework (`HistoricalBacktestingEngine`)
- **Zero Future-Data Leakage:** Reconstructs historical forecast windows by strictly filtering observations with timestamp $\le T_{\text{eval}}$.
- **Target Horizon Pairing:** Evaluates projected values against actual historical observations recorded at $T_{\text{eval}} + h$ within an allowable $\pm 45$-minute tolerance window.
- **Sample Accounting:** Transparently accounts for total evaluation windows, eligible forecast runs, paired evaluations, missing target observations, and excluded samples.
- **MAE & RMSE Thresholds:** Reports Mean Absolute Error and Root Mean Square Error ONLY when paired sample count $N \ge 3$. If $N < 3$, metrics are withheld with explicit insufficient validation data disclosures.
- **API Integration:** Exposed via `GET /api/predictive/backtest`.

---

## 21. Level 10.0.2 — Forecast Validation, Averaging-Period Integrity & Final Scientific Verification

Level 10.0.2 resolves remaining environmental benchmark, averaging-period, retrospective validation, and Git verification gaps:

### 21.1 Correct US EPA 2018 PM2.5 Breakpoints (7 Distinct Bands)
- **Authoritative Standard:** 40 CFR Part 58, Appendix G, Table 2 (2018 TAD EPA-454/B-18-007). Does not mix with 2024 revisions to the annual primary standard.
- **Complete 7-Tier AQI Structure:**
  - `Band 1 (0.0 – 12.0 µg/m³)`: **Good** (AQI 0–50)
  - `Band 2 (12.1 – 35.4 µg/m³)`: **Moderate** (AQI 51–100)
  - `Band 3 (35.5 – 55.4 µg/m³)`: **Unhealthy for Sensitive Groups** (AQI 101–150)
  - `Band 4 (55.5 – 150.4 µg/m³)`: **Unhealthy** (AQI 151–200)
  - `Band 5 (150.5 – 250.4 µg/m³)`: **Very Unhealthy** (AQI 201–300)
  - `Band 6 (250.5 – 350.4 µg/m³)`: **Hazardous (AQI 301–400)** (tier_1_301_400)
  - `Band 7 (350.5 – 500.4 µg/m³)`: **Hazardous (AQI 401–500)** (tier_2_401_500)
  - `Beyond (Above 500.4 µg/m³)`: **Hazardous (Beyond AQI 500)**
- **Decimal Boundary Transitions:** Verified all decimal boundaries (12.0 vs 12.1, 35.4 vs 35.5, 55.4 vs 55.5, 150.4 vs 150.5, 250.4 vs 250.5, 350.4 vs 350.5, 500.4 vs 500.5).

### 21.2 CPCB Averaging-Period Integrity & Completeness Safeguards
- **Mandatory 24-Hour Averaging Standard:** CPCB NAQI concentration breakpoints apply exclusively to 24-hour average concentrations.
- **Short-Term Telemetry Ineligibility:** Point estimates or short-term multi-hour (<24h) projections are classified with `cpcbEligibilityStatus: "ineligible_short_term_projection"`.
- **75% Data Completeness Rule:** A 24-hour average requires at least 18 hourly observations out of 24 (75% coverage). If $N < 18$, the average is marked `ineligible_insufficient_coverage`.
- **No Data Fabrication:** Missing hourly telemetry is NEVER fabricated or interpolated.
- **Observed vs Projected 24-Hour Averages:**
  - `computeObserved24HourAverage`: Evaluates historical 24-hour window completeness and arithmetic mean.
  - `computeProjected24HourAverage`: Computes time-integrated mean of deterministic damped trajectory only when the horizon covers 24 hours. Shorter horizons (6h, 12h) are designated ineligible.

### 21.3 Multi-Tier Retrospective Validation Status Framework
- **Walk-Forward Rolling-Origin Evaluation:** Monotonically advances evaluation origin $T_{\text{eval}}$ without future-data leakage or duplicate windows.
- **Cohort Homogeneity Invariants:** Rejects cohorts mixing disparate stations, pollutants, units, or averaging periods.
- **Configurable Cadence Matching Tolerance:** Uses $\pm 45$ min (75% of 1-hour cadence) by default, capturing sensor reporting jitter while preventing overlapping adjacent hourly bins.
- **4 Distinct Validation Statuses:**
  1. `insufficient_validation_data` ($N < 3$): MAE, RMSE, and MBE are strictly withheld.
  2. `exploratory_metrics` ($3 \le N < 12$): Arithmetic metrics calculated; flagged as exploratory with uncertified forecast skill.
  3. `validation_data_available` ($12 \le N < 24$): Multi-window operational error characteristics.
  4. `performance_evaluated` ($N \ge 24$): Comprehensive sample depth across rolling-origin diurnal cycles.
- **Sample Accounting:** Discloses total windows, eligible runs, paired evaluations, missing target observations, and excluded samples.

---

## 22. Level 10.0.3 — Final Predictive Release Certification & Regulatory Classification Integrity

Level 10.0.3 certifies the predictive subsystem for final release with rigorous regulatory alignment, one-to-one target matching, persistence baseline benchmarking, and strict non-certification disclosures:

### 22.1 CPCB Regulatory Completeness Correction
- **CPCB Statutory Standard (16 Hours):** Conforms strictly to CPCB's published NAQI methodology (`https://airquality.cpcb.gov.in/ccr_docs/How_AQI_Calculated.pdf`), which requires a statutory minimum of 16 valid hourly observations for individual pollutant sub-index calculation.
- **BreatheWiseAI Conservative Quality-Control Threshold (18 Hours):** Retains a stricter 18-hour (75% coverage) application completeness threshold for certified reporting, clearly distinguishing:
  1. CPCB statutory minimum (16 hours).
  2. BreatheWiseAI conservative quality-control threshold (18 hours).
  3. Separate 3-pollutant composite AQI requirement (monitoring of $\ge 3$ criteria pollutants including PM2.5 or PM10).
- **Explicit Accounting Metadata:** Exposes `cpcbMinimumObservations: 16`, `applicationMinimumObservations: 18`, `observedObservationCount`, `isCpcbMinimumDataRequirementSatisfied`, and `isApplicationCompletenessRequirementSatisfied`.
- **Deduplication & Missing Data Policy:** De-duplicates telemetry sharing identical timestamps, excludes out-of-window and invalid values, and strictly prohibits fabricating, interpolating, or imputing missing hours.

### 22.2 Strict Observed vs Projected Classification Separation
- **Observed 24-Hour Average:** Evaluated exclusively on genuine historical observations with timestamp boundary validation and data completeness checks (`regulatoryClassificationStatus: "official_cpcb_subindex_eligible"`).
- **Projected 24-Hour Average:** Identified as model-derived; preserves projection horizon and model provenance (`averagingPeriodType: "projected_24h_average"`).
- **Non-Regulatory Projections:** Projections can NEVER acquire official CPCB sub-index eligibility (`isOfficialCPCBSubIndexEligible: false`). Comparisons against CPCB breakpoints are labeled `cpcbEligibilityStatus: "illustrative_benchmark_comparison"`.
- **Mutually Exclusive Status Hierarchy:** Guarantees machine-readable separation across `observed_24h_average`, `projected_24h_average`, `official_cpcb_subindex_eligible`, `ineligible_short_term_projection`, `ineligible_insufficient_coverage`, and `illustrative_benchmark_comparison`.

### 22.3 Deterministic One-to-One Target Matching
- **Double-Counting Elimination:** In rolling-origin backtesting, candidate observations within cadence tolerance ($\pm 45$ min) are matched using nearest temporal distance with deterministic tie-breaking on earliest timestamp.
- **Unique Assignment Invariant:** Once an observation is claimed by an evaluation target window, it is recorded in `matchedObservationIds` and cannot be claimed by any other target window, preventing overlapping tolerance windows from artificially inflating paired sample counts.

### 22.4 Persistence Baseline Benchmark Comparison
- **Benchmark Evaluation:** Compares the deterministic trend model against the persistence baseline ($y_{t+h} = y_t$) over the exact same target windows and matching tolerance.
- **Skill Score & Error Metrics:** Reports `persistenceMAE`, `persistenceRMSE`, `modelVsPersistence` (`outperforms_persistence`, `underperforms_persistence`, `comparable_to_persistence`), and relative forecast skill score percentage.

### 22.5 Non-Certification & Sample-Depth Disclosures
- **Application Sample-Depth Category:** `performance_evaluated` ($N \ge 24$) indicates only that the application-defined sample-depth threshold has been met.
- **Strict Non-Certification Language:** Prominently discloses on API routes, reports, and UI dashboards that $N \ge 24$ does NOT imply proven forecasting skill, statistical significance, operational reliability, certified forecast accuracy, or guaranteed future performance.







