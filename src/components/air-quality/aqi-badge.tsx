import { Badge } from "@/components/ui/badge";
import { AQICategory } from "@/types/aqi";

interface AQIBadgeProps {
  category: AQICategory;
  aqiValue?: number;
}

const categoryLabels: Record<AQICategory, { label: string; variant: "good" | "moderate" | "unhealthySensitive" | "unhealthy" | "veryUnhealthy" | "hazardous" }> = {
  good: { label: "Good", variant: "good" },
  moderate: { label: "Moderate", variant: "moderate" },
  "unhealthy-sensitive": { label: "Unhealthy for Sensitive", variant: "unhealthySensitive" },
  unhealthy: { label: "Unhealthy", variant: "unhealthy" },
  "very-unhealthy": { label: "Very Unhealthy", variant: "veryUnhealthy" },
  hazardous: { label: "Hazardous", variant: "hazardous" },
};

export function AQIBadge({ category, aqiValue }: AQIBadgeProps) {
  const item = categoryLabels[category] || categoryLabels.moderate;
  return (
    <Badge variant={item.variant} className="font-semibold uppercase tracking-wide">
      {aqiValue !== undefined ? `${aqiValue} • ` : ""}
      {item.label}
    </Badge>
  );
}

