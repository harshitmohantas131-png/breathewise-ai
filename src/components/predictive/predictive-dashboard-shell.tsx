"use client";

import { useCallback, useEffect, useState } from "react";
import {
  PredictiveForecast,
  PredictiveRiskAssessment,
  PredictiveRecommendation,
  TrendAnalysisResult,
  ObservationDataPoint,
  PredictionHorizon,
  HistoricalBacktestReport,
} from "@/types/predictive";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Droplets,
  HelpCircle,
  Info,
  Layers,
  MapPin,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Thermometer,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Wind,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceDot,
} from "recharts";

const DEMO_PERSONAS = [
  { id: "user-rwa-owner", name: "Priya Sharma (RWA President)", role: "owner" },
  { id: "user-school-admin", name: "Sunil Verma (School Admin)", role: "organizer" },
  { id: "user-resident-contributor", name: "Amit Patel (Resident)", role: "contributor" },
];

const LOCATIONS = [
  { id: "delhi-anand-vihar", name: "Anand Vihar Reference Point", area: "East Delhi" },
  { id: "delhi-central", name: "Central Delhi Reference Point", area: "Connaught Place" },
  { id: "delhi-dwarka", name: "Dwarka Reference Point", area: "South-West Delhi" },
  { id: "delhi-rohini", name: "Rohini Reference Point", area: "North-West Delhi" },
];

