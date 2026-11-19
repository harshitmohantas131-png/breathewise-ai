# BreatheWiseAI — Design System & Visual Foundation

**Direction:** Premium Environmental Technology Platform  
**Keywords:** Forest Green, Mint, Off-white, Charcoal, Minimalist, Data-Dense, Highly Accessible.

---

## 1. Color Palette & Semantic Tokens

### 1.1 Brand Palette
| Name | Hex Code | HSL / Variable | Intended Application |
| :--- | :--- | :--- | :--- |
| **Forest 900** | `#1B3A2F` | `hsl(158, 36%, 17%)` | Primary brand color, headers, primary buttons, sidebar active states |
| **Forest 800** | `#204637` | `hsl(158, 37%, 20%)` | Dark mode surface borders, high-contrast badges |
| **Forest 50**  | `#F0F7F4` | `hsl(150, 30%, 96%)` | Subtle card background tints, badge backgrounds |
| **Mint 500**   | `#10B981` | `hsl(158, 64%, 45%)` | Positive environmental accents, CTA highlights, good air status |
| **Mint 300**   | `#6EE7B7` | `hsl(156, 72%, 67%)` | Icon accents against dark forest backgrounds |
| **Mint 100**   | `#D1FAE5` | `hsl(152, 76%, 90%)` | Secondary action surfaces, pill highlights |
| **Off-White**  | `#F9FAF8` | `hsl(120, 14%, 98%)` | Primary light canvas background |
| **Charcoal 950**| `#0F172A`| `hsl(222, 47%, 11%)` | Primary typography and headings |
| **Charcoal 600**| `#475569`| `hsl(215, 16%, 47%)` | Secondary / muted body copy |

### 1.2 Air Quality Scale Semantic Colors
Following standard EPA levels adapted with accessible high-contrast text pairings:

| AQI Level | Numeric Range | Background Hex | Text Hex | Semantic Variant |
| :--- | :--- | :--- | :--- | :--- |
| **Good** | 0 – 50 | `#ECFDF5` | `#065F46` | `variant="good"` |
| **Moderate** | 51 – 100 | `#FFFBEB` | `#92400E` | `variant="moderate"` |
| **Unhealthy for Sensitive** | 101 – 150 | `#FFF7ED` | `#9A3412` | `variant="unhealthySensitive"` |
| **Unhealthy** | 151 – 200 | `#FEF2F2` | `#991B1B` | `variant="unhealthy"` |
| **Very Unhealthy** | 201 – 300 | `#F5F3FF` | `#5B21B6` | `variant="veryUnhealthy"` |
| **Hazardous** | 301+ | `#450A0A` | `#FEE2E2` | `variant="hazardous"` |

---

## 2. Typography

- **Primary Font:** Inter (variable sans-serif with tabular numeric figures for real-time telemetry).
- **Heading Font:** Inter Display (semibold/bold tracking `-0.025em`).
- **Monospace Font:** JetBrains Mono / SFMono (for pollutant concentrations, coordinates, and telemetry readings).

---

## 3. Component Conventions

1. **Card Architecture (`src/components/ui/card.tsx`):**
   - Clean white or surface-offwhite backgrounds with delicate 1px border (`border-border`).
   - Rounded corners using `rounded-xl` (`0.625rem`).
   - Gentle shadow (`shadow-xs` / `shadow-sm`) to maintain minimal, professional aesthetic.

2. **Buttons (`src/components/ui/button.tsx`):**
   - Brand variants: `variant="forest"` (primary), `variant="secondary"` (mint tint), `variant="outline"`.
   - Micro-interactions: scale hover `group-hover:scale-105` and subtle transitions.

3. **Status Badges (`src/components/ui/badge.tsx`):**
   - Color-coded to standard EPA thresholds with border and text contrast compliant with WCAG 2.1 AA.

4. **Responsive-First Layout:**
   - Desktop: Persistent left-hand collapsible sidebar (`Sidebar`) + sticky top navigation (`Navbar`).
   - Mobile: Fluid top navigation with touch-friendly tap targets (minimum 44px).

