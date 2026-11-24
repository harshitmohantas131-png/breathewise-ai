"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CommunityObservation,
  CommunityAirQualityResponse,
  CommunityComparisonResult,
} from "@/types/community";
import { compareCommunityLocations } from "@/lib/community/comparison-engine";
import { getAllCommunityLocations } from "@/lib/community/location-registry";
import {
  MapPin,
  RefreshCw,
  AlertTriangle,
  Info,
  Layers,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  ShieldAlert,
  SlidersHorizontal,
  Table as TableIcon,
  Map as MapIcon,
} from "lucide-react";

// Dynamically import Leaflet Map to avoid SSR window errors
const DynamicCommunityMap = dynamic(
  () => import("./community-map").then((mod) => mod.CommunityMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[380px] rounded-xl bg-offwhite-surface/80 border border-border flex items-center justify-center text-muted-foreground text-sm">
        <div className="flex items-center gap-2">
          <RefreshCw className="h-4 w-4 animate-spin text-forest-700" />
          <span>Loading Community Map...</span>
        </div>
      </div>
    ),
  }
);

export function CommunityInsightsShell() {
  const [observations, setObservations] = useState<CommunityObservation[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [activeView, setActiveView] = useState<"split" | "map" | "table">("split");

  const allLocations = useMemo(() => getAllCommunityLocations(), []);

  const fetchCommunityData = useCallback(async () => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const res = await fetch("/api/community/air-quality");
      if (!res.ok) {
        throw new Error(`Server returned HTTP ${res.status}`);
      }
      const data: CommunityAirQualityResponse = await res.json();
      if (data.success && Array.isArray(data.observations)) {
        setObservations(data.observations);
        setSelectedLocationId((prev) => prev || (data.observations.length > 0 ? data.observations[0].locationId : null));
        setCompareIds((prev) =>
          prev.length >= 2
            ? prev
            : data.observations.length >= 2
            ? [data.observations[0].locationId, data.observations[1].locationId]
            : []
        );
      } else {
        throw new Error("Invalid response format from community API.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load community telemetry.";
      setFetchError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCommunityData();
  }, [fetchCommunityData]);

  const selectedObservation = useMemo(() => {
    return observations.find((o) => o.locationId === selectedLocationId) || observations[0] || null;
  }, [observations, selectedLocationId]);

  const comparedObservations = useMemo(() => {
    return observations.filter((o) => compareIds.includes(o.locationId));
  }, [observations, compareIds]);

  const comparisonResult: CommunityComparisonResult | null = useMemo(() => {
    if (comparedObservations.length >= 2) {
      return compareCommunityLocations(comparedObservations);
    }
    return null;
  }, [comparedObservations]);

  const handleToggleCompare = (locationId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(locationId)) {
        if (prev.length <= 2) return prev; // Keep at least 2 when active
        return prev.filter((id) => id !== locationId);
      } else {
        if (prev.length >= 3) {
          return [prev[1], prev[2], locationId]; // cycle
        }
        return [...prev, locationId];
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <Card className="border-forest-100/60 shadow-sm bg-gradient-to-br from-white via-offwhite-surface/40 to-mint-50/20">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-forest-800 border-forest-300 bg-forest-50/50 text-[11px]">
                  Level 6.0 Foundation
                </Badge>
                <Badge variant="secondary" className="text-[11px]">
                  Community Air Intelligence
                </Badge>
              </div>
              <CardTitle className="text-2xl font-bold tracking-tight text-forest-950 font-heading">
                Neighborhood Air Quality Network
              </CardTitle>
              <CardDescription className="text-charcoal-600 text-xs sm:text-sm max-w-2xl">
                Explore monitored community locations, examine localized pollutant concentrations, compare microclimate disparities, and understand data provenance without unscientific spatial heatmaps.
              </CardDescription>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchCommunityData}
                disabled={isLoading}
                className="gap-1.5 text-xs h-9 bg-white shadow-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
                <span>Refresh Telemetry</span>
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Error state */}
      {fetchError && (
        <div className="p-4 rounded-xl border border-red-200 bg-red-50/70 text-red-800 text-xs flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Unable to fetch community observations</p>
            <p className="text-red-700">{fetchError}</p>
            <p className="text-[11px] text-red-600">
              Note: Telemetry queries require a valid OpenWeather API key. When keys are unconfigured, individual location cards display transparent unavailable notices without fabricating air quality metrics.
            </p>
          </div>
        </div>
      )}

      {/* View Toggle Bar & Location Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white rounded-xl border border-border shadow-xs">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <span className="text-xs font-semibold text-charcoal-700 whitespace-nowrap pl-1">
            Monitoring Points:
          </span>
          {allLocations.map((loc) => {
            const isSelected = selectedLocationId === loc.id;
            const isCompared = compareIds.includes(loc.id);
            return (
              <button
                key={loc.id}
                onClick={() => setSelectedLocationId(loc.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap flex items-center gap-1.5 border ${
                  isSelected
                    ? "bg-forest-800 text-white border-forest-800 shadow-xs"
                    : isCompared
                    ? "bg-forest-50 text-forest-900 border-forest-300"
                    : "bg-white text-charcoal-700 border-border hover:bg-forest-50/50"
                }`}
              >
                <MapPin className="h-3 w-3" />
                <span>{loc.neighborhood}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
          <Button
            size="sm"
            variant={activeView === "split" ? "forest" : "outline"}
            className="h-8 text-xs px-2.5"
            onClick={() => setActiveView("split")}
          >
            <Layers className="h-3.5 w-3.5 mr-1" />
            <span>Split View</span>
          </Button>
          <Button
            size="sm"
            variant={activeView === "map" ? "forest" : "outline"}
            className="h-8 text-xs px-2.5"
            onClick={() => setActiveView("map")}
          >
            <MapIcon className="h-3.5 w-3.5 mr-1" />
            <span>Map Only</span>
          </Button>
          <Button
            size="sm"
            variant={activeView === "table" ? "forest" : "outline"}
            className="h-8 text-xs px-2.5"
            onClick={() => setActiveView("table")}
          >
            <TableIcon className="h-3.5 w-3.5 mr-1" />
            <span>Table Only</span>
          </Button>
        </div>
      </div>

      {/* Main Grid: Interactive Map + Selected Location Details */}
      {(activeView === "split" || activeView === "map") && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Map */}
          <div className={activeView === "split" ? "lg:col-span-7" : "lg:col-span-12"}>
            <Card className="border-border shadow-xs overflow-hidden">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-bold text-charcoal-900 flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-forest-700" />
                      <span>NCR Community Air Quality Map</span>
                    </CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Click any point to inspect local pollutant concentrations and station classification.
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="text-[10px]">
                    {observations.length} Registered Nodes
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-2">
                <DynamicCommunityMap
                  observations={observations}
                  selectedLocationId={selectedLocationId}
                  onSelectLocation={(id) => setSelectedLocationId(id)}
                />
              </CardContent>
            </Card>
          </div>

          {/* Selected Observation Card */}
          {activeView === "split" && selectedObservation && (
            <div className="lg:col-span-5 space-y-4">
              <Card className="border-border shadow-xs">
                <CardHeader className="p-4 pb-3 border-b border-border/50">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold text-forest-700 uppercase tracking-wider">
                        Active Monitoring Node
                      </div>
                      <CardTitle className="text-lg font-bold text-charcoal-900">
                        {selectedObservation.location.name}
                      </CardTitle>
                      <CardDescription className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                        <MapPin className="h-3 w-3" />
                        <span>
                          {selectedObservation.location.neighborhood}, {selectedObservation.location.city} ({selectedObservation.location.latitude.toFixed(4)}°N, {selectedObservation.location.longitude.toFixed(4)}°E)
                        </span>
                      </CardDescription>
                    </div>

                    <Badge
                      variant="outline"
                      className={`text-[10px] uppercase font-bold shrink-0 ${
                        selectedObservation.location.classification === "physical_station"
                          ? "border-blue-300 text-blue-800 bg-blue-50/60"
                          : "border-charcoal-300 text-charcoal-700 bg-charcoal-50/80"
                      }`}
                    >
                      {selectedObservation.location.classification === "physical_station"
                        ? "Physical Station"
                        : "Modelled Coordinate"}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="p-4 space-y-4">
                  {selectedObservation.status === "available" && selectedObservation.reading ? (
                    <>
                      {/* Overall AQI summary */}
                      <div className="p-4 rounded-xl bg-offwhite-surface/80 border border-border flex items-center justify-between">
                        <div>
                          <span className="text-[11px] uppercase tracking-wider text-muted-foreground block font-medium">
                            {selectedObservation.reading.scale === "openweather"
                              ? "OpenWeather Qualitative Index"
                              : `${selectedObservation.reading.scale.toUpperCase()} AQI`}
                          </span>
                          <span className="text-3xl font-black text-charcoal-900">
                            {selectedObservation.reading.scale === "openweather"
                              ? `${selectedObservation.reading.aqi}/5`
                              : selectedObservation.reading.aqi}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="px-2.5 py-1 rounded-md text-xs font-bold text-white bg-forest-800 uppercase inline-block">
                            {selectedObservation.reading.category}
                          </span>
                          <span className="text-[10px] text-muted-foreground block mt-1">
                            {selectedObservation.reading.scale === "openweather"
                              ? "Ordinal 1–5 Rating"
                              : `Scale: ${selectedObservation.reading.scale.toUpperCase()}`}
                          </span>
                        </div>
                      </div>

                      {/* Pollutant Grid */}
                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-charcoal-800 uppercase tracking-wider">
                          Measured Pollutant Concentrations
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          <div className="p-2.5 rounded-lg bg-white border border-border">
                            <span className="text-[10px] text-muted-foreground block">PM2.5</span>
                            <span className="text-sm font-bold text-charcoal-900">
                              {selectedObservation.reading.pollutants.pm25} µg/m³
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white border border-border">
                            <span className="text-[10px] text-muted-foreground block">PM10</span>
                            <span className="text-sm font-bold text-charcoal-900">
                              {selectedObservation.reading.pollutants.pm10} µg/m³
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white border border-border">
                            <span className="text-[10px] text-muted-foreground block">NO₂</span>
                            <span className="text-sm font-bold text-charcoal-900">
                              {selectedObservation.reading.pollutants.no2} µg/m³
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white border border-border">
                            <span className="text-[10px] text-muted-foreground block">SO₂</span>
                            <span className="text-sm font-bold text-charcoal-900">
                              {selectedObservation.reading.pollutants.so2} µg/m³
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white border border-border">
                            <span className="text-[10px] text-muted-foreground block">CO</span>
                            <span className="text-sm font-bold text-charcoal-900">
                              {selectedObservation.reading.pollutants.co} µg/m³
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white border border-border">
                            <span className="text-[10px] text-muted-foreground block">O₃ (Ozone)</span>
                            <span className="text-sm font-bold text-charcoal-900">
                              {selectedObservation.reading.pollutants.o3} µg/m³
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Freshness & Metadata */}
                      <div className="pt-2 border-t border-border/60 text-[11px] text-charcoal-600 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            <span>Data Freshness:</span>
                          </span>
                          <span className="font-semibold capitalize">
                            {selectedObservation.freshnessStatus} ({selectedObservation.freshnessAgeMinutes}m ago)
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Provider:</span>
                          <span className="font-medium text-right max-w-[200px] truncate">
                            {selectedObservation.location.provider}
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="p-6 rounded-xl bg-offwhite-surface/80 border border-border text-center space-y-2">
                      <AlertTriangle className="h-8 w-8 text-amber-500 mx-auto" />
                      <div className="text-xs font-semibold text-charcoal-900">
                        Live Telemetry Currently Unavailable
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {selectedObservation.errorMessage || "Unable to reach upstream provider for this coordinate."}
                      </p>
                      <p className="text-[10px] text-charcoal-500 italic">
                        Missing values are never replaced with invented numbers.
                      </p>
                    </div>
                  )}

                  {/* Provenance and limitations disclosure */}
                  <div className="p-3 rounded-lg bg-forest-50/40 border border-forest-100 text-[11px] text-forest-900 space-y-1">
                    <div className="font-semibold flex items-center gap-1 text-forest-800">
                      <Info className="h-3.5 w-3.5 text-forest-700" />
                      <span>Scientific Model & Limitations:</span>
                    </div>
                    <p className="text-[10.5px] leading-relaxed text-forest-900/90">
                      {selectedObservation.location.provenance.limitations}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* Accessible Observation Cards & Table View */}
      {(activeView === "split" || activeView === "table") && (
        <Card className="border-border shadow-xs">
          <CardHeader className="p-4 pb-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold text-charcoal-900 flex items-center gap-2">
                  <TableIcon className="h-4 w-4 text-forest-700" />
                  <span>All Monitored Community Nodes</span>
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Accessible table providing screen-reader and direct comparative access across all supported locations.
                </CardDescription>
              </div>

              <div className="text-xs text-muted-foreground">
                Showing {observations.length} locations
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-xs text-left text-charcoal-700">
                <thead className="text-[11px] uppercase tracking-wider bg-offwhite-surface border-b border-border text-charcoal-800 font-bold">
                  <tr>
                    <th scope="col" className="p-3">Location & Neighborhood</th>
                    <th scope="col" className="p-3">Classification</th>
                    <th scope="col" className="p-3">AQI & Category</th>
                    <th scope="col" className="p-3">PM2.5 (µg/m³)</th>
                    <th scope="col" className="p-3">PM10 (µg/m³)</th>
                    <th scope="col" className="p-3">Freshness</th>
                    <th scope="col" className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {observations.map((obs) => {
                    const isSelected = selectedLocationId === obs.locationId;
                    const isCompared = compareIds.includes(obs.locationId);
                    return (
                      <tr
                        key={obs.locationId}
                        className={`hover:bg-forest-50/30 transition-colors ${
                          isSelected ? "bg-forest-50/50" : ""
                        }`}
                      >
                        <td className="p-3 font-medium text-charcoal-900">
                          <div className="font-semibold">{obs.location.name}</div>
                          <div className="text-[10.5px] text-muted-foreground">
                            {obs.location.neighborhood}, {obs.location.city}
                          </div>
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              obs.location.classification === "physical_station"
                                ? "bg-blue-50 text-blue-800 border border-blue-200"
                                : "bg-charcoal-50 text-charcoal-700 border border-charcoal-200"
                            }`}
                          >
                            {obs.location.classification === "physical_station"
                              ? "Physical Station"
                              : "Modelled Coordinate"}
                          </span>
                        </td>
                        <td className="p-3">
                          {obs.reading ? (
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-charcoal-900">
                                {obs.reading.scale === "openweather" ? `${obs.reading.aqi}/5` : obs.reading.aqi}
                              </span>
                              <span className="text-[10px] text-muted-foreground capitalize">
                                ({obs.reading.category})
                              </span>
                            </div>
                          ) : (
                            <span className="text-muted-foreground italic">Unavailable</span>
                          )}
                        </td>
                        <td className="p-3 font-semibold">
                          {obs.reading ? `${obs.reading.pollutants.pm25}` : "—"}
                        </td>
                        <td className="p-3 font-semibold">
                          {obs.reading ? `${obs.reading.pollutants.pm10}` : "—"}
                        </td>
                        <td className="p-3 text-[11px]">
                          <span className="capitalize">{obs.freshnessStatus}</span>
                          {obs.freshnessAgeMinutes >= 0 && (
                            <span className="text-muted-foreground text-[10px] block">
                              {obs.freshnessAgeMinutes}m ago
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right space-x-2">
                          <Button
                            variant={isSelected ? "forest" : "outline"}
                            size="sm"
                            className="h-7 text-[11px] px-2"
                            onClick={() => setSelectedLocationId(obs.locationId)}
                          >
                            View
                          </Button>
                          <Button
                            variant={isCompared ? "secondary" : "ghost"}
                            size="sm"
                            className="h-7 text-[11px] px-2 border border-transparent hover:border-border"
                            onClick={() => handleToggleCompare(obs.locationId)}
                          >
                            {isCompared ? "In Comparison" : "+ Compare"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Neighborhood Comparison Engine Section */}
      <Card className="border-border shadow-xs">
        <CardHeader className="p-4 pb-2 border-b border-border/50">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold text-forest-700 uppercase tracking-wider">
                Deterministic Comparison Engine
              </div>
              <CardTitle className="text-base font-bold text-charcoal-900 flex items-center gap-2">
                <ArrowRightLeft className="h-4 w-4 text-forest-700" />
                <span>Microclimate Neighborhood Comparison</span>
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Compare simultaneous pollutant readings across 2 or 3 monitored locations with strict scientific comparability safeguards.
              </CardDescription>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-muted-foreground">Select for comparison:</span>
              {allLocations.map((loc) => {
                const isCompared = compareIds.includes(loc.id);
                return (
                  <button
                    key={loc.id}
                    onClick={() => handleToggleCompare(loc.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                      isCompared
                        ? "bg-forest-800 text-white border-forest-800"
                        : "bg-white text-charcoal-700 border-border hover:bg-forest-50"
                    }`}
                  >
                    {loc.neighborhood} {isCompared ? "✓" : "+"}
                  </button>
                );
              })}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-4">
          {comparisonResult ? (
            <>
              {/* Scientific Warnings Banner */}
              {comparisonResult.scientificWarnings.length > 0 && (
                <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/70 text-amber-900 text-xs space-y-1.5">
                  <div className="font-bold flex items-center gap-1.5 text-amber-950">
                    <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
                    <span>Scientific Comparability Notices & Disclosures:</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-amber-900/90 pl-1">
                    {comparisonResult.scientificWarnings.map((warn, idx) => (
                      <li key={idx}>{warn}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Pollutant Deltas Table */}
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-xs text-left text-charcoal-700">
                  <thead className="text-[11px] uppercase tracking-wider bg-offwhite-surface border-b border-border text-charcoal-800 font-bold">
                    <tr>
                      <th scope="col" className="p-3">Pollutant Parameter</th>
                      {comparisonResult.comparedLocationIds.map((id) => {
                        const loc = allLocations.find((l) => l.id === id);
                        return (
                          <th key={id} scope="col" className="p-3">
                            <div>{loc?.name || id}</div>
                            <div className="text-[10px] text-muted-foreground font-normal lowercase">
                              ({loc?.classification.replace("_", " ")})
                            </div>
                          </th>
                        );
                      })}
                      {comparisonResult.comparedLocationIds.length === 2 && (
                        <th scope="col" className="p-3 text-right">
                          Variance (Delta)
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {/* Overall AQI Comparison Row */}
                    {comparisonResult.aqiComparison && (
                      <tr className="bg-forest-50/20 border-b border-border/80">
                        <td className="p-3 font-semibold text-charcoal-900">
                          <div>OVERALL AQI / INDEX</div>
                          <div className="text-[10px] text-muted-foreground font-normal">
                            Scale: {comparisonResult.aqiComparison.scaleA?.toUpperCase()} vs{" "}
                            {comparisonResult.aqiComparison.scaleB?.toUpperCase()}
                          </div>
                        </td>
                        {comparisonResult.comparedLocationIds.map((id) => {
                          const obs = comparedObservations.find((o) => o.locationId === id);
                          const reading = obs?.reading;
                          if (!reading) {
                            return (
                              <td key={id} className="p-3 text-muted-foreground italic">
                                Unavailable
                              </td>
                            );
                          }
                          const isOW = reading.scale === "openweather";
                          return (
                            <td key={id} className="p-3 font-bold text-charcoal-900">
                              {isOW ? `${reading.aqi}/5 (${reading.category})` : `${reading.aqi} (${reading.category})`}
                            </td>
                          );
                        })}
                        {comparisonResult.comparedLocationIds.length === 2 && (
                          <td className="p-3 text-right">
                            {comparisonResult.aqiComparison.isComparable &&
                            comparisonResult.aqiComparison.numericalDelta !== null &&
                            comparisonResult.aqiComparison.numericalDelta !== undefined ? (
                              <div>
                                <span className="font-semibold text-charcoal-800">
                                  {comparisonResult.aqiComparison.numericalDelta > 0
                                    ? `+${comparisonResult.aqiComparison.numericalDelta}`
                                    : comparisonResult.aqiComparison.numericalDelta}{" "}
                                  {comparisonResult.aqiComparison.status === "ordinal_scale_step_only"
                                    ? "steps"
                                    : "pts"}
                                </span>
                                {comparisonResult.aqiComparison.percentDifference !== null ? (
                                  <span className="text-[10.5px] text-muted-foreground block">
                                    ({comparisonResult.aqiComparison.percentDifference}% variance)
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-muted-foreground block italic">
                                    (Ordinal index: % variance suppressed)
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-amber-800 text-[10.5px] italic block">
                                {comparisonResult.aqiComparison.explanation}
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    )}

                    {comparisonResult.pollutantDeltas.map((item) => (
                      <tr key={item.pollutant} className="hover:bg-offwhite-surface/40">
                        <td className="p-3 font-semibold text-charcoal-900">
                          {item.pollutant.toUpperCase()} ({item.unit})
                        </td>
                        {comparisonResult.comparedLocationIds.map((id) => {
                          const val = item.valuesByLocation[id];
                          const isHigher = item.higherLocationId === id;
                          return (
                            <td key={id} className="p-3">
                              {val !== null && val !== undefined ? (
                                <span
                                  className={
                                    isHigher ? "font-bold text-red-700" : "font-medium text-charcoal-800"
                                  }
                                >
                                  {val} {item.unit}
                                </span>
                              ) : (
                                <span className="text-muted-foreground italic">Missing / Unmonitored</span>
                              )}
                            </td>
                          );
                        })}
                        {comparisonResult.comparedLocationIds.length === 2 && (
                          <td className="p-3 text-right">
                            {item.isComparable && item.difference !== undefined && item.difference !== null ? (
                              <span
                                className={`font-semibold ${
                                  item.difference > 0
                                    ? "text-red-700"
                                    : item.difference < 0
                                    ? "text-emerald-700"
                                    : "text-charcoal-600"
                                }`}
                              >
                                {item.difference > 0 ? `+${item.difference}` : item.difference} {item.unit}
                                {item.percentDifference !== null && (
                                  <span className="text-[10.5px] text-muted-foreground block">
                                    ({item.percentDifference}% variance)
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-[10.5px] italic block">
                                {item.suppressionReason || "Non-comparable"}
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Strict Guardrail Notices */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                <div className="p-3 rounded-lg bg-offwhite-surface border border-border text-[11px] space-y-1">
                  <div className="font-bold text-charcoal-900 flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5 text-forest-700 shrink-0" />
                    <span>No Official Citywide AQI Aggregation:</span>
                  </div>
                  <p className="text-charcoal-600 leading-relaxed text-[10.5px]">
                    {comparisonResult.guardrailDisclaimers.noCitywideAggregationNotice}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-offwhite-surface border border-border text-[11px] space-y-1">
                  <div className="font-bold text-charcoal-900 flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                    <span>No Neighborhood Safety Ranking:</span>
                  </div>
                  <p className="text-charcoal-600 leading-relaxed text-[10.5px]">
                    {comparisonResult.guardrailDisclaimers.noNeighborhoodSafetyRankingNotice}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-muted-foreground text-xs space-y-2">
              <SlidersHorizontal className="h-6 w-6 mx-auto text-forest-700" />
              <p>Select at least two community locations above to compute deterministic pollutant comparisons.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
