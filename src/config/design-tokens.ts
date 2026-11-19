/**
 * BreatheWiseAI Design System Tokens
 *
 * Theme Direction: Premium environmental technology platform.
 * Palette: Forest Green, Mint, Off-white, and Charcoal.
 */

export const designTokens = {
  colors: {
    brand: {
      forest: {
        dark: "#1B3A2F",
        base: "#265844",
        light: "#418B6A",
      },
      mint: {
        vibrant: "#10B981",
        accent: "#34D399",
        soft: "#D1FAE5",
        subtle: "#ECFDF5",
      },
      charcoal: {
        deep: "#0F172A",
        slate: "#1E293B",
        body: "#334155",
        muted: "#64748B",
      },
      offwhite: {
        canvas: "#F9FAF8",
        surface: "#F3F5F2",
        card: "#FFFFFF",
      },
    },
    aqi: {
      good: {
        range: "0 - 50",
        label: "Good",
        color: "#10B981",
        bg: "#ECFDF5",
        text: "#065F46",
        description: "Air quality is satisfactory, and air pollution poses little or no risk.",
      },
      moderate: {
        range: "51 - 100",
        label: "Moderate",
        color: "#F59E0B",
        bg: "#FFFBEB",
        text: "#92400E",
        description: "Air quality is acceptable. However, unusually sensitive people should take care.",
      },
      unhealthySensitive: {
        range: "101 - 150",
        label: "Unhealthy for Sensitive Groups",
        color: "#F97316",
        bg: "#FFF7ED",
        text: "#9A3412",
        description: "Members of sensitive groups may experience health effects.",
      },
      unhealthy: {
        range: "151 - 200",
        label: "Unhealthy",
        color: "#EF4444",
        bg: "#FEF2F2",
        text: "#991B1B",
        description: "Everyone may begin to experience health effects.",
      },
      veryUnhealthy: {
        range: "201 - 300",
        label: "Very Unhealthy",
        color: "#8B5CF6",
        bg: "#F5F3FF",
        text: "#5B21B6",
        description: "Health alert: The risk of health effects is increased for everyone.",
      },
      hazardous: {
        range: "301+",
        label: "Hazardous",
        color: "#7F1D1D",
        bg: "#450A0A",
        text: "#FEE2E2",
        description: "Health warning of emergency conditions: entire population is likely to be affected.",
      },
    },
  },
  typography: {
    fontFamilies: {
      sans: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif",
      heading: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif",
      mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    },
    weights: {
      regular: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
  },
  borderRadius: {
    sm: "0.25rem",
    md: "0.5rem",
    lg: "0.625rem",
    xl: "0.75rem",
    full: "9999px",
  },
  shadows: {
    subtle: "0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px 0 rgba(0, 0, 0, 0.03)",
    card: "0 4px 6px -1px rgba(27, 58, 47, 0.04), 0 2px 4px -1px rgba(27, 58, 47, 0.02)",
    elevated: "0 10px 15px -3px rgba(27, 58, 47, 0.08), 0 4px 6px -2px rgba(27, 58, 47, 0.03)",
  },
} as const;

export type DesignTokens = typeof designTokens;

