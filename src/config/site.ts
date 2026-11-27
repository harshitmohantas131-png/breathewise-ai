export interface NavItem {
  title: string;
  href: string;
  iconName: string;
  description: string;
}

export const siteConfig = {
  name: "BreatheWiseAI",
  tagline: "Breathe smarter. Live cleaner.",
  description:
    "A GenAI-powered assistant that empowers families and communities to navigate severe winter smog and urban air pollution with actionable routines, indoor air improvements, and quantifiable emission reductions.",
  url: "https://breathewise.ai",
  links: {
    github: "https://github.com/breathewise-ai/breathewise-ai",
  },
  navigation: [
    {
      title: "Dashboard",
      href: "/dashboard",
      iconName: "LayoutDashboard",
      description: "Real-time air quality index, hourly trends, and community alerts.",
    },
    {
      title: "AI Assistant",
      href: "/assistant",
      iconName: "Sparkles",
      description: "GenAI conversational guidance for pollution navigation and lifestyle advice.",
    },
    {
      title: "Daily Routine",
      href: "/daily-routine",
      iconName: "CalendarDays",
      description: "Smart low-emission routines and pollution exposure optimization.",
    },
    {
      title: "Indoor Air",
      href: "/indoor-air",
      iconName: "Home",
      description: "Indoor air quality monitoring, HEPA purifier schedules, and ventilation.",
    },
    {
      title: "Sustainable Impact",
      href: "/sustainable-impact",
      iconName: "Leaf",
      description: "Track your avoided emissions, clean commute miles, and community footprint.",
    },
    {
      title: "Community Insights",
      href: "/community-insights",
      iconName: "Users",
      description: "Community monitoring network, localized exposure, and neighborhood comparisons.",
    },
    {
      title: "Community Actions",
      href: "/community-actions",
      iconName: "Megaphone",
      description: "Community pollution response, collective action plans, and local sustainability campaigns.",
    },
    {
      title: "Intervention Outcomes",
      href: "/community-outcomes",
      iconName: "Activity",
      description: "Evidence-driven evaluation of community clean-air interventions and outcomes.",
    },
    {
      title: "Predictive Intelligence",
      href: "/predictive-intelligence",
      iconName: "TrendingUp",
      description: "Near-term predictive air quality trends, risk assessments, and preparedness recommendations.",
    },
    {
      title: "Settings",
      href: "/settings",
      iconName: "Settings",
      description: "Location preferences, health sensitivity profiles, and notification preferences.",
    },
  ] satisfies NavItem[],
  defaultLocation: {
    city: "New Delhi",
    country: "India",
    latitude: 28.6139,
    longitude: 77.209,
  },
};

export type SiteConfig = typeof siteConfig;

