import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { AQIBadge } from "@/components/air-quality/aqi-badge";
import { Wind, ShieldCheck, Activity, AlertTriangle } from "lucide-react";

export function DashboardShell() {
  return (
    <div className="space-y-6">
      {/* Top Banner Alert Card */}
      <Card className="border-forest-200/80 bg-gradient-to-r from-forest-50/70 via-mint-50/30 to-background shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-forest-700">
                Urban Smog Intelligence
              </span>
              <AQIBadge category="moderate" aqiValue={85} />
            </div>
            <CardTitle className="text-xl text-forest-950">
              Air Quality & Exposure Overview
            </CardTitle>
          </div>
          <div className="h-10 w-10 rounded-full bg-forest-100 flex items-center justify-center text-forest-800">
            <Wind className="h-5 w-5" />
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-charcoal-600 max-w-2xl leading-relaxed">
            Real-time multi-pollutant monitoring and GenAI recommendation engine are initialized.
            Ready for provider connection and real-time sensor streams in Level 1.
          </p>
        </CardContent>
      </Card>

      {/* Grid of Key Feature Foundation Panels */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2 text-forest-800">
              <Activity className="h-4 w-4" />
              <CardTitle className="text-base">Daily Routine Optimization</CardTitle>
            </div>
            <CardDescription>
              Smart schedule re-alignment based on hourly AQI predictions.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Foundation ready for route planning and commute time adjustment.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2 text-forest-800">
              <ShieldCheck className="h-4 w-4" />
              <CardTitle className="text-base">Indoor Air Quality Index</CardTitle>
            </div>
            <CardDescription>
              HEPA purifier runtime schedules and safe ventilation windows.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Foundation ready for room volume calculation and thermal inversion alerts.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2 text-forest-800">
              <AlertTriangle className="h-4 w-4" />
              <CardTitle className="text-base">Sustainable Impact Metric</CardTitle>
            </div>
            <CardDescription>
              Avoided emissions ledger and community action score.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Calculation models established for CO2e and particulate footprint tracking.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

