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
6. **User Preferences & Health Profile (`/settings`)**: Health condition profiles (e.g. pediatric, asthma) for tailored alerts.

---

## 5. Security & Secret Isolation Principles

- **Zero Secret Exposure to Client Bundles:** All Gemini and AQI provider API keys reside strictly on the server. No secret variables are ever prefixed with `NEXT_PUBLIC_`.
- **Runtime Client Guard:** `src/lib/ai/gemini-client.ts` enforces server-only execution, actively throwing an error if invoked in browser contexts.
- **Git Protection:** `.gitignore` excludes all `.env`, `.env.local`, and credential files.
- **Schema Validation:** Every API boundary validates inputs with Zod schemas to prevent payload tampering.

---

## 6. Provider-Independent AQI Architecture & Scientific Scale Integrity

The frontend and business core never couple to specific 3rd-party APIs. All telemetry flows through the `IAirQualityProvider` contract:

```typescript
export interface IAirQualityProvider {
  readonly providerName: string;
  getCurrentAirQuality(coords: { latitude: number; longitude: number }): Promise<AirQualityReading>;
  getHourlyForecast(coords: { latitude: number; longitude: number }, hours?: number): Promise<HourlyForecastItem[]>;
  resolveLocation(coords: { latitude: number; longitude: number }): Promise<GeoLocation>;
}
```

### Scientific Scales Distinctly Managed:
1. **India CPCB NAQI (0-500+):** 6 official tiers (*Good, Satisfactory, Moderate, Poor, Very Poor, Severe*) calibrated to Indian meteorological and urban smog standards.
2. **US EPA AQI (0-500):** 6 tiers (*Good, Moderate, Unhealthy for Sensitive, Unhealthy, Very Unhealthy, Hazardous*).
3. **OpenWeather API Qualitative Rating (1-5):** Evaluated strictly as a secondary qualitative indicator; raw concentrations are converted through the CPCB or US EPA interpolation formulas rather than conflating 1-5 with 0-500 AQI.

This guarantees seamless switching between OpenWeather, IQAir, WAQI, or government sensors without changing a single UI component or confusing scientific metrics.

---

## 7. Quality Baseline & Verification Scripts

```bash
# Type checking (TypeScript Strict Mode)
npm run typecheck

# Code quality & Next.js Core Web Vitals
npm run lint

# Unit & Integration Tests (Vitest)
npm run test

# End-to-End Tests (Playwright)
npm run test:e2e

# Production Build
npm run build
```

---

## 8. Current Status & Next Steps

- **Completed:** Level 0 (Foundation Architecture, Design System Tokens, Security Guardrails, Configuration, Baseline Tests).
- **Next Layer (Level 1):** Real-time AQI Provider Integration & Telemetry Pipeline.