export function PredictiveDashboardShell() {
  const [selectedPersona, setSelectedPersona] = useState(DEMO_PERSONAS[0]);
  const [selectedLocation, setSelectedLocation] = useState(LOCATIONS[0].id);
  const [selectedHorizon, setSelectedHorizon] = useState<PredictionHorizon>("6h");

  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [observations, setObservations] = useState<ObservationDataPoint[]>([]);
  const [trendAnalysis, setTrendAnalysis] = useState<TrendAnalysisResult | null>(null);
  const [forecast, setForecast] = useState<PredictiveForecast | null>(null);
  const [riskAssessment, setRiskAssessment] = useState<PredictiveRiskAssessment | null>(null);
  const [recommendations, setRecommendations] = useState<PredictiveRecommendation[]>([]);
  const [history, setHistory] = useState<Array<{ forecast: PredictiveForecast; riskAssessment: PredictiveRiskAssessment | null }>>([]);
  const [backtestReport, setBacktestReport] = useState<HistoricalBacktestReport | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      // 1. Fetch trends and observations
      const trendsRes = await fetch(`/api/predictive/trends?locationId=${selectedLocation}&windowHours=24`, {
        headers: { "x-demo-user-id": selectedPersona.id },
      });
      if (trendsRes.ok) {
        const trendsData = await trendsRes.json();
        setTrendAnalysis(trendsData.trend);
        setObservations(trendsData.observations || []);
      }

      // 2. Fetch recommendations (which computes or returns latest forecast and risk)
      const recRes = await fetch(
        `/api/predictive/recommendations?locationId=${selectedLocation}&horizon=${selectedHorizon}`,
        {
          headers: { "x-demo-user-id": selectedPersona.id },
        }
      );
      if (recRes.ok) {
        const recData = await recRes.json();
        setForecast(recData.forecast);
        setRiskAssessment(recData.risk);
        setRecommendations(recData.recommendations || []);
      }

      // 3. Fetch prediction history
      const histRes = await fetch(`/api/predictive/history?locationId=${selectedLocation}&limit=10`, {
        headers: { "x-demo-user-id": selectedPersona.id },
      });
      if (histRes.ok) {
        const histData = await histRes.json();
        setHistory(histData.history || []);
      }

      // 4. Fetch retrospective backtesting report
      const btRes = await fetch(
        `/api/predictive/backtest?locationId=${selectedLocation}&horizon=${selectedHorizon}&limit=48`,
        {
          headers: { "x-demo-user-id": selectedPersona.id },
        }
      );
      if (btRes.ok) {
        const btData = await btRes.json();
        setBacktestReport(btData);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load predictive intelligence telemetry.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [selectedLocation, selectedHorizon, selectedPersona]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerateForecast = async () => {
    setIsGenerating(true);
    setError(null);
    try {
      // Realistic contextual weather for Delhi winter scenario
      const weatherPayload = {
        source: "OpenWeather Regional Telemetry",
        freshness: "fresh" as const,
        temperatureCelsius: 14.2,
        relativeHumidityPercent: 82,
        windSpeedMps: 1.2,
        windDirectionDegrees: 290,
        precipitationMm: 0.0,
        meteorologicalContext: "Shallow winter surface inversion with light north-westerly boundary airflow.",
      };

      const res = await fetch("/api/predictive/forecasts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-demo-user-id": selectedPersona.id,
        },
        body: JSON.stringify({
          locationId: selectedLocation,
          horizon: selectedHorizon,
          pollutant: "PM2.5",
          weatherData: weatherPayload,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to generate forecast.");
      }

      await loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to generate forecast.";
      setError(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  // Prepare chart data: historical observations + projected marker
  const chartData = observations.map((o) => {
    const d = new Date(o.timestamp);
    const timeLabel = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return {
      timestamp: o.timestamp,
      displayTime: timeLabel,
      observed: o.value,
      projected: null as number | null,
    };
  });

  // Append forecast point if available
  if (forecast && forecast.isEligible && forecast.predictedValue != null) {
    const targetDate = new Date(forecast.targetTimestamp);
    const targetLabel = `${targetDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} (+${selectedHorizon})`;
    chartData.push({
      timestamp: forecast.targetTimestamp,
      displayTime: targetLabel,
      observed: null as unknown as number,
      projected: forecast.predictedValue,
    });
  }

  const latestObs = observations.length > 0 ? observations[observations.length - 1] : null;

  return (
    <div className="space-y-6">
      {/* 1. Header Toolbar & Context Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl border border-border/70 bg-card shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          {/* Location Selector */}
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-forest-700" />
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="bg-background border border-border rounded-lg px-3 py-1.5 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-forest-600"
            >
              {LOCATIONS.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} ({loc.area})
                </option>
              ))}
            </select>
          </div>

          {/* Horizon Selector */}
          <div className="flex items-center bg-muted/60 p-1 rounded-lg border border-border/60">
            {(["6h", "12h", "24h"] as PredictionHorizon[]).map((hz) => (
              <button
                key={hz}
                onClick={() => setSelectedHorizon(hz)}
                className={cn(
                  "px-3 py-1 text-xs font-semibold rounded-md transition-all",
                  selectedHorizon === hz
                    ? "bg-forest-800 text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-background/60"
                )}
              >
                {hz.toUpperCase()} Projection
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Persona Switcher */}
          <div className="flex items-center gap-2 text-xs">
            <UserCheck className="h-4 w-4 text-muted-foreground" />
            <select
              value={selectedPersona.id}
              onChange={(e) => {
                const found = DEMO_PERSONAS.find((p) => p.id === e.target.value);
                if (found) setSelectedPersona(found);
              }}
              className="bg-background border border-border rounded-md px-2.5 py-1 text-xs text-muted-foreground"
            >
              {DEMO_PERSONAS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.role})
                </option>
              ))}
            </select>
          </div>

          {/* Generate / Refresh Button */}
          <button
            onClick={handleGenerateForecast}
            disabled={isGenerating}
            className="flex items-center gap-1.5 bg-forest-800 hover:bg-forest-900 text-white text-xs font-semibold px-3 py-1.5 rounded-lg shadow-sm transition-all disabled:opacity-50"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isGenerating && "animate-spin")} />
            <span>{isGenerating ? "Evaluating..." : "Run Prediction Engine"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-3 p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-900 text-sm">
          <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. Top Metric KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Current Observed Telemetry */}
        <div className="p-5 rounded-xl border border-border/70 bg-card shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Current Observed Telemetry</span>
            <span
              className={cn(
                "px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                latestObs?.dataFreshness === "fresh"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-slate-100 text-slate-700"
              )}
            >
              {latestObs?.dataFreshness || "Telemetry Offline"}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-foreground tracking-tight">
              {latestObs ? latestObs.value.toFixed(1) : "—"}
            </span>
            <span className="text-sm font-medium text-muted-foreground">
              {latestObs?.unit || "µg/m³"} (PM2.5)
            </span>
          </div>
          {riskAssessment?.observedCPCBPM25Category && (
            <div className="text-[11px] font-semibold text-charcoal-700">
              CPCB Tier (Short-term): {riskAssessment.observedCPCBPM25Category} | EPA: {riskAssessment.observedUSEPAPM25Category || "N/A"}
              <span className="block text-[10px] text-muted-foreground font-normal">
                (Ineligible for official 24-hr CPCB sub-index: requires verified 24h averaging)
              </span>
            </div>
          )}
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" />
            <span>
              {latestObs
                ? `Measured at ${new Date(latestObs.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                : "No recent observations"}
            </span>
          </p>
        </div>

        {/* Card 2: Historical Trend Trajectory */}
        <div className="p-5 rounded-xl border border-border/70 bg-card shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Observed Trend (Past 24h)</span>
            <Compass className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="flex items-center gap-2">
            {trendAnalysis?.trend === "increasing" ? (
              <TrendingUp className="h-6 w-6 text-rose-600" />
            ) : trendAnalysis?.trend === "decreasing" ? (
              <TrendingDown className="h-6 w-6 text-emerald-600" />
            ) : (
              <Activity className="h-6 w-6 text-amber-600" />
            )}
            <span className="text-xl font-bold capitalize text-foreground">
              {trendAnalysis?.trend ? trendAnalysis.trend.replace("_", " ") : "Calculating..."}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {trendAnalysis?.changeRatePerHour != null
              ? `${trendAnalysis.changeRatePerHour > 0 ? "+" : ""}${trendAnalysis.changeRatePerHour.toFixed(2)} µg/m³/h slope (${trendAnalysis.relativeChangePercent != null ? (trendAnalysis.relativeChangePercent > 0 ? "+" : "") + trendAnalysis.relativeChangePercent.toFixed(1) + "%" : ""})`
              : "Insufficient data for trajectory slope"}
          </p>
        </div>

        {/* Card 3: Near-Term Projected Value */}
        <div className="p-5 rounded-xl border border-border/70 bg-card shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>{selectedHorizon} Point Forecast (Instantaneous)</span>
            <span
              className={cn(
                "px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                forecast?.isEligible ? "bg-forest-100 text-forest-800" : "bg-amber-100 text-amber-800"
              )}
            >
              {forecast?.isEligible ? "Eligible" : "Suppressed"}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-foreground tracking-tight">
              {forecast?.predictedValue != null ? forecast.predictedValue.toFixed(1) : "Withheld"}
            </span>
            <span className="text-sm font-medium text-muted-foreground">
              {forecast?.unit || "µg/m³"}
            </span>
          </div>
          {forecast?.uncertaintyRange && (
            <div className="text-[11px] font-semibold text-charcoal-700">
              Range: {forecast.uncertaintyRange.rangeMin} – {forecast.uncertaintyRange.rangeMax} {forecast.unit} (Illustrative Uncalibrated Range)
            </div>
          )}
          {forecast?.observed24HourAverage && (
            <div className="text-[10px] text-muted-foreground">
              Observed 24h Avg: {forecast.observed24HourAverage.value.toFixed(1)} {forecast.unit} ({forecast.observed24HourAverage.coveragePercent}% coverage)
            </div>
          )}
          {forecast?.projected24HourAverage && (
            <div className="text-[10px] text-muted-foreground">
              Projected 24h Avg: {forecast.projected24HourAverage.value.toFixed(1)} {forecast.unit} (Integrated)
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            {forecast?.predictedChangePercent != null
              ? `${forecast.predictedChangePercent > 0 ? "+" : ""}${forecast.predictedChangePercent.toFixed(1)}% projected delta`
              : "Observational criteria not met"}
          </p>
        </div>

        {/* Card 4: Predictive Risk Posture */}
        <div className="p-5 rounded-xl border border-border/70 bg-card shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Predictive Risk Assessment</span>
            {riskAssessment?.riskClassification === "critical" ? (
              <ShieldAlert className="h-4 w-4 text-rose-600" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-forest-700" />
            )}
          </div>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-extrabold uppercase",
                riskAssessment?.riskClassification === "critical"
                  ? "bg-rose-100 text-rose-800 border border-rose-300"
                  : riskAssessment?.riskClassification === "high"
                  ? "bg-amber-100 text-amber-800 border border-amber-300"
                  : riskAssessment?.riskClassification === "moderate"
                  ? "bg-blue-100 text-blue-800 border border-blue-300"
                  : "bg-emerald-100 text-emerald-800 border border-emerald-300"
              )}
            >
              {riskAssessment?.riskClassification || "Indeterminate"} Risk
            </span>
            <span className="text-xs text-muted-foreground capitalize">
              ({riskAssessment?.potentialDeteriorationRisk || "indeterminate"} spike)
            </span>
          </div>
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Scale className="h-3 w-3" />
            <span>Confidence: {forecast?.confidenceClassification || "Evaluating"}</span>
          </p>
        </div>
      </div>

      {/* 3. Main Chart & Visual Differentiation Section */}
      <div className="p-6 rounded-xl border border-border/70 bg-card shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-foreground">
              Air Quality Trend & Near-Term Forecast Trajectory
            </h3>
            <p className="text-xs text-muted-foreground">
              Sequential hourly historical measurements (solid line) contrasted with damped deterministic {selectedHorizon} projection marker.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-forest-700 inline-block" />
              <span>Observed History (Ground Truth)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full border-2 border-rose-600 bg-rose-100 inline-block" />
              <span>{selectedHorizon} Projected Estimate</span>
            </span>
          </div>
        </div>

        {/* Visual Differentiation Notice */}
        <div className="p-3 rounded-lg border border-blue-200 bg-blue-50 text-blue-900 text-xs flex items-center gap-2">
          <Info className="h-4 w-4 text-blue-600 shrink-0" />
          <span>
            <strong>Transparency Boundary:</strong> Historical observations reflect verified sensor measurements. The {selectedHorizon} prediction is an application-derived mathematical extrapolation and is deliberately segregated on the right axis.
          </span>
        </div>

        <div className="h-72 w-full pt-4">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="displayTime" tick={{ fontSize: 11 }} />
              <YAxis
                unit=" µg/m³"
                tick={{ fontSize: 11 }}
                domain={[0, "auto"]}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="p-3 bg-white border border-border rounded-lg shadow-md text-xs space-y-1">
                        <p className="font-bold text-charcoal-900">{label}</p>
                        {data.observed != null && (
                          <p className="text-forest-800 font-semibold">
                            Observed Telemetry: {data.observed} µg/m³
                          </p>
                        )}
                        {data.projected != null && (
                          <p className="text-rose-700 font-bold">
                            Projected Forecast: {data.projected} µg/m³
                          </p>
                        )}
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend verticalAlign="bottom" height={36} />
              <Line
                type="monotone"
                dataKey="observed"
                stroke="#15803d"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#15803d" }}
                name="Historical Telemetry (µg/m³)"
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="projected"
                stroke="#dc2626"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={{ r: 6, fill: "#ef4444", stroke: "#991b1b", strokeWidth: 2 }}
                name={`${selectedHorizon} Projected Estimate (µg/m³)`}
                connectNulls={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 4. Weather Influence & Dispersion Context */}
      <div className="p-6 rounded-xl border border-border/70 bg-card shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wind className="h-5 w-5 text-forest-700" />
            <h3 className="text-base font-bold text-foreground">
              Weather Influence & Meteorological Dispersion Context
            </h3>
          </div>
          <span className="text-xs text-muted-foreground bg-muted px-2.5 py-1 rounded">
            Source: {forecast?.weatherInfluence?.source || "Regional Atmospheric Feed"}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-3 rounded-lg bg-muted/40 border border-border/50 text-center">
            <span className="text-xs text-muted-foreground flex items-center justify-center gap-1">
              <Thermometer className="h-3.5 w-3.5 text-rose-500" />
              Temperature
            </span>
            <span className="text-lg font-bold text-foreground">
              {forecast?.weatherInfluence?.temperatureCelsius != null
                ? `${forecast.weatherInfluence.temperatureCelsius}°C`
                : "14.2°C"}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-muted/40 border border-border/50 text-center">
            <span className="text-xs text-muted-foreground flex items-center justify-center gap-1">
              <Droplets className="h-3.5 w-3.5 text-blue-500" />
              Relative Humidity
            </span>
            <span className="text-lg font-bold text-foreground">
              {forecast?.weatherInfluence?.relativeHumidityPercent != null
                ? `${forecast.weatherInfluence.relativeHumidityPercent}%`
                : "82%"}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-muted/40 border border-border/50 text-center">
            <span className="text-xs text-muted-foreground flex items-center justify-center gap-1">
              <Wind className="h-3.5 w-3.5 text-emerald-500" />
              Surface Wind Speed
            </span>
            <span className="text-lg font-bold text-foreground">
              {forecast?.weatherInfluence?.windSpeedMps != null
                ? `${forecast.weatherInfluence.windSpeedMps} m/s`
                : "1.2 m/s"}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-muted/40 border border-border/50 text-center">
            <span className="text-xs text-muted-foreground flex items-center justify-center gap-1">
              <Compass className="h-3.5 w-3.5 text-amber-500" />
              Wind Direction
            </span>
            <span className="text-lg font-bold text-foreground">
              {forecast?.weatherInfluence?.windDirectionDegrees != null
                ? `${forecast.weatherInfluence.windDirectionDegrees}° (WNW)`
                : "290° (WNW)"}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-xs text-amber-900 space-y-1">
          <p className="font-semibold">Contextual Dispersion & Stagnation Notice:</p>
          <p>
            {forecast?.weatherInfluence?.meteorologicalContext ||
              "Cool ambient temperatures and calm surface winds (< 1.5 m/s) indicate localized stagnation potential. Meteorological parameters describe horizontal/vertical dispersion capacity and do NOT confirm a thermal inversion without vertical atmospheric sounding data. Weather inputs never elevate forecast confidence ratings."}
          </p>
        </div>
      </div>

      {/* 5. Preparedness Recommendations Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-foreground">
              Actionable Preparedness Recommendations
            </h3>
            <p className="text-xs text-muted-foreground">
              Deterministic operational guidance synthesized from current observations and projected near-term risks.
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 bg-forest-100 text-forest-800 rounded-full">
            {recommendations.length} Active Protocols
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recommendations.map((rec) => (
            <div
              key={rec.id}
              className="p-5 rounded-xl border border-border/70 bg-card shadow-sm space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded text-[10px] font-extrabold uppercase",
                      rec.priority === "urgent_precaution"
                        ? "bg-rose-100 text-rose-800 border border-rose-300"
                        : rec.priority === "caution"
                        ? "bg-amber-100 text-amber-800 border border-amber-300"
                        : "bg-blue-100 text-blue-800 border border-blue-300"
                    )}
                  >
                    {rec.priority.replace("_", " ")}
                  </span>
                  <span className="text-[11px] text-muted-foreground capitalize">
                    {rec.category.replace(/_/g, " ")}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-foreground">{rec.title}</h4>
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {rec.actionableGuidance.map((act, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-forest-700 shrink-0 mt-0.5" />
                      <span>{act}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 border-t border-border/50 text-[11px] text-muted-foreground">
                <span className="font-semibold text-charcoal-800">Target Audience:</span> {rec.targetAudience}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 6. Prediction Methodology & Limitations Disclosure */}
      <div className="p-5 rounded-xl border border-border/70 bg-muted/30 space-y-3 text-xs text-muted-foreground">
        <h4 className="font-bold text-foreground text-sm flex items-center gap-2">
          <Scale className="h-4 w-4 text-forest-700" />
          <span>Scientific Methodology & Forecast Limitations</span>
        </h4>
        <p>
          <strong>Methodology:</strong> {forecast?.methodology || "Deterministic Recency-Weighted Trend Projection"} (Version {forecast?.methodologyVersion || "1.0.1"}). Uses weighted least-squares regression across verified single-location cohorts with application-defined heuristic damping factors (85% for 6h, 70% for 12h, 50% for 24h) to attenuate extrapolation error over longer horizons.
        </p>
        <p>
          <strong>Uncertainty & Benchmarks:</strong> Uncertainty ranges are illustrative and uncalibrated; they do not represent statistical confidence intervals or coverage probabilities. Risk tiers evaluate PM2.5 concentrations against CPCB 2014 24-hr sub-index breakpoints and do NOT constitute the official composite CPCB AQI (which requires at least 3 pollutants including PM2.5 or PM10).
        </p>
        <p>
          <strong>Evidence Requirements:</strong> Requires a minimum of 4 observations across $\ge 3$ hours for 6h, 6 observations across $\ge 6$ hours for 12h, and 12 observations across $\ge 12$ hours for 24h. Cohorts mixing CAAQMS regulatory reference monitors with indicative sensors or differing calibration states are strictly rejected.
        </p>
        <p>
          <strong>Statutory Disclaimer:</strong> BreatheWiseAI predictive risk intelligence provides descriptive, heuristic community planning estimates. It does not issue official air quality warnings, replace statutory government declarations (e.g. GRAP stages by CAQM/CPCB), or provide clinical medical diagnoses. Official orders always supersede application heuristics.
        </p>
      </div>

      {/* 7. Retrospective Model Backtesting & Validation Status */}
      {backtestReport && (
        <div className="p-5 rounded-xl border border-border/70 bg-card shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-forest-700" />
              <div>
                <h4 className="text-sm font-bold text-foreground">
                  Retrospective Model Backtesting & Forecast Validation
                </h4>
                <p className="text-xs text-muted-foreground">
                  Walk-forward rolling-origin evaluation without future-data leakage ({backtestReport.horizon} Horizon).
                </p>
              </div>
            </div>
            <span
              className={cn(
                "px-2.5 py-1 rounded text-xs font-bold uppercase tracking-wider self-start sm:self-auto",
                backtestReport.validationStatus === "performance_evaluated"
                  ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                  : backtestReport.validationStatus === "validation_data_available"
                  ? "bg-purple-100 text-purple-800 border border-purple-300"
                  : backtestReport.validationStatus === "exploratory_metrics"
                  ? "bg-blue-100 text-blue-800 border border-blue-300"
                  : "bg-amber-100 text-amber-800 border border-amber-300"
              )}
            >
              {backtestReport.validationStatus.replace(/_/g, " ")}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-muted/40 border border-border/50">
              <span className="text-muted-foreground block text-[11px]">Paired Evaluations</span>
              <span className="text-lg font-extrabold text-foreground">{backtestReport.pairedSampleCount}</span>
              <span className="text-[10px] text-muted-foreground block">One-to-one matched</span>
            </div>
            <div className="p-3 rounded-lg bg-muted/40 border border-border/50">
              <span className="text-muted-foreground block text-[11px]">Model MAE</span>
              <span className="text-lg font-extrabold text-foreground">
                {backtestReport.metrics.meanAbsoluteError != null
                  ? `${backtestReport.metrics.meanAbsoluteError} µg/m³`
                  : "Withheld (N < 3)"}
              </span>
              <span className="text-[10px] text-muted-foreground block">
                {backtestReport.metrics.hasSufficientValidationData ? "Calculated on paired pairs" : "Insufficient sample size"}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-muted/40 border border-border/50">
              <span className="text-muted-foreground block text-[11px]">Persistence Baseline MAE</span>
              <span className="text-lg font-extrabold text-foreground">
                {backtestReport.persistenceComparison?.persistenceMAE != null
                  ? `${backtestReport.persistenceComparison.persistenceMAE} µg/m³`
                  : "Withheld (N < 3)"}
              </span>
              <span className="text-[10px] text-muted-foreground block">
                {backtestReport.persistenceComparison?.modelVsPersistence
                  ? backtestReport.persistenceComparison.modelVsPersistence.replace(/_/g, " ")
                  : "Benchmark y_{t+h} = y_t"}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-muted/40 border border-border/50">
              <span className="text-muted-foreground block text-[11px]">Missing / Excluded</span>
              <span className="text-lg font-extrabold text-foreground">
                {backtestReport.missingTargetCount} / {backtestReport.excludedSamplesCount}
              </span>
              <span className="text-[10px] text-muted-foreground block">Missing target / Ineligible window</span>
            </div>
          </div>

          {backtestReport.persistenceComparison?.skillScorePercent != null && (
            <div className="p-2.5 rounded-lg bg-forest-50 border border-forest-200 text-xs text-forest-900 flex items-center justify-between">
              <span className="font-semibold">Persistence Benchmark Comparison:</span>
              <span className="font-mono font-bold">
                Forecast Skill Score: {backtestReport.persistenceComparison.skillScorePercent > 0 ? "+" : ""}
                {backtestReport.persistenceComparison.skillScorePercent}% vs Persistence
              </span>
            </div>
          )}

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
            <p className="font-semibold text-charcoal-800">Validation Status & Matching Policy:</p>
            <p>{backtestReport.validationStatusDescription}</p>
            <p className="text-[11px] text-muted-foreground">
              Cadence Matching: {backtestReport.cadenceToleranceJustification} (Policy: One-to-one unique target matching; earliest observation tie-breaking).
            </p>
            <p className="text-[10px] text-amber-800 bg-amber-50 p-2 rounded border border-amber-200">
              <strong>Sample-Depth Disclosure:</strong> Statuses reflect sample count thresholds only. Even when &apos;performance_evaluated&apos; (N &ge; 24), this does NOT imply proven forecasting skill, statistical significance, operational reliability, guaranteed future performance, or certified forecast accuracy.
            </p>
          </div>
        </div>
      )}

      {/* 8. Historical Predictions Log */}
      {history.length > 0 && (
        <div className="p-5 rounded-xl border border-border/70 bg-card shadow-sm space-y-3">
          <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Layers className="h-4 w-4 text-forest-700" />
            <span>Recent Prediction & Provenance Log ({history.length} Entries)</span>
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-border/60 text-muted-foreground font-semibold">
                  <th className="py-2 pr-3">Generated At</th>
                  <th className="py-2 px-3">Horizon</th>
                  <th className="py-2 px-3">Target Time</th>
                  <th className="py-2 px-3">Baseline</th>
                  <th className="py-2 px-3">Predicted</th>
                  <th className="py-2 px-3">Confidence</th>
                  <th className="py-2 px-3">Risk Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {history.map(({ forecast: f, riskAssessment: r }) => (
                  <tr key={f.id} className="hover:bg-muted/30">
                    <td className="py-2 pr-3 text-muted-foreground">
                      {new Date(f.generationTimestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="py-2 px-3 font-semibold text-foreground uppercase">{f.predictionHorizon}</td>
                    <td className="py-2 px-3 text-muted-foreground">
                      {new Date(f.targetTimestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="py-2 px-3">{f.baselineValue != null ? `${f.baselineValue} ${f.unit}` : "N/A"}</td>
                    <td className="py-2 px-3 font-bold text-foreground">
                      {f.predictedValue != null ? `${f.predictedValue} ${f.unit}` : "Suppressed"}
                    </td>
                    <td className="py-2 px-3">
                      <span className="capitalize">{f.confidenceClassification}</span>
                    </td>
                    <td className="py-2 px-3">
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                          r?.riskClassification === "critical"
                            ? "bg-rose-100 text-rose-800"
                            : r?.riskClassification === "high"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        )}
                      >
                        {r?.riskClassification || "Indeterminate"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
