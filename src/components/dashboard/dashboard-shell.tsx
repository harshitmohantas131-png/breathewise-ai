"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAirQuality } from "@/hooks/use-air-quality";
import {
  MONITORED_URBAN_CENTERS,
} from "@/lib/aq/location-resolver";
import {
  Wind,
  ShieldCheck,
  Activity,
  AlertTriangle,
  RefreshCw,
  KeyRound,
  Info,
  MapPin,
  Clock,
  Gauge,
  Leaf,
  ArrowRight,
} from "lucide-react";
import { OpenWeatherAQIIndex } from "@/types/aqi";

const openWeatherIndexLabels: Record<
  OpenWeatherAQIIndex,
  { label: string; variant: "good" | "moderate" | "unhealthySensitive" | "unhealthy" | "veryUnhealthy" }
> = {
  1: { label: "1 — Good", variant: "good" },
  2: { label: "2 — Fair", variant: "moderate" },
  3: { label: "3 — Moderate", variant: "unhealthySensitive" },
  4: { label: "4 — Poor", variant: "unhealthy" },
  5: { label: "5 — Very Poor", variant: "veryUnhealthy" },
};

export function DashboardShell() {
  const [selectedCenterId, setSelectedCenterId] = useState<string>("delhi-central");
  const [trackedEcoCount, setTrackedEcoCount] = useState<number>(0);

  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        const stored = localStorage.getItem("breathewise_selected_eco_actions");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setTrackedEcoCount(parsed.length);
          }
        }
      }
    } catch {
      // Ignore localStorage read errors
    }
  }, []);

  const defaultCenter =
    MONITORED_URBAN_CENTERS.find((c) => c.id === selectedCenterId) ||
    MONITORED_URBAN_CENTERS[0];

  const { data, isLoading, error, errorCode, refetch } = useAirQuality({
    latitude: defaultCenter.latitude,
    longitude: defaultCenter.longitude,
  });

  const handleCityChange = (centerId: string) => {
    setSelectedCenterId(centerId);
    const center = MONITORED_URBAN_CENTERS.find((c) => c.id === centerId);
    if (center) {
      refetch({ latitude: center.latitude, longitude: center.longitude });
    }
  };

  return (
    <div className="space-y-6">
      {/* Location Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white border border-border/80 rounded-xl shadow-xs">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-forest-700" />
          <span className="text-xs font-semibold text-charcoal-700">Monitored Urban Sector:</span>
          <select
            value={selectedCenterId}
            onChange={(e) => handleCityChange(e.target.value)}
            className="text-xs font-medium border border-border rounded-md px-2.5 py-1.5 bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-forest-600"
            aria-label="Select urban monitoring sector"
          >
            {MONITORED_URBAN_CENTERS.map((center) => (
              <option key={center.id} value={center.id}>
                {center.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => refetch()}
            disabled={isLoading}
            className="h-8 gap-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin text-forest-700" : ""}`} />
            <span>{isLoading ? "Fetching Telemetry..." : "Refresh Telemetry"}</span>
          </Button>
        </div>
      </div>

      {/* STATE 1: MISSING CONFIGURATION / API KEY GUIDANCE */}
      {errorCode === "CONFIG_ERROR" && (
        <Card className="border-amber-300 bg-amber-50/50 shadow-xs">
          <CardHeader>
            <div className="flex items-center gap-2 text-amber-900">
              <KeyRound className="h-5 w-5 text-amber-700" />
              <CardTitle className="text-base">OpenWeather API Key Setup Required</CardTitle>
            </div>
            <CardDescription className="text-amber-800">
              Live telemetry is active in Level 1, but requires an OpenWeather API key on the server.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-amber-900 leading-relaxed">
            <p>
              To protect scientific accuracy and security, BreatheWiseAI never fabricates live air quality data.
              Configure your server environment to display live readings:
            </p>
            <ol className="list-decimal pl-5 space-y-1 font-mono text-[11px] bg-white/70 p-3 rounded-lg border border-amber-200">
              <li>Sign up for a free account at openweathermap.org</li>
              <li>Generate an API key under your OpenWeather account dashboard</li>
              <li>Create a <span className="font-semibold text-amber-950">.env.local</span> file inside the <span className="font-semibold text-amber-950">breathewise-ai</span> directory</li>
              <li>Add: <span className="font-semibold text-amber-950">OPENWEATHER_API_KEY=your_key_here</span></li>
              <li>Restart the development server (<span className="font-semibold">npm run dev</span>) and refresh this view</li>
            </ol>
          </CardContent>
        </Card>
      )}

      {/* STATE 2: GENERAL ERROR */}
      {error && errorCode !== "CONFIG_ERROR" && (
        <Card className="border-rose-200 bg-rose-50/40 shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2 text-rose-900">
              <AlertTriangle className="h-5 w-5 text-rose-600" />
              <CardTitle className="text-base">Unable to Retrieve Live Air Quality Data</CardTitle>
            </div>
            <CardDescription className="text-rose-700">{error}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" onClick={() => refetch()} className="text-xs">
              Try Again
            </Button>
          </CardContent>
        </Card>
      )}

      {/* STATE 3: LOADING SKELETON */}
      {isLoading && !data && (
        <Card className="border-forest-200 animate-pulse">
          <CardHeader>
            <div className="h-6 w-48 bg-muted rounded mb-2"></div>
            <div className="h-4 w-72 bg-muted/60 rounded"></div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-20 bg-muted/40 rounded-lg"></div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* STATE 4: SUCCESSFUL TELEMETRY DISPLAY */}
      {data && (
        <>
          {/* Main Hero Telemetry Card */}
          <Card className="border-forest-200 bg-gradient-to-r from-forest-50/60 via-mint-50/20 to-background shadow-xs">
            <CardHeader className="flex flex-col md:flex-row md:items-center justify-between pb-3 gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-forest-800">
                    Live Air Pollution Telemetry
                  </span>
                  {data.metadata?.rawProviderIndex && (
                    <Badge
                      variant={openWeatherIndexLabels[data.metadata.rawProviderIndex].variant}
                      className="font-semibold uppercase tracking-wide text-xs"
                    >
                      OpenWeather Index {openWeatherIndexLabels[data.metadata.rawProviderIndex].label}
                    </Badge>
                  )}
                  <Badge variant="outline" className="text-[11px] bg-white">
                    Provider: {data.provider}
                  </Badge>
                </div>
                <CardTitle className="text-2xl text-forest-950 font-heading">
                  {data.location.city || defaultCenter.label}
                </CardTitle>
                <div className="flex items-center gap-3 text-xs text-charcoal-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-forest-600" />
                    {data.location.latitude.toFixed(4)}°N, {data.location.longitude.toFixed(4)}°E
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3 text-forest-600" />
                    Observed: {new Date(data.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-start md:items-end justify-center p-3 bg-white/80 border border-border/80 rounded-xl">
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                  Indicative PM2.5 Sub-Index
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold text-forest-950">
                    {data.metadata?.indicativeSubIndices?.cpcbPM25SubIndex ?? "—"}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">/ 500</span>
                </div>
                <span className="text-[10px] text-charcoal-500">
                  EPA Equivalent: {data.metadata?.indicativeSubIndices?.usEpaPM25AQI ?? "—"}
                </span>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Health Action Recommendation */}
              <div className="p-3 bg-white/90 border border-forest-100 rounded-lg text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-forest-900">
                  <ShieldCheck className="h-4 w-4 text-forest-700" />
                  <span>Protective Health Recommendation</span>
                </div>
                <p className="text-charcoal-700 leading-relaxed">
                  {data.healthRecommendations.generalPopulation}
                </p>
                {data.healthRecommendations.maskRecommended && (
                  <p className="text-rose-700 font-medium pt-0.5">
                    • N95 / FFP2 particulate respirator recommended for outdoor transit.
                  </p>
                )}
              </div>

              {/* Pollutant Concentration Breakdown */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-2 flex items-center gap-1.5">
                  <Gauge className="h-3.5 w-3.5 text-forest-700" />
                  <span>Real-Time Pollutant Concentrations ({data.metadata?.pollutantUnits.pm25 || "µg/m³"})</span>
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  <div className="p-2.5 rounded-lg border bg-white shadow-2xs">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground">PM2.5 (Fine)</span>
                    <div className="text-base font-bold text-forest-950">{data.pollutants.pm25} <span className="text-[10px] font-normal text-muted-foreground">µg/m³</span></div>
                  </div>
                  <div className="p-2.5 rounded-lg border bg-white shadow-2xs">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground">PM10 (Coarse)</span>
                    <div className="text-base font-bold text-forest-950">{data.pollutants.pm10} <span className="text-[10px] font-normal text-muted-foreground">µg/m³</span></div>
                  </div>
                  <div className="p-2.5 rounded-lg border bg-white shadow-2xs">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground">NO2 (Dioxide)</span>
                    <div className="text-base font-bold text-forest-950">{data.pollutants.no2} <span className="text-[10px] font-normal text-muted-foreground">µg/m³</span></div>
                  </div>
                  <div className="p-2.5 rounded-lg border bg-white shadow-2xs">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground">SO2 (Dioxide)</span>
                    <div className="text-base font-bold text-forest-950">{data.pollutants.so2} <span className="text-[10px] font-normal text-muted-foreground">µg/m³</span></div>
                  </div>
                  <div className="p-2.5 rounded-lg border bg-white shadow-2xs">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground">CO (Monoxide)</span>
                    <div className="text-base font-bold text-forest-950">{data.pollutants.co} <span className="text-[10px] font-normal text-muted-foreground">µg/m³</span></div>
                  </div>
                  <div className="p-2.5 rounded-lg border bg-white shadow-2xs">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground">O3 (Ozone)</span>
                    <div className="text-base font-bold text-forest-950">{data.pollutants.o3} <span className="text-[10px] font-normal text-muted-foreground">µg/m³</span></div>
                  </div>
                </div>
              </div>

              {/* Scientific Transparency Notice */}
              <div className="p-2.5 bg-offwhite-surface/80 rounded-lg border border-border/80 text-[11px] text-charcoal-600 flex items-start gap-2">
                <Info className="h-4 w-4 text-forest-700 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <span className="font-semibold text-forest-950">Scientific Transparency:</span> OpenWeather provides instantaneous sensor telemetry. Under India Central Pollution Control Board (CPCB) standards, official NAQI certification mandates 24-hour time-weighted averaging. The values displayed above represent instantaneous concentrations and sub-indices to guide immediate daytime exposure decisions.
                </p>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Grid of Planned Future Layer Foundation Panels */}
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
            {data ? (
              <span className="text-forest-700 font-medium">
                Live OpenWeather telemetry active for {data.location.city || "selected area"}. Routine AI scheduling will activate in Level 2.
              </span>
            ) : (
              "Foundation ready. Ingestion pipeline established."
            )}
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
            {data ? (
              <span className="text-forest-700 font-medium">
                Outdoor particulate baseline: {data.pollutants.pm25} µg/m³. Purifier scheduling will activate in Level 3.
              </span>
            ) : (
              "Foundation ready. Room volume calculation models established."
            )}
          </CardContent>
        </Card>

        <Card className="border-forest-200 bg-gradient-to-br from-forest-50/40 to-white flex flex-col justify-between">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-forest-800">
                <Leaf className="h-4 w-4 text-forest-700" />
                <CardTitle className="text-base">Sustainable Impact</CardTitle>
              </div>
              <Badge variant="outline" className="text-[10px] bg-forest-50 text-forest-800 border-forest-200">
                Level 5 Active
              </Badge>
            </div>
            <CardDescription>
              Avoided greenhouse gas emissions ledger & eco-habit planner.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs space-y-3">
            {trackedEcoCount > 0 ? (
              <div className="p-2.5 rounded bg-white border border-forest-100 space-y-1">
                <span className="text-[10px] uppercase font-semibold text-forest-700 block">
                  Active Eco-Actions
                </span>
                <span className="text-lg font-bold text-forest-950">
                  {trackedEcoCount} Actions Tracked
                </span>
                <p className="text-[11px] text-muted-foreground">
                  View your deterministic emissions ledger and customized plan.
                </p>
              </div>
            ) : (
              <p className="text-muted-foreground leading-relaxed">
                Explore empirical carbon reduction models across commute transit, AC 24°C setpoints, and packaging waste.
              </p>
            )}

            <Link
              href="/sustainable-impact"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-800 hover:text-forest-950 transition-colors pt-1"
            >
              <span>Open Impact Analyzer</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
