# BreatheWiseAI

> **Breathe smarter. Live cleaner.**

[![Challenge](https://img.shields.io/badge/Google%20Prompt%20Wars-Challenge%206-emerald.svg)](https://hackathon.google)
[![Architecture](https://img.shields.io/badge/Architecture-Level%200%20Foundation-forest.svg)]()
[![License](https://img.shields.io/badge/License-MIT-blue.svg)]()

---

## 1. Project Overview & Problem Statement

### The Problem
During severe winter smog seasons, urban communities suffer from lethal spikes in particulate matter (PM2.5, PM10) caused by thermal inversions, biomass burning, and vehicle emissions. Existing air quality applications merely report static numbers, leaving users unaware of:
- When smog concentrates throughout the day (morning/evening inversion peaks).
- How to adjust daily routines (commuting, schooling, workouts) to minimize exposure.
- How to schedule indoor air purifiers and ventilation for maximum health and energy efficiency.
- How individual and collective transit shifts can tangibly reduce urban emissions.

### The Solution: BreatheWiseAI
**BreatheWiseAI** is a GenAI-powered platform designed to provide actionable, location-specific guidance to families and communities. It synthesizes real-time and forecasted air quality telemetry with Google Gemini's reasoning capabilities to suggest low-emission routines, indoor air improvements, and sustainable alternatives—with empirical quantification of personal health and environmental impact.

---

## 2. Technology Stack

- **Framework:** Next.js 14 (App Router)
- **Language:** TypeScript (Strict Mode enabled)
- **Styling:** Tailwind CSS with custom environmental brand tokens
- **UI Components:** shadcn/ui primitives with Radix Slot & Lucide icons
- **GenAI Engine:** Official Google GenAI SDK (`@google/genai`)
- **Data Validation:** Zod runtime validation
- **Visualization:** Recharts (telemetry trends) & Leaflet / OpenStreetMap (geospatial air maps)
- **Testing:** Vitest (Unit & Integration) + Playwright (End-to-End)

---

## 3. Directory Architecture

```
breathewise-ai/
├── docs/
│   ├── ARCHITECTURE.md          # Comprehensive architectural specification
│   └── DESIGN_SYSTEM.md         # Design tokens, palette & UI conventions
├── public/                      # Static assets and icons
├── src/
│   ├── app/                     # Next.js App Router
│   │   ├── api/health/          # Health check endpoint
│   │   ├── assistant/           # GenAI assistant module
│   │   ├── daily-routine/       # Low-emission routine optimizer
│   │   ├── dashboard/           # Air quality intelligence dashboard
│   │   ├── indoor-air/          # Indoor air quality & purifier scheduling
│   │   ├── settings/            # User preferences & health sensitivity
│   │   ├── sustainable-impact/  # Quantified emission savings ledger
│   │   ├── globals.css          # Tailwind custom variables & theme
│   │   ├── layout.tsx           # Global root layout
│   │   └── page.tsx             # Main portal page
│   ├── components/
│   │   ├── air-quality/         # AQI badges and pollutant widgets
│   │   ├── assistant/           # AI conversational shells
│   │   ├── dashboard/           # Dashboard shells and telemetry panels
│   │   ├── indoor-air/          # Ventilation window and purifier shells
│   │   ├── layout/              # Navbar, Sidebar, and Header components
│   │   ├── routine/             # Routine schedule shells
│   │   ├── sustainable-impact/  # Carbon and exposure reduction shells
│   │   └── ui/                  # shadcn/ui primitives (Button, Card, Badge)
│   ├── config/
│   │   ├── design-tokens.ts     # Forest green, mint, charcoal tokens
│   │   └── site.ts              # Site metadata and navigation
│   ├── hooks/
│   │   ├── use-air-quality.ts   # Air quality query hook foundation
│   │   └── use-mobile.ts        # Responsive breakpoint detector
│   ├── lib/
│   │   ├── ai/                  # Gemini client setup & system prompts
│   │   ├── aq/                  # Provider interface & EPA AQI calculator
│   │   ├── calculations/        # Avoided emissions & routine score models
│   │   ├── utils.ts             # Tailwind class merger (cn)
│   │   └── validation/          # Zod input and AQI validation schemas
│   └── types/                   # TypeScript interfaces (aqi, routine, etc.)
├── tests/
│   ├── unit/                    # Vitest math and calculation tests
│   ├── integration/             # Vitest provider contract tests
│   └── e2e/                     # Playwright smoke and journey tests
├── .env.example                 # Sanitized environment variable template
├── components.json              # shadcn/ui configuration
├── next.config.mjs              # Next.js configuration
├── package.json                 # Dependencies and npm scripts
├── playwright.config.ts         # Playwright test harness
├── tailwind.config.ts           # Tailwind configuration
├── tsconfig.json                # TypeScript strict configuration
└── vitest.config.ts             # Vitest configuration
```

---

## 4. Planned Application Modules

1. **Air Quality & Smog Intelligence Dashboard (`/dashboard`)**: Real-time multi-pollutant levels, diurnal exposure curves, and Leaflet pollution mapping.
2. **BreatheWise GenAI Assistant (`/assistant`)**: Context-aware conversational smog navigator powered by Google Gemini.
3. **Daily Routine & Commute Optimizer (`/daily-routine`)**: Schedule adjustments to avoid inversion spikes and adopt low-emission transit.
4. **Indoor Air & Purifier Scheduling (`/indoor-air`)**: Smart HEPA runtimes and clean air ventilation window alerts.
5. **Sustainable Impact & Emissions Ledger (`/sustainable-impact`)**: Empirical tracking of avoided grams of CO2 and reduced PM2.5 inhalation.
6. **Community Air Quality Intelligence Foundation (`/community-insights`)**: Multi-neighborhood observation explorer, deterministic pollutant comparison engine, data provenance disclosure, and interactive Leaflet map foundation.
7. **User Preferences & Health Profile (`/settings`)**: Health condition profiles (e.g. pediatric, asthma) for tailored alerts.

---

## 5. Security & Secret Isolation Principles

- **Zero Secret Exposure to Client Bundles:** All Gemini and AQI provider API keys reside strictly on the server. No secret variables are ever prefixed with `NEXT_PUBLIC_`.
- **Runtime Client Guard:** `src/lib/ai/gemini-client.ts` enforces server-only execution, actively throwing an error if invoked in browser contexts.
- **Git Protection:** `.gitignore` excludes all `.env`, `.env.local`, and credential files.
- **Schema Validation:** Every API boundary validates inputs with Zod schemas to prevent payload tampering.

---

## 6. Live Air Quality Ingestion Architecture (Level 1 Implementation)

The system communicates with upstream providers exclusively through the server-side `IAirQualityProvider` contract implemented by `OpenWeatherProvider` (`src/lib/aq/providers/openweather-provider.ts`).

### 6.1 Server-Side API Endpoints

#### 1. Current Air Quality
`GET /api/air-quality/current?lat=28.6139&lon=77.2090`
- **Query Parameters:** `lat` (latitude, -90 to 90), `lon` (longitude, -180 to 180).
- **Validation:** Enforced via Zod (`AirQualityQuerySchema`).
- **Cache Policy:** 10-minute server TTL with `Cache-Control: public, s-maxage=600, stale-while-revalidate=120`.

**Example Response (`/api/air-quality/current?lat=28.6139&lon=77.2090`):**
```json
{
  "success": true,
  "data": {
    "scale": "openweather",
    "aqi": 4,
    "category": "poor",
    "scaleCategory": {
      "openWeatherIndex": 4,
      "cpcb": "poor",
      "usEpa": "unhealthy"
    },
    "dominantPollutant": "pm25",
    "pollutants": {
      "pm25": 85.34,
      "pm10": 128.45,
      "o3": 68.67,
      "no2": 15.59,
      "so2": 0.64,
      "co": 201.94,
      "nh3": 5.26
    },
    "location": {
      "latitude": 28.6139,
      "longitude": 77.209,
      "city": "New Delhi",
      "region": "National Capital Region",
      "country": "India"
    },
    "timestamp": "2026-11-19T10:00:00.000Z",
    "healthRecommendations": {
      "generalPopulation": "Breathing discomfort to most people on prolonged exposure.",
      "sensitiveGroups": "People with respiratory and cardiac illness should avoid prolonged outdoor exertion.",
      "outdoorActivities": "avoid",
      "maskRecommended": true,
      "airPurifierRecommended": true
    },
    "provider": "OpenWeather",
    "metadata": {
      "averagingPeriod": "instantaneous",
      "isOfficial24HrCPCBNAQIAvailable": false,
      "cpcbUnavailabilityReason": "Official CPCB NAQI requires 24-hour time-weighted averaging for at least 3 pollutants with PM10/PM2.5. OpenWeather provides instantaneous readings only.",
      "indicativeSubIndices": {
        "cpcbPM25SubIndex": 215,
        "cpcbPM10SubIndex": 118,
        "usEpaPM25AQI": 166
      },
      "rawProviderIndex": 4,
      "pollutantUnits": {
        "pm25": "µg/m³",
        "pm10": "µg/m³",
        "o3": "µg/m³",
        "no2": "µg/m³",
        "so2": "µg/m³",
        "co": "µg/m³",
        "nh3": "µg/m³",
        "no": "µg/m³"
      }
    }
  }
}
```

#### 2. Hourly Air Quality Forecast
`GET /api/air-quality/forecast?lat=28.6139&lon=77.2090&hours=24`
- **Query Parameters:** `lat`, `lon`, `hours` (1 to 96, default: 24).
- **Cache Policy:** 30-minute server TTL with `Cache-Control: public, s-maxage=1800, stale-while-revalidate=300`.
- **Response Structure:** `{ success: true, count: 24, isForecast: true, data: HourlyForecastItem[] }`.

### 6.2 Scientific Scale Integrity & Pollutant Units
- **All Concentrations in µg/m³:** PM2.5, PM10, NO2, SO2, CO, O3, NH3 are normalized in micrograms per cubic meter.
- **OpenWeather Index (1 to 5):**
  - 1 = Good, 2 = Fair, 3 = Moderate, 4 = Poor, 5 = Very Poor.
  - Never conflated with 0-500 numerical AQI.
- **CPCB NAQI vs Instantaneous Readings:** CPCB official certification requires 24-hour time-weighted integration across multiple pollutants. OpenWeather provides instantaneous observations; therefore, the platform computes indicative sub-indices while explicitly marking `isOfficial24HrCPCBNAQIAvailable: false`.

### 6.3 Environment Setup & OpenWeather API Key
1. Sign up for a free OpenWeather account at [openweathermap.org](https://openweathermap.org).
2. Generate an API key under your profile dashboard (Free tier includes 60 calls/minute and full access to Air Pollution API).
3. Create `.env.local` inside `breathewise-ai/`:
   ```bash
   OPENWEATHER_API_KEY=your_actual_openweather_key_here
   ```
4. Note: Newly generated OpenWeather API keys may take 10 to 60 minutes to activate globally.

---

## 7. Google Gemini AI Assistant Integration (Level 2 Implementation)

The conversational guidance assistant (`/assistant`) uses Google Gemini via the official `@google/genai` SDK (`^3.6.1`).

### 7.1 Server-Side Gemini API Route
`POST /api/assistant/chat`
- **Request Body:**
  ```json
  {
    "message": "Should my family exercise outside today?",
    "history": [
      { "role": "user", "content": "Hello" }
    ],
    "location": { "lat": 28.6139, "lon": 77.2090 },
    "preferences": {
      "householdType": "family",
      "commuteMode": "public_transport",
      "outdoorActivityFrequency": "daily"
    }
  }
  ```
- **Validation:** Enforced via Zod (`AssistantChatRequestSchema`). Limits user message to 1,000 characters, history to 10 turns, and total payload size to 32 KB.
- **Rate Limiting:** Enforced via `src/lib/security/rate-limiter.ts` (20 requests/minute per client IP with `Retry-After` headers).
- **Caching:** Cache-Control `no-store, max-age=0`.

### 7.2 Structured Response Contract
Gemini is configured with `responseMimeType: "application/json"` and OpenAPI 3.0 schema enforcement:
```json
{
  "message": "Detailed natural-language guidance answering the user query.",
  "summary": "1-2 sentence overview of current pollution conditions.",
  "recommendations": [
    "Wear an N95/FFP2 respirator when outside.",
    "Run indoor HEPA purifiers continuously."
  ],
  "indoorGuidance": ["Keep windows sealed during peak traffic."],
  "outdoorGuidance": [
    "Because predictive forecast data is unavailable, a specific cleaner time window cannot be determined from this instantaneous reading. Limit outdoor cardio."
  ],
  "limitations": [
    "OpenWeather values are instantaneous, not official 24-hr CPCB averages.",
    "Local station observation only; not representative of the entire metropolitan territory."
  ],
  "followUpQuestions": [
    "What type of air purifier filter is best?",
    "How can I minimize commute pollution?"
  ]
}
```

### 7.3 Grounded Environmental Context & Security (Level 2.1 Hardening)
- **Independent Telemetry Ingestion:** The server fetches environmental telemetry directly from verified providers (`src/lib/ai/air-quality-context.ts`). Client-submitted AQI values are never accepted as trusted telemetry.
- **Scientific Temporal & Geographic Discipline:** Without predictive forecast telemetry (`is_forecast_data_available: false`), the assistant is strictly prohibited from inventing time-of-day improvement windows (e.g. afternoon drops). Single-station readings represent only their local monitoring point.
- **Structured JSON Prompt Serialization:** Prompts are serialized as structured JSON separating `trusted_environmental_telemetry` from `untrusted_client_data`. Tag sanitization (`sanitizeUserText()`) neutralizes simulated XML/context tags.
- **Untrusted History & Fake Telemetry Defense:** Conversation history is strictly untrusted. Forged assistant messages claiming clean air are disregarded by the model in favor of server telemetry.
- **Robust Size & Rate Enforcement:** Double-checks both `Content-Length` headers and raw body byte length (max 32 KB). Validates client IP syntax and handles reverse proxy chains (`extractClientIp()`).
- **Scale Distinction:** Context strictly separates OpenWeather 1–5 qualitative index, indicative CPCB sub-indices, and US EPA AQI.

### 7.4 Environment Setup for Gemini
In `.env.local`:
```bash
GEMINI_API_KEY=your_actual_gemini_api_key_here
GEMINI_MODEL=gemini-3.8-flash
```

---

## 8. Level 3: Smart Daily Routine Planner

The Smart Daily Routine Planner (`/daily-routine` and `POST /api/daily-routine`) generates personalized, exposure-minimizing daily schedules structured across four diurnal windows (morning, afternoon, evening, night).

### 8.1 Key Features & Architecture
- **Diurnal Exposure Windows:** Aggregates 24-hour predictive forecast telemetry into four local time windows:
  - **Morning (06:00 – 12:00):** Focuses on surface temperature inversion peaks and morning commute corridors.
  - **Afternoon (12:00 – 17:00):** Identifies boundary layer solar mixing windows and potential ozone formation.
  - **Evening (17:00 – 21:00):** Addresses surface cooling, rush-hour exhaust accumulation, and early night stagnation.
  - **Night (21:00 – 06:00):** Provides guidance for nocturnal boundary layer compression, freight corridors, and sleep-time air purification.
- **Scientific Grounding & Telemetry Availability:**
  - `full_forecast`: Grounds activity timing on server-verified 24h atmospheric dispersion models.
  - `current_only`: When forecast is absent, the planner conservatively warns users that future hourly improvements cannot be guaranteed, providing general diurnal precautions without guessing times.
  - `telemetry_unavailable`: Safe educational fallback without asserting live sensor numbers.
- **Sustainable Low-Emission Alternatives:**
  - Recommends qualitative transit shifts: electrified metro transit over solo combustion driving, trip consolidation, engine shutoff at traffic signals (anti-idling), and energy-conscious HEPA operation.
  - **Zero Fabricated Metrics:** Strictly enforces that no unsupported quantitative claims (e.g. "saved 2.4 kg CO2" or "reduced emissions by 35%") are output without transparent, verified scientific formulas.
- **Security & Privacy:**
  - 32 KB request size limit with double-check (header + stream byte length).
  - Dedicated `routineRateLimiter` (15 requests/minute per client IP) using validated `extractClientIp()`.
  - User preferences and lifestyle notes sanitized through `sanitizeUserText()` to prevent prompt-injection tag escape.
  - Client-supplied AQI values are strictly ignored.
- **Responsive UI:** Location picker across 7 monitored Indian urban centers, personalized lifestyle selectors (household structure, commute mode, workout frequency), diurnal period cards, confidence indicators, and provenance footers.

---

## 9. Level 4: Indoor Air Quality & Protection Guide

The Indoor Air Quality & Protection Guide (`/indoor-air` and `POST /api/indoor-air`) helps families and communities minimize indoor exposure to severe winter smog through practical room-by-room source control, deterministic ventilation guidance, and certified air purifier education.

### 9.1 Key Architectural Capabilities
- **Room-by-Room Protection Reference:** Covers all 5 designated living zones:
  - **Living Room & Entryway:** Shoes-off policies, dual doormats, central purifier placement, window sealing.
  - **Bedrooms (Rest & Recovery):** Clean sleeping sanctuary, nocturnal boundary-layer inversion isolation, quiet sleep-mode HEPA runtime, CO2 accumulation prevention.
  - **Kitchen (Combustion & Cooking):** Immediate exhaust chimney ventilation venting to exterior, pot lids, isolating cooking aerosols (tadka/frying PM2.5 spikes often exceeding 500 µg/m³), prohibiting standard HEPA purifiers directly inside greasy kitchens.
  - **Bathroom & Utility:** Moisture extraction to prevent fungal mold/mildew, exterior flue pipes for gas geysers to prevent fatal carbon monoxide poisoning.
  - **Study & Children's Room:** Protecting vulnerable children (higher ventilation rates per body weight), child-lock controls, smooth mop-friendly flooring, zero-ozone filtration.
- **Deterministic Ventilation Decision Engine (`src/lib/indoor/ventilation-engine.ts`):**
  - Evaluates live outdoor telemetry and household ventilation setup into four distinct deterministic states:
    1. `ventilate_when_appropriate`: Favorable outdoor air (PM2.5 <= 30 µg/m³, OpenWeather index <= 2, CPCB <= 100). Recommends natural cross-ventilation, especially during early afternoon (12:00–16:00 IST) when solar heating breaks shallow inversions.
    2. `keep_windows_closed_during_high_pollution`: Elevated outdoor smog for homes with windows-only or standard exhaust fans. Keeps exterior windows latched to minimize smog infiltration.
    3. `use_filtered_ventilation_if_available`: Elevated outdoor smog for homes equipped with mechanical ventilation (HVAC/TFA) or mixed systems. Instructs using certified filtration instead of open windows.
    4. `insufficient_outdoor_data`: Conservative precautionary guidance when verified outdoor telemetry is unavailable.
  - **Mandatory Indoor Buildup Warning:** Explicitly warns that closing windows traps indoor cooking fumes, moisture, and CO2, requiring active local exhaust fans when cooking or bathing even when windows are shut.
- **Air Purifier Science & Safety Safeguards:**
  - True HEPA certified to capture at least 99.97% of 0.3-micron particles. Clarifies that HEPA does NOT remove chemical gases or carbon monoxide.
  - Clean Air Delivery Rate (CADR) and Air Changes per Hour (ACH) sizing (recommends 4–5 ACH for bedrooms/high-smog periods).
  - Activated Carbon capabilities and limits (adsorbs VOCs and NO2, but saturates and cannot capture carbon monoxide or particulates).
  - **Critical Ozone Generator Warning:** High-visibility safety warning prohibiting ozone generators and uncertified ionizers in residential spaces due to pulmonary toxicity.
- **Anti-Hallucination & Anti-Injection Guardrails (`validateNoUnsupportedIndoorClaims`):**
  - Rejects claims that houseplants meaningfully purify particulate matter or VOCs at residential air exchange rates.
  - Rejects claims of 100% clean air or absolute pollutant removal.
  - Rejects fabricated measured indoor AQI numbers without certified physical monitors.
  - Prohibits recommending ozone generators.
- **Privacy-Preserving Configuration:**
  - Captures only non-sensitive practical housing parameters (home type, ventilation type, purifier count, primary concern, cooking/cleaning frequency).
  - Zero health notes, medical conditions, or personal medical histories requested or stored.
- **Authoritative Scientific Attributions:**
  - Active, working reference citations to the World Health Organization (WHO), US Environmental Protection Agency (US EPA), and Central Pollution Control Board (CPCB).

### 9.2 Level 4.1: Scientific Accuracy & Safety Audit
- **Cooking PM2.5 Reframing:** Replaced universal numerical claims with qualitative descriptions of substantial short-term particulate spikes observed in cooking aerosol studies. Prohibits presenting cooking figures as live household measurements.
- **HEPA vs. Gas Distinction:** Affirms that True HEPA captures at least 99.97% of 0.3 µm particles but does NOT remove carbon monoxide or all gaseous pollutants. Explains that operating a purifier does not make indoor air completely safe.
- **CADR and ACH Mathematical Rigor (`src/lib/indoor/cadr-calculator.ts`):** Established unit-consistent calculation formulas across Imperial ($\text{ACH} = \frac{\text{CADR}_{\text{cfm}} \times 60}{\text{Volume}_{\text{cu ft}}}$) and Metric ($\text{ACH} = \frac{\text{CADR}_{(\text{m}^3/\text{h})}}{\text{Volume}_{(\text{m}^3)}}$) with exact conversion factors ($1\,\text{CFM} \approx 1.699\,\text{m}^3/\text{h}$). Identifies 4–5 ACH as a practical residential sizing target, not a universal safety threshold. Explains fan speed degradation (sleep mode delivers 50%–80% less clean air than rated turbo CADR), filter loading, room obstacles, and building leakage.
- **Combustion & Carbon Monoxide Life Safety:** Mandates dedicated exterior flue venting for fuel-burning appliances (gas geysers, combustion stoves). Prohibits unvented gas geysers in closed bathrooms and explicitly clarifies that an ordinary exhaust fan does NOT compensate for an unvented combustion appliance. Teaches certified CO alarm installation (UL 2034 / EN 50291) and dispels the dangerous myth that CO can be detected by smell (CO is odorless, colorless, and tasteless; fuel odorants only detect raw fuel gas).
- **Ventilation Logic Hardening:** Detects stale (> 3 hours), missing, or negative telemetry, returning safe uncertainty states. Prohibits comparing unlike scales (OpenWeather 1–5, CPCB 0–500, raw PM2.5 in µg/m³). Prohibits advising indefinite or hermetic sealing of residences. Prohibits asserting universal safe window opening durations.

---

## 10. Level 5: Sustainable Impact Analyzer

The Sustainable Impact Analyzer (`/sustainable-impact` and `POST /api/sustainable-impact`) provides transparent, empirical greenhouse gas calculation models and GenAI-powered personalized eco-planning across Transportation, Household Energy, Waste Reduction, and Daily Lifestyle.

### 10.1 Key Architectural Capabilities
- **Deterministic Calculation Engine (`src/lib/impact/impact-calculator.ts`):**
  - **Avoided Emissions Formula:** $\text{Avoided Emissions} = \text{Baseline Emissions} - \text{Alternative Emissions}$.
  - **Household Electricity:** $\text{Avoided Emissions (kg CO}_2\text{e)} = \text{Electricity Saved (kWh)} \times \text{Grid Emission Factor (kg CO}_2\text{e/kWh)}$.
  - **Commute Transit:** $\text{Avoided Emissions} = \text{Distance} \times (\text{Baseline Factor} - \text{Alternative Factor})$.
  - Strict input validation rejecting NaN, Infinity, negative distances, negative frequencies, and negative kWh.
  - Distinguishes direct tailpipe/grid $\text{CO}_2$ from life-cycle greenhouse gas equivalent ($\text{CO}_2\text{e}$).
  - Appropriate rounding and display formatting (`formatEmissionsDisplay`) avoiding false precision.
- **Verified Institutional Emission Factor Registry (`src/lib/impact/factor-registry.ts`):**
  - **Central Electricity Authority (CEA):** India unified national grid Generation-Weighted Average Grid Emission Rate including RES of $0.675\,\text{kg CO}_2/\text{kWh}$ for FY 2025–26 (Baseline Database for Indian Power Sector User Guide Version 22.0, August 2026) based on net electricity generation into the grid measured at generator busbars. Direct fossil generation combustion $\text{CO}_2$ only (not $\text{CO}_2\text{e}$, and not a complete life-cycle factor; excludes upstream fuel extraction and transmission & distribution [T&D] losses). When applied directly to consumer-metered or billed electricity, the estimate represents generation-level emissions and is not adjusted for T&D losses and is not a consumer-metered delivery factor (national average T&D losses ~15–20% in India). Explicitly distinct from Clean Development Mechanism (CDM) marginal baselines in Version 22.0: Simple Operating Margin ($\text{OM} = 0.963\,\text{tCO}_2/\text{MWh}$ in FY 2025-26), Build Margin ($\text{BM} = 0.446\,\text{tCO}_2/\text{MWh}$), and Combined Margin ($\text{CM} = 0.705\,\text{tCO}_2/\text{MWh}$). Historical scenarios preserved as explicitly dated entries: FY 2024–25 ($0.710\,\text{kg CO}_2/\text{kWh}$) and FY 2022–23 ($0.716\,\text{kg CO}_2/\text{kWh}$). Official URL: `https://cea.nic.in/cdm-co2-baseline-view?lang=en&mappingId=234`.
  - **Automotive Research Association of India (ARAI) & TERI:** Direct operational tailpipe emissions under Modified Indian Driving Cycles (MIDC): BS-VI compact petrol car ($0.142\,\text{kg CO}_2/\text{p-km}$), diesel car ($0.138\,\text{kg CO}_2/\text{p-km}$), ride-hail cab ($0.155\,\text{kg CO}_2/\text{p-km}$), carpooling ($0.071\,\text{kg CO}_2/\text{p-km}$), and active mobility ($0.000\,\text{kg CO}_2/\text{km}$ direct operational tailpipe).
  - **Recalculated Transport Electricity Factors (CEA v22.0 @ 0.675 kg CO2/kWh):** Electric metro rail ($0.018\,\text{kg CO}_2/\text{p-km}$ based on $0.0265\,\text{kWh/p-km}$ traction power), electric two-wheeler ($0.024\,\text{kg CO}_2/\text{km}$ based on $0.035\,\text{kWh/km}$), and electric car ($0.088\,\text{kg CO}_2/\text{km}$ based on $0.130\,\text{kWh/km}$).
  - **Remote Work Accounting Boundary:** Telecommuting evaluates avoided vehicular commuter travel emissions only; it is not universally zero total emissions (excludes incremental home office electricity, heating, or cooling).
  - **Active Mobility Lifecycle Caveat:** Walking and cycling have zero direct operational tailpipe emissions, but are explicitly never labeled as zero lifecycle emissions (due to bicycle manufacturing, rubber, steel, and dietary energy requirements).
  - **Bureau of Energy Efficiency (BEE):** AC setpoint engineering guideline (~6% compressor energy savings per 1°C increase, not a guaranteed household reduction, varying by outdoor weather, room volume, insulation, and inverter modulation) and UJALA LED lighting retrofit ($51\,\text{W}$ transparent power reduction per fixture).
  - **US EPA WARM v15 Packaging Factor Corrections & Provenance Finalization (Level 5.5):** Single-use 500ml PET bottle avoided ($0.044\,\text{kg CO}_2\text{e/bottle}$) based on an explicitly selected illustrative project assumption of $18.5\,\text{g}$ bottle mass (internal benchmark scenario; not established or certified by US EPA WARM or Beverage Marketing Corporation; commercial bottles vary widely from ~9.9g ultra-lightweight to 24g+ carbonated bottles) and WARM v15 current mix factor ($-2.17\,\text{MTCO}_2\text{E/ton} = 2.392\,\text{kg CO}_2\text{e/kg}$ PET resin); thin single-use HDPE carrier bag avoided ($0.009\,\text{kg CO}_2\text{e/bag}$) based on an explicitly selected illustrative project assumption of $5.5\,\text{g}$ bag mass without claiming external verification (internal benchmark scenario; the cited 2018 Danish EPA study evaluates LDPE bags at 17.9g–29g and does not establish a 5.5g HDPE bag; LDPE measurements are never relabeled as HDPE; commercial carry bags vary from ~4.5g to 15g+) and WARM v15 current mix factor ($-1.42\,\text{MTCO}_2\text{E/ton} = 1.565\,\text{kg CO}_2\text{e/kg}$ HDPE resin). **Avoided Raw-Material Acquisition & Manufacturing Boundary:** EPA WARM packaging factors evaluate avoided raw-material acquisition and manufacturing emissions only; they do NOT include avoided landfill or combustion emissions, and must not be described as complete cradle-to-grave packaging savings. Product-specific conversion emissions (such as bottle stretch blow-molding or film extrusion) are not separately quantified by these resin-level factors. Geographic limitation: WARM is a US-centric model and is not presented as India-specific. **Configurability:** Item mass (`customItemMassGrams`) and material (`assumedMaterial: "PET" | "HDPE"`) are independently configurable in the calculation engine and schema. Official EPA documentation: `https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P100Y4J3.txt`.
  - **Reusable Product Break-Even Qualifications:** Removed rigid, unsupported single-point numerical claims (">50 uses", ">100 reuses"). Replaced with qualitative lifecycle explanations: durable stainless steel bottles and cloth totes embody manufacturing, transport, and ongoing washing energy, requiring routine, persistent daily reuse across their lifespan to achieve net greenhouse gas reductions over disposables.
  - **MANDATORY ACCOUNTING BOUNDARY SEPARATION:** Direct operational Scope 1/2 $\text{CO}_2$ emissions (transportation, grid electricity) are strictly separated from illustrative avoided raw-material acquisition and manufacturing Scope 3 $\text{CO}_2\text{e}$ emissions (packaging waste). Subtotals are reported independently (`operationalTransportationKgCO2`, `operationalElectricityKgCO2`, `lifecycleWasteKgCO2e`). The mixed-boundary aggregate (`indicativeMixedBoundaryAggregateKg`) is accompanied by an explicit educational disclaimer.
  - **Zero Fabricated Numbers for Unverified Categories:** Decentralized kitchen composting and general waste diversion are strictly marked `isQualitativeOnly: true` with zero fabricated numerical carbon metrics.
- **Sustainable Action Library (`src/lib/impact/action-library.ts`):**
  - 15 practical eco-actions across 4 categories (Transportation, Energy, Waste, Lifestyle).
  - Complete with unique IDs, effort badges (low/medium/high), practical steps, environmental rationale, key assumptions, and direct source hyperlinks.
- **Gemini Sustainability Planner (`src/lib/ai/sustainability-planner.ts`):**
  - Powered by `gemini-3.8-flash` via `@google/genai` SDK with OpenAPI schema typing and server-only boundary (`import "server-only"`).
  - Anti-hallucination guard (`validateNoUnsupportedEcoClaims`): strictly rejects claims that personal action directly alters citywide ambient AQI or PM2.5 concentrations, and prohibits promises of guaranteed pollution elimination.
  - Mandatory atmospheric distinction: affirmatively clarifies that carbon mitigation mitigates cumulative global greenhouse gas emissions over time, but does not immediately alter instantaneous local particulate concentrations.
  - Deterministic fallback: provides 100% full feature availability even when Gemini API key is missing or calls time out.
- **Server-Side API Security (`POST /api/sustainable-impact`):**
  - Server recalculates all metrics from raw inputs and the verified factor registry; client-supplied carbon calculations are never trusted.
  - Enforces 32 KB payload limit (returns 413 `PAYLOAD_TOO_LARGE`).
  - Dedicated rate limiter (15 requests/minute per client IP) using `extractClientIp` (returns 429 `RATE_LIMITED` with `Retry-After`).
  - Strict Zod validation (`SustainableImpactRequestSchema`).
  - Response headers: `Cache-Control: no-store, no-cache, must-revalidate`.
- **Interactive UI (`/sustainable-impact`):**
  - **Impact Overview:** Total avoided emissions, category breakdown, honest empty state when 0 actions logged, methodology disclosure.
  - **Action Explorer:** Category filter tabs, keyword search, effort badges, expandable practical implementation steps, toggle selection.
  - **Comparison Calculator:** Dynamic commute, energy, and packaging comparison calculator displaying step-by-step arithmetic and source citations.
  - **Personalized Plan:** Gemini AI recommendations with quick wins, long-term habits, and distinction disclosures.
  - **Progress Tracking:** Personal self-tracking habit checklist with accessible progress bar and non-certified ledger notice.
  - **Dashboard Integration:** Summary card on main dashboard displaying active tracked actions and direct link to `/sustainable-impact`.

---

## 11. Community Air Quality Intelligence Foundation (Level 6.0 & 6.0.1 Audited Implementation)

Level 6.0 & 6.0.1 establish a community-oriented air-quality intelligence foundation that allows users to explore available monitoring locations, compare observed pollution conditions, understand data coverage, and inspect data freshness—backed by strict provenance integrity and comparative mathematics guardrails.

### Key Architecture & Capabilities:
- **Strict Monitoring Classification (`MonitoringClassification`):**
  - Distinguishes physical reference stations (`physical_station`), indicative hyper-local sensors (`low_cost_sensor`), and provider-reported coordinate model estimates (`modelled_coordinate`).
  - **Scientific Provenance Rule (Level 6.0.1 Audit):** OpenWeather coordinate queries evaluate provider-reported numerical atmospheric model estimates. Unless officially documented, underlying dispersion models (e.g. CAMS), spatial grid resolutions (e.g. 0.25°), and exact reanalysis update frequencies are represented as "Undisclosed by provider".
  - Curated coordinates are application-selected reference points, not verified ground monitoring installations or whole-neighborhood representations.
- **OpenWeather Ordinal AQI Comparison Semantics:**
  - OpenWeather's AQI is an ordinal 1–5 qualitative index (1=Good to 5=Very Poor).
  - Strictly prohibits percentage AQI differences on the 1–5 scale.
  - Never treats the 1–5 index as a continuous 0–500 scale.
  - Suppresses numerical AQI deltas between incompatible scales (e.g. CPCB NAQI 0–500 vs OpenWeather 1–5), while independently allowing valid pollutant concentration comparisons (e.g. PM2.5 in µg/m³) when methodologies match.
- **Measurement Methodology Compatibility & Delta Suppression:**
  - Evaluates measurement physics consistency. When comparing physical ground stations with modelled coordinate estimates, comparative deltas are strictly suppressed to avoid misleading equivalence.
  - Validates temporal alignment (>60m divergence suppresses deltas) and pollutant unit compatibility.
- **Data Freshness Engine (`DataFreshnessStatus`):**
  - Classifies observation telemetry as `fresh` (<60 min), `stale` (60–180 min), or `outdated` (>180 min) based on observation timestamps.
- **Curated NCR Location Registry (`src/lib/community/location-registry.ts`):**
  - 7 NCR reference coordinates: Anand Vihar, Central Delhi, Dwarka, Rohini, Okhla, Noida Sector 62, and Gurugram Cyber City.
  - Transparent provenance metadata disclosing undisclosed model sources and reference coordinate bounds.
- **Neighborhood Comparison Engine (`src/lib/community/comparison-engine.ts`):**
  - Deterministic pollutant-by-pollutant delta calculations (absolute differences and percentage variance).
  - Scale compatibility checks preventing invalid comparisons between distinct AQI standards (CPCB NAQI vs US EPA vs OpenWeather).
  - Explicit AQI comparison structure (`aqiComparison`) preserving original qualitative categories and suppressing invalid percentage deltas.
  - Missing pollutant tracking to clearly disclose data coverage gaps.
  - **Scientific Guardrails:**
    - Explicitly prohibits aggregating incomplete community monitors into an "official" citywide AQI.
    - Explicitly prohibits ranking neighborhoods as "safer" or "dangerous" to prevent misleading conclusions from sparse observational nodes.
- **Community Air Quality API (`/api/community/air-quality`):**
  - GET and POST handlers supporting multi-location queries, registry filtering, and bounded requests.
  - Bounding-box requests filter only within registered locations, preventing uncontrolled upstream queries.
  - Rate limiting (30 requests/minute per client IP via `communityRateLimiter`).
  - Strict 32 KB payload size limit (returns 413 `PAYLOAD_TOO_LARGE`).
  - Resilient partial failure handling: if upstream provider queries fail for one location, the remaining locations resolve successfully while failed nodes report null readings.
  - Cache policy: `Cache-Control: no-store, no-cache, must-revalidate` for fresh telemetry.
- **Interactive Geospatial & Comparative UI (`/community-insights`):**
  - Dedicated App Router page (`src/app/community-insights/page.tsx`).
  - Multi-view switcher: Split View, Map Only, Table Only.
  - Interactive Leaflet map with distinct visual markers (circles for modelled coordinates, squares for physical stations), AQI color bands, popups, and transparent legend.
  - Color bands properly map OpenWeather 1–5 categories independently from 0–500 scales.
  - **No False Continuous Heatmaps:** Avoids deceptive continuous interpolation meshes that suggest micro-scale station coverage where only regional gridded estimates exist.
  - Side-by-side comparative pollutant breakdown cards with prominent guardrail disclaimers.

---

## 12. Community Action & Pollution Response Intelligence (Level 7.0 & 7.0.1 Audited Implementation)

Level 7.0 & 7.0.1 transform BreatheWiseAI from an observation platform into an actionable, context-aware community pollution-response assistant. It empowers individuals, Resident Welfare Associations (RWAs), educational institutions, and workplaces to navigate episodic smog crises and coordinate long-term local sustainability initiatives with rigorous scientific, provenance, and persistence integrity.

### Key Architecture & Capabilities:
- **Curated Community Action Library (`src/lib/community/action-library.ts`):**
  - 17 evidence-based actions across 4 core categories:
    - **Transportation (5 actions):** Public transit modal shifts, school/office carpooling pools, active micro-mobility (<2 km), zero-idling gate zones, and smog-peak remote work policies.
    - **Household Energy (4 actions):** Community energy conservation, BEE 5-star appliance transitions, air conditioner setpoint optimization (24°C standard), and responsible diesel generator protocols.
    - **Waste Management (4 actions):** Decentralized composting systems (qualitative stewardship), anti-open-burning monitoring, packaging reduction, and e-waste collection.
    - **Indoor Air Protection (4 actions):** School/office air filtration, clean air community sanctuaries, scheduled ventilation protocols, and combustion appliance flue life safety.
  - Granular participant group tagging (`individual`, `household`, `rwa`, `educational_institution`, `workplace`, `local_business`).
  - Verifiable institutional benchmarks from CEA Version 22.0, ARAI, BEE India, DMRC, MoEFCC, WHO, and ASHRAE.
  - Zero fabricated carbon savings: unquantified community actions (e.g., composting, open-burning vigilance) remain qualitative with explicit disclosures.
- **Multi-Standard Pollution Response Classification (`src/lib/community/pollution-response.ts`):**
  - Deterministic evaluation engine mapping ambient observations into standardized application operational response tiers:
    - `baseline`: AQI ≤ 100 (CPCB/EPA) or Tier 1 (OpenWeather) — clean air maintenance and sustainable stewardship.
    - `preventive_advisory`: AQI 101–200 (CPCB/EPA) or Tier 2 (OpenWeather) — moderate air quality precautions and voluntary emission reductions.
    - `active_curtailment`: AQI 201–300 (CPCB/EPA) or Tier 3–4 (OpenWeather) — high exposure warning, sensitive group protection, and source reductions.
    - `emergency_response`: AQI > 300 (CPCB/EPA) or Tier 5 (OpenWeather) — severe smog exposure avoidance, clean-air safe havens, and acute emission curbs.
  - **Precautionary vs Measured Telemetry Separation (Level 7.0.1 Audit):**
    - Directly distinguishes real-time measured telemetry (`guidanceReason: "measured_telemetry"`, `isPrecautionaryGuidance: false`) from precautionary guidance prompted by stale telemetry (`>60m`, `guidanceReason: "stale_telemetry_precaution"`) or missing data (`guidanceReason: "missing_telemetry_precaution"`).
  - **Statutory Precedence & Emergency Safety:**
    - Clarifies that operational response tiers are application-defined guidance classifications and do NOT constitute statutory regulatory stages (such as GRAP Stages I–IV) or official emergency declarations.
    - Reaffirms that official government notifications, municipal orders, and statutory directives take absolute precedence. No health guarantees are provided.
- **Deterministic Action Planner (`src/lib/community/action-planner.ts`):**
  - Context-aware action ranking combining emergency priority matching, target group relevance, difficulty weights, and season/pollutant alignment.
  - Safe, predictable fallback guarantees offline functionality without API dependency.
- **Server-Side Gemini Community Advisor (`/api/community/action-plan` & `src/lib/ai/community-advisor.ts`):**
  - Powered by `gemini-3.8-flash` via `@google/genai` with strict OpenAPI schema validation.
  - Hardened anti-prompt-injection defense detecting override instructions, persona hijacking, and script injection.
  - Anti-hallucination regex guard strictly rejecting claims that personal or community actions alter regional atmospheric inversions or clear citywide ambient AQI.
  - Server-only execution boundary (`import "server-only"`).
  - Robust deterministic fallback when API keys are absent or requests fail.
- **Community Campaign Planner & Impact Engine (`/api/community/campaigns` & `src/lib/community/campaign-manager.ts`):**
  - **In-Memory Persistence Disclosure:** All campaigns and API responses explicitly disclose that data is stored in server memory for coordination exercises and does not persist across restarts or multi-instance deployments (`IN_MEMORY_PERSISTENCE_DISCLOSURE`).
  - **Lifecycle Transition Constraints:** Enforces valid status state machine transitions (`planned` → `ongoing` → `completed` / `cancelled`), preventing invalid re-opening of terminal states.
  - **Strict Scope 1/2 vs Scope 3 Separation:**
    - Subtotals calculated independently for Scope 1/2 direct operational $\text{CO}_2$ (`potentialOperationalCO2Kg`) and Scope 3 lifecycle packaging $\text{CO}_2\text{e}$ (`potentialLifecycleCO2eKg`).
    - Discloses mixed-boundary limitations and flags all impact estimates with `isIndependentlyVerified: false`.
- **Community Action Hub UI (`/community-actions`):**
  - Dedicated App Router page (`src/app/community-actions/page.tsx`).
  - 3 interactive tabs:
    1. **Action Catalog:** Filter by category, participant group, and difficulty, with search and detailed drawer view.
    2. **AI Pollution Advisor:** Real-time location selector, current telemetry badge, precautionary guidance alerts, and personalized advice.
    3. **Campaign Planner:** Multi-action campaign builder with in-memory persistence warnings, lifecycle status management, and separated Scope 1/2 vs Scope 3 impact breakdown.
- **Security & Quality Gates:**
  - 32 KB payload limit across all GET/POST/PATCH endpoints (returns 413 `PAYLOAD_TOO_LARGE`).
  - Token-bucket rate limiting (20 req/min for `/api/community/action-plan`, 30 req/min for `/api/community/campaigns`).
  - Zero live API key requirement for testing.

---

## 13. Quality Baseline & Verification Scripts

```bash
# Type checking (TypeScript Strict Mode)
npm run typecheck

# Code quality & Next.js Core Web Vitals
npm run lint

# Unit & Integration Tests (Vitest - 687 tests across 50 suites)
npm run test

# Production Build (Statically prerendered App Router pages & dynamic Node.js routes)
npm run build
```

---

## 14. Current Status & Next Steps

- **Completed:** Level 0 (Foundation Architecture, Design System Tokens, Security Guardrails, Configuration, Baseline Tests).
- **Completed:** Level 0.1 (Architecture Audit, `server-only` Package Boundary, CPCB/EPA/OpenWeather Scale Integrity).
- **Completed:** Level 1 (Live Server-Side Air Quality Ingestion with OpenWeather, In-Memory Caching, Location Matching, Dashboard Integration).
- **Completed:** Level 2 (Google Gemini AI Assistant Integration, Structured JSON Contract, Grounded Telemetry Ingestion, In-Memory Rate Limiting, Conversational UI).
- **Completed:** Level 2.1 (Targeted Audit & Hardening: prompt-injection neutralization, untrusted history defense, temporal/geographic grounding rules, double-layer request size enforcement, client IP validation, model compatibility).
- **Completed:** Level 3 (Smart Daily Routine Planner: diurnal forecast binning, structured JSON contract, prompt injection defense, qualitative sustainable alternatives, rate limiting, responsive UI, 160 tests passing).
- **Completed:** Level 3.1 & 3.2 (Timezone Terminology & IST Diurnal Binning, Gemini 3.8 Flash Upgrade, 171 tests passing).
- **Completed:** Level 4 (Indoor Air Quality & Protection Guide: deterministic ventilation decision engine, room-by-room source control for 5 living zones, air purifier technical guide, ozone hazard warnings, anti-hallucination rules, privacy-preserving preferences, Gemini 3.8 Flash personalized planner, responsive UI, 209 tests passing across 24 test suites).
- **Completed:** Level 4.1 & 4.1.1 (Scientific Accuracy & Combustion Safety: cooking PM2.5 reframing, HEPA vs gas limits, CADR/ACH unit formulas, fan-speed realities, CO safety & certified alarms, appliance distinctions for flued geysers vs stoves vs unvented heaters, 238 tests passing across 25 suites).
- **Completed:** Level 5 (Sustainable Impact Analyzer: deterministic calculation engine, CEA/ARAI/BEE/EPA factor registry, 15-action library, comparison calculator, Gemini 3.8 Flash personalized planner, anti-hallucination guards, 32KB limit, 15 req/min rate limiter, 289 tests passing across 30 suites).
- **Completed:** Level 5.1 (Emission Factor & Carbon Accounting Audit: CEA Weighted Average Grid Emission Rate classification for Scope 2 location-based accounting, operational transport harmonization in CO2 per passenger-km, EPA WARM v15 packaging conversions with bottle/bag mass and reusable break-even thresholds, active mobility non-zero lifecycle caveat, BEE AC engineering guideline qualification, 296 tests passing across 30 suites).
- **Completed:** Level 5.2 (Final Carbon Accounting Consistency Audit: CEA Version 22.0 FY 2025–26 update to 0.675 kg CO2/kWh direct combustion CO2 classification, historical CEA scenarios, transport electricity recalculations at 0.675, EPA WARM v15 HDPE correction to 0.009 kg CO2e/bag based on -1.42 MTCO2E/ton current mix, geographic US boundary notice, removal of rigid numerical break-even claims, remote work commute travel boundary, and mandatory separation of accounting boundaries with category subtotals, 300 tests passing across 30 suites).
- **Completed:** Level 5.3 (Final Factor Provenance & Scope 2 Boundary Audit: CEA generation-weighted average direct generation classification at busbars with explicit T&D loss exclusion disclosure, item mass provenance for 18.5g PET bottle and 5.5g HDPE carry bag with illustrative assumption classification, explicit finished-product conversion limitation excluding bottle blow-molding and film extrusion, AI anti-hallucination guards rejecting invalid boundary claims, 307 tests passing across 30 suites).
- **Completed:** Level 5.4 (Final Scientific Provenance Correction: CEA Version 22.0 official values with OM: 0.963 tCO2/MWh, BM: 0.446 tCO2/MWh, CM: 0.705 tCO2/MWh, net generation basis, EPA WARM v15 avoided raw-material acquisition and manufacturing scope without false landfill/combustion credits, verified container conversion limitations without invented factors, strengthened item-mass provenance for 18.5g PET and 5.5g HDPE carry bag, 311 tests passing across 30 suites).
- **Completed:** Level 5.5 (Packaging Mass Provenance Finalization: audit and correction of HDPE bag and PET bottle provenance; removed false Danish EPA attribution for 5.5g HDPE bag; established 18.5g and 5.5g as explicitly selected illustrative project benchmarks; verified EPA WARM resin factors apply strictly to corresponding verified materials; made item mass and material independently configurable in the calculation engine and schema; reinforced AI anti-hallucination guardrails; 319 tests passing across 30 suites).
- **Completed:** Level 5.5.1 (Final Factor Integrity: material-factor matching validation, custom mass constraints [0–1000g], 323 tests passing across 30 suites).
- **Completed:** Level 6.0 (Community Air Quality Intelligence Foundation: strict monitoring classifications, data freshness engine, curated NCR location registry, deterministic neighborhood comparison engine, 32KB payload and 30 req/min rate-limited API route `/api/community/air-quality` with partial failure resilience, dedicated `/community-insights` page with interactive Leaflet map, split/map/table views, and scientific guardrails against false citywide aggregation or neighborhood safety rankings; 348 tests passing across 33 suites).
- **Completed:** Level 6.0.1 (Community Data Provenance & Comparison Integrity Audit: removed unsupported CAMS attribution, 0.25° spatial grid claims, and hourly reanalysis assertions, representing them as "Undisclosed by provider"; renamed curated entries as application-selected reference points without implying entire neighborhood representation; enforced OpenWeather ordinal 1–5 AQI rules prohibiting percentage differences, treating as continuous 0–500, or calculating cross-scale deltas; suppressed misleading deltas for incompatible measurement methodologies; enabled independent pollutant concentration comparisons; 351 tests passing across 33 suites).
- **Completed:** Level 7.0 (Community Action & Pollution Response Intelligence: curated 16-action community library across 4 categories, deterministic pollution response classification with CPCB/EPA/OpenWeather scale support, Gemini 3.8 Flash community advisor with anti-hallucination and prompt injection defense, campaign impact planner with Scope 1/2 vs 3 boundary separation, responsive UI shell at `/community-actions`, 402 tests passing across 38 suites).
- **Completed:** Level 7.0.1 (Final Scientific, Persistence & Integrity Audit: separated measured pollution severity from precautionary guidance across fresh, stale, and missing telemetry; clarified operational response tiers as application-defined guidance rather than statutory GRAP stages; reinforced statutory order precedence and removed health guarantees; disclosed in-memory campaign storage model and enforced strict lifecycle transitions; separated Scope 1/2 direct operational CO2 from Scope 3 lifecycle packaging CO2e; corrected community composting to qualitative stewardship; strengthened institutional citations with document/version/year/URLs; enforced 32KB payload check on PATCH; 408 tests passing across 38 suites).
- **Completed:** Level 8.0 (Persistent Community Campaign & Participation Intelligence: durable SQLite database persistence with WAL journaling, versioned schema migrations, and relational integrity across server restarts; session-based cryptographic authentication [PBKDF2/SHA-256 + salt] with secure HTTP-only cookies; multi-community ownership and role-based access control [Owner, Organizer, Contributor, Viewer] with server-side authorization guards preventing cross-community data leakage; structured activity management with strict lifecycle state machines [planned -> ongoing -> completed, terminal completed/cancelled]; voluntary participation ledger with duplicate submission prevention on same-day contributions, auditable correction chains [is_correction: 1, original_record_id pointer], and privacy-compliant withdrawal; deterministic campaign analytics tracking registered vs actual unique contributors, completion rates, and participation trends over time; environmental impact integration maintaining strict separation of Scope 1/2 direct operational CO2 and Scope 3 lifecycle packaging CO2e with unverified estimations explicitly flagged [isIndependentlyVerified: false]; upgraded `/community-actions` dashboard with live persistence status badges, 1-click verified demo persona switcher, structured activity manager, participation logging modal, and interactive analytics charts; 441 tests passing across 40 suites).
- **Completed:** Level 8.0.1 (Production Integrity & Security Audit: hardened database durability with `PRAGMA busy_timeout = 5000;`, automatic transaction retries on `SQLITE_BUSY`, WAL checkpointing (`TRUNCATE`), explicit Node.js runtime enforcement (`export const runtime = "nodejs"`) on all 11 SQLite/community API routes; explicit architectural disclosures distinguishing single-node persistent hosts from multi-tenant serverless platforms with ephemeral storage; upgraded password hashing to OWASP standard 210,000 PBKDF2 iterations with 32-byte / 256-bit salt and timing-safe equality with length guards; authentication brute-force rate limiting (10 req/min), CSRF origin checking (`validateCsrfOrigin`), and account enumeration timing defense; strictly isolated demo authentication in production environments (`NODE_ENV === "production"` rejects 1-click demo switcher and default demo credentials); privacy protection on participation records requiring authentication and community membership, restricting cross-user queries to organizers/owners; client verification tampering prevention rejecting client claims of `independently_verified`; concurrency race condition elimination moving duplicate checks inside immediate transactions with engine-level partial unique index `idx_participations_daily_unique`; campaign and activity deletion guardrails protecting historical audit logs; 465 tests passing across 42 suites).
- **Completed:** Level 8.0.2 (Final Security Closure & Deployment Integrity: complete authorization audit requiring authentication and community membership for private campaigns, activities, and analytics; unauthenticated suppression of private campaigns; strict cross-community denial [403 `CROSS_COMMUNITY_DENIED`] and resource-ID mismatch rejection [400 `RESOURCE_ID_MISMATCH`] across all community endpoints; OWASP ASVS 5.0 password hashing modernization to 600,000 PBKDF2-HMAC-SHA256 iterations with production floor invariant, self-describing hash format, and transparent rehash-on-login; concurrency-safe online database backup via SQLite native `VACUUM INTO` with staged temporary write, `PRAGMA integrity_check` and `foreign_key_check`, atomic `fs.renameSync` promotion, and verified `restoreDatabase`; session rotation on login invalidating previous session tokens; server-side session expiry validation; hardened CSRF protection with strict origin/referer checks and Host Header Poisoning defense with `ALLOWED_HOSTS` whitelist and `TRUST_PROXY` gating; multi-instance in-memory rate limiter scaling limitation disclosures; authoritative 20 API route runtime reconciliation with explicit Node.js runtime and force-dynamic exports on all 20 routes; 484 tests passing across 42 suites).
- **Completed:** Level 8.0.3 (Final Persistence & Authorization Verification: audited and hardened SQLite database restoration with safe checkpointing and closure, pre- and post-open integrity and foreign-key checks, stale -wal and -shm sidecar sanitization, and rollback recovery preserving the original database on failed restoration; produced and executed complete route-and-method authorization matrix across all community endpoints validating Owner, Organizer, Contributor, and Viewer permissions, cross-community isolation, participation ownership, unauthorized PATCH and DELETE protection, membership management authorization, and public analytics privacy with zero personal data leakage; 493 tests passing across 42 suites).
- **Completed:** Level 9.0 (Community Intervention Outcome Intelligence: transformed BreatheWiseAI into an evidence-driven community intervention outcome evaluation system; Feature A Community Intervention Registry [`community_interventions` table, 6 categories, lifecycle management, indicator definitions]; Feature B Environmental Observation Registry [`environmental_observations` table, multi-source telemetry support across CAAQMS, low-cost sensors, numerical models, manual logs, and auditable correction chains]; Feature C Deterministic Outcome Evaluation Engine [`OutcomeEvaluationEngine` enforcing 7 comparability guardrails, categorical directional shifts for OpenWeather ordinal 1–5 index suppressing percentage deltas, continuous percentage deltas with ±5% background noise buffer, evidence quality grading, standard atmospheric confounders, and mandatory scientific non-causality disclaimers]; Feature D Community Outcome Dashboard [`/community-outcomes` interactive page with Recharts multi-period timelines, KPI summary metrics, intervention selector, comparative baseline vs follow-up cards, evaluation triggers, and non-causality notices]; Feature E Evidence-based Community Recommendations [`InterventionRecommendationEngine` generating deterministic operational guidance, checklists, next steps, and advisory caveats]; Feature F Persistence & Database Architecture [Migration 4 adding 3 relational tables, 10 query optimization indexes, and seeded benchmark interventions/observations]; Feature G Authentication & RBAC [strict server-side role enforcement, cross-community isolation `CROSS_COMMUNITY_DENIED`, deletion safety guardrails `INTERVENTION_DELETE_FORBIDDEN`, 32KB payload limits, rate limiting, and explicit Node.js runtime on all 6 new endpoints; 524 tests passing across 44 suites]).
- **Completed:** Level 9.0.1 (Scientific Integrity, Data Provenance & Git Ancestry Audit: verified Git baseline `4a7ba41` and linear ancestry; re-labeled the ±5% evaluation buffer to `application_defined_change_tolerance` and added scientific disclosure that it does not represent proof of meteorological noise filtering; enforced measurement technology homogeneity and rejected combining regulatory monitors with indicative sensors in single cohort means; enforced averaging period compatibility [prohibiting 1-hour vs 24-hour comparisons or mixed averaging intervals]; instituted duplicate observation defenses [detecting and flagging records with identical timestamp, provider, and location]; strengthened sample sufficiency and statistical disclosures [unpaired independent cohort classification, evidence grading to low when $N < 2$, and explicit non-parametric descriptive disclosures without manufactured confidence intervals]; exhaustively verified all 25 OpenWeather ordinal index transitions [1..5 to 1..5] with `percentageChange` strictly `null`; explicitly labeled seeded benchmark data with `is_demo = 1`, `[DEMO BENCHMARK]` title prefix, and `[ILLUSTRATIVE DEMO BENCHMARK]` description prefix; verified observation correction chain immutability and historical assessment snapshot persistence; hardened API security with `FORGED_VERIFICATION_STATUS` rejection and `RESOURCE_ID_MISMATCH` protection; added Migration 5 `005_evidence_integrity_and_demo_tagging`; 545 tests passing across 45 suites).
- **Completed:** Level 9.0.2 (Final Outcome Integrity & Release Verification: verified and hardened cross-period measurement compatibility across technology, calibration state, pollutant definition, scale, units, averaging interval, geographic reference, and data freshness; rejected comparison between CAAQMS baseline and low-cost sensor follow-up with `non_comparable`; added `calibrationState` tracking across schema, migration 6 `006_observation_calibration_state`, repository, and evaluation engine; rejected comparisons across diverging or mixed calibration states; rejected stale telemetry `dataFreshness === "stale"`; hardened duplicate detection uniqueness key to `${obs.observationTimestamp}|${provider}|${geo}|${pollutant}|${interval}`, ensuring legitimate distinct observations of different pollutants [e.g. PM2.5 vs PM10] or averaging intervals at identical timestamps are not incorrectly rejected while actual duplicates are strictly rejected; added 12 comprehensive unit and integration tests; 557 tests passing across 45 suites).
- **Completed:** Level 10.0 (Predictive Air Quality & Risk Intelligence: deterministic trend analysis and multi-horizon forecasting [6h, 12h, 24h] with recency weighting and physical damping factors [85%, 70%, 50%]; zero-floor physical constraint; strict observational eligibility [N >= 3, span >= 2h, stale telemetry rejection]; contextual weather influence analyzer with strict non-causality disclaimers; categorical uncertainty classification [high, moderate, low, insufficient_evidence]; predictive risk engine with potential deterioration risk and non-emergency disclosures; actionable preparedness recommendations across 4 categories [routine adjustment, indoor air safeguards, community vigilance, sensitive group precaution]; Migration 7 `007_predictive_air_quality_intelligence` provisioning `predictive_forecasts` and `predictive_risk_assessments` with 5 query indexes; 5 API endpoints with rate limiting, 32KB payload check, CSRF origin verification, and Node.js runtime; interactive Next.js App Router client dashboard at `/predictive-intelligence` with Recharts composed chart visually distinguishing historical from projected values; 41 new unit and integration tests; 598 total tests passing across 47 suites).
- **Completed:** Level 10.0.1 (Predictive Scientific Integrity, Forecast Validation & Risk Classification Audit: formal integration of official CPCB 2014 6-tier PM2.5 sub-index breakpoints [Good 0–30, Satisfactory 31–60, Moderate 61–90, Poor 91–120, Very Poor 121–250, Severe >250 µg/m³] with boundary testing including decimal transitions; enforced distinction between single-pollutant sub-indices and composite official CPCB AQI [mandating >= 3 pollutants including PM2.5/PM10 over 24-hr averaging periods]; separated US EPA 40 CFR Part 58 benchmarks with full document citations; classified damping factors as application-defined heuristic parameters [removing ungrounded atmospheric physics/conservation-of-mass claims] and added damping sensitivity evaluations; implemented illustrative uncalibrated uncertainty ranges with volatility and horizon scaling, safe non-negative floors, and explicit non-coverage disclaimers; corrected weather classification requiring verified vertical sounding data before declaring confirmed inversions, and classifying calm conditions as stagnation potential; built a reproducible retrospective backtesting engine with zero future-data leakage, target horizon pairing, MAE/RMSE thresholds [N >= 3], and comprehensive sample accounting; added endpoint `GET /api/predictive/backtest`; 19 new unit and integration tests; 617 total tests passing across 48 suites).
- **Completed:** Level 10.0.2 (Forecast Validation, Averaging-Period Integrity & Final Scientific Verification: complete US EPA 2018 7-tier PM2.5 AQI breakpoint classification under 40 CFR Part 58 Appendix G Table 2 distinguishing Hazardous AQI 301–400 from 401–500 with boundary testing across all 7 transitions; mandatory CPCB 24-hour averaging standard safeguards enforcing 75% completeness threshold [>= 18 hours in 24h], rejecting short-term instantaneous projections, and strictly prohibiting fabrication or interpolation of missing hours; explicit separation of observed 24-hour averages from time-integrated projected 24-hour averages; enhanced HistoricalBacktestingEngine with rolling-origin walk-forward evaluation, zero future-data leakage, cohort homogeneity checks [rejecting mixed pollutants, stations, units, or averaging periods], configurable cadence-dependent matching tolerance [±45 min for hourly cadence], and 4-tier validation status classification [insufficient_validation_data for N < 3, exploratory_metrics for 3 <= N < 12, validation_data_available for 12 <= N < 24, performance_evaluated for N >= 24]; upgraded client dashboard with backtesting status card, sample accounting, and averaging eligibility disclosures; 19 new unit tests; 636 total tests passing across 49 suites).
- **Completed:** Level 10.0.3 (Final Predictive Release Certification & Regulatory Integrity: resolved all CPCB terminology ambiguity across UI and APIs; certified persistence baseline skill score calculations against zero, identical, near-equal, negative, and empty evaluation cohorts without division-by-zero or NaN; validated one-to-one paired matching edge cases; 13 new unit tests; 649 total tests passing across 49 suites).
- **Completed:** Level 11.0 (Production Reliability, Observability & Deployment Readiness: dual-tier health checks with fast liveness `/api/health?type=liveness` and deep database readiness `/api/health?type=readiness`; request correlation with `x-correlation-id` and `x-request-id` header validation and length bounds [<=64 chars, CRLF injection defense]; structured JSON logging with multi-layered secret, token, prompt, email, and coordinate redaction; resilient upstream invocation via `withBoundedRetry` with exponential backoff, randomized jitter, cumulative timeout budget, AbortSignal cancellation, and fast-fail 4xx abort integrated directly into OpenWeatherProvider and Gemini assistant services; robust request parsing via `safeParseJson` returning 400 `INVALID_JSON`; SQLite durability verification with WAL mode, `busy_timeout = 5000ms`, `foreign_keys = ON`, idempotent migrations, hot online backup via `VACUUM INTO`, and physical integrity checks; explicit architectural classification of ephemeral serverless runtimes as incompatible with persistent SQLite workloads; comprehensive production deployment guide in `docs/DEPLOYMENT_GUIDE.md`; 31 production reliability unit and adversarial tests; 680 total tests passing across 50 suites).
- **Completed:** Level 11.0.1 (Final Production Reliability Closure & Release Certification: certified Gemini POST retry safety with strict 4-category error taxonomy, classifying 400/401/403/404/429/RESOURCE_EXHAUSTED and ambiguous transport drops as non-retryable while permitting bounded single retry only on provider-confirmed 503/UNAVAILABLE rejections; deployed restrictive production Content-Security-Policy header in next.config.mjs without unsafe-eval; clarified SQLite synchronous=NORMAL durability mechanics and backup atomicity with pre-swap PRAGMA integrity_check validation; expanded production reliability test suite to 38 unit and integration tests; 687 total tests passing across 50 suites with 0 failures).
- **Status:** Level 11.0.1 Completed, certified, and fully verified. Clean build, 687 passing tests across 50 suites, zero TypeScript errors, zero ESLint warnings. Release Decision: CONDITIONALLY APPROVED (SQLite requires persistent volume single-instance container hosting; multi-instance serverless deployments require Turso or PostgreSQL).

#Made by Harshit Mohanta




