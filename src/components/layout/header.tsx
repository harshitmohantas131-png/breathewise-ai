import { MapPin, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface HeaderProps {
  title: string;
  description?: string;
  locationName?: string;
}

export function Header({
  title,
  description,
  locationName = "New Delhi, India",
}: HeaderProps) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-border/60 gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-forest-950 font-heading">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-charcoal-500 mt-1">{description}</p>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-1.5 text-xs text-charcoal-600 bg-white border border-border px-3 py-1.5 rounded-md shadow-xs">
          <MapPin className="h-3.5 w-3.5 text-forest-600" />
          <span className="font-medium">{locationName}</span>
        </div>
        <Badge variant="mint" className="gap-1 py-1">
          <ShieldAlert className="h-3 w-3 text-mint-700" />
          <span>Active Monitoring</span>
        </Badge>
      </div>
    </div>
  );
}

