"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CommunityObservation } from "@/types/community";
import { Badge } from "@/components/ui/badge";
import { Info, MapPin } from "lucide-react";

interface CommunityMapProps {
  observations: CommunityObservation[];
  selectedLocationId?: string | null;
  onSelectLocation?: (locationId: string) => void;
}

function getAqiColor(aqi?: number, scale?: string): string {
  if (aqi === undefined || aqi === null) return "#6b7280"; // Gray
  if (scale === "openweather") {
    // OpenWeather ordinal 1-5 qualitative index (never treat as 0-500)
    switch (aqi) {
      case 1:
        return "#10b981"; // Good (Green)
      case 2:
        return "#84cc16"; // Fair (Lime)
      case 3:
        return "#eab308"; // Moderate (Yellow)
      case 4:
        return "#f97316"; // Poor (Orange)
      case 5:
        return "#ef4444"; // Very Poor (Red)
      default:
        return "#6b7280";
    }
  }
  // Standard 0-500 continuous scale (CPCB NAQI or US EPA AQI)
  if (aqi <= 50) return "#10b981"; // Green (Good)
  if (aqi <= 100) return "#84cc16"; // Lime (Satisfactory)
  if (aqi <= 200) return "#eab308"; // Yellow (Moderate)
  if (aqi <= 300) return "#f97316"; // Orange (Poor)
  if (aqi <= 400) return "#ef4444"; // Red (Very Poor)
  return "#7f1d1d"; // Deep Maroon (Severe)
}

export function CommunityMap({
  observations,
  selectedLocationId,
  onSelectLocation,
}: CommunityMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});

  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Check if map already initialized
    if (!mapInstanceRef.current) {
      // Default center: Delhi NCR
      const map = L.map(mapContainerRef.current, {
        center: [28.6139, 77.2090],
        zoom: 10,
        scrollWheelZoom: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 18,
      }).addTo(map);

      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;

    // Clear existing markers
    Object.values(markersRef.current).forEach((marker) => marker.remove());
    markersRef.current = {};

    // Plot each observation
    observations.forEach((obs) => {
      const { location, reading, status } = obs;
      const aqi = reading?.aqi;
      const color = getAqiColor(aqi, reading?.scale);
      const isPhysical = location.classification === "physical_station";
      const isSelected = selectedLocationId === obs.locationId;

      // Custom DivIcon: Circle for modelled coordinate, Diamond/Square for physical station
      const shapeClass = isPhysical ? "rounded-sm rotate-45" : "rounded-full";
      const markerText = reading?.scale === "openweather" && aqi !== undefined ? `${aqi}` : (aqi !== undefined ? `${aqi}` : "—");
      const iconHtml = `
        <div class="relative flex items-center justify-center cursor-pointer transition-transform hover:scale-110" style="width: 32px; height: 32px;">
          <div class="${shapeClass} shadow-md flex items-center justify-center border-2 ${
            isSelected ? "border-black scale-125 ring-2 ring-white" : "border-white"
          }" style="width: 26px; height: 26px; background-color: ${color};">
            <span class="text-[10px] font-black text-white ${isPhysical ? "-rotate-45" : ""}">
              ${markerText}
            </span>
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: "custom-community-marker",
        html: iconHtml,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -18],
      });

      const marker = L.marker([location.latitude, location.longitude], {
        icon: customIcon,
        title: `${location.name} (${location.classification})`,
      }).addTo(map);

      const classificationLabel = isPhysical
        ? "Physical CAAQMS Ground Station"
        : "Modelled Coordinate Estimate (Provider-reported model)";

      const aqiTitle = reading?.scale === "openweather"
        ? `OpenWeather Index: ${reading.aqi} / 5 (${reading.category})`
        : `${reading?.scale?.toUpperCase()} AQI ${reading?.aqi} (${reading?.category})`;

      const popupContent = `
        <div style="font-family: inherit; font-size: 12px; line-height: 1.4; max-width: 230px; padding: 4px;">
          <div style="font-weight: 700; font-size: 13px; color: #111827; margin-bottom: 2px;">
            ${location.name}
          </div>
          <div style="font-size: 11px; color: #4b5563; margin-bottom: 6px;">
            ${location.neighborhood}, ${location.city}
          </div>
          <div style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 600; background: ${
            isPhysical ? "#eff6ff; color: #1d4ed8" : "#f3f4f6; color: #374151"
          }; margin-bottom: 8px;">
            ${classificationLabel}
          </div>
          ${
            status === "available" && reading
              ? `
              <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 4px; padding: 6px; margin-bottom: 6px;">
                <div style="font-weight: 800; font-size: 13.5px; color: ${color};">
                  ${aqiTitle}
                </div>
                <div style="font-size: 10.5px; color: #4b5563; margin-top: 3px;">
                  PM2.5: <strong>${reading.pollutants.pm25} µg/m³</strong> | PM10: <strong>${reading.pollutants.pm10} µg/m³</strong>
                </div>
              </div>
              <div style="font-size: 10px; color: #6b7280;">
                Observed: ${new Date(obs.observedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} (${obs.freshnessStatus})
              </div>
            `
              : `<div style="color: #dc2626; font-size: 11px;">Telemetry temporarily unavailable</div>`
          }
        </div>
      `;

      marker.bindPopup(popupContent);
      marker.on("click", () => {
        if (onSelectLocation) {
          onSelectLocation(obs.locationId);
        }
      });

      markersRef.current[obs.locationId] = marker;
    });

    // Pan to selected location if specified
    if (selectedLocationId && markersRef.current[selectedLocationId]) {
      const selectedMarker = markersRef.current[selectedLocationId];
      map.panTo(selectedMarker.getLatLng(), { animate: true });
      selectedMarker.openPopup();
    }
  }, [observations, selectedLocationId, onSelectLocation]);

  // Clean up on component unmount
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  return (
    <div className="space-y-2">
      <div className="relative w-full h-[380px] rounded-xl overflow-hidden border border-border shadow-sm z-0">
        <div ref={mapContainerRef} className="w-full h-full" />
      </div>

      {/* Map Legend & Scientific Guidance */}
      <div className="p-3 bg-offwhite-surface/80 rounded-lg border border-border text-xs space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <span className="font-semibold text-charcoal-800">Station Types:</span>
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-3.5 h-3.5 rounded-full bg-forest-800 border border-white shadow-xs" />
              <span className="text-charcoal-600 text-[11px]">Modelled Reference Point (Coordinate Estimate)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-3.5 h-3.5 rounded-xs rotate-45 bg-amber-600 border border-white shadow-xs" />
              <span className="text-charcoal-600 text-[11px]">Physical Ground Station</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-semibold text-charcoal-800 text-[11px]">CPCB NAQI Bands:</span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white bg-emerald-600">0-50 Good</span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold text-charcoal-900 bg-yellow-400">101-200 Mod</span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white bg-orange-500">201-300 Poor</span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white bg-red-600">301-400 V.Poor</span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white bg-red-950">401+ Severe</span>
          </div>
        </div>

        <div className="flex items-start gap-1.5 text-[10.5px] text-muted-foreground pt-1 border-t border-border/50">
          <Info className="h-3.5 w-3.5 text-forest-700 shrink-0 mt-0.5" />
          <span>
            <strong>Scientific Mapping Notice:</strong> Continuous interpolated pollution heatmaps are intentionally disabled. Atmospheric pollution cannot be scientifically interpolated between sparse point sensors without dedicated meteorological micro-dispersion models.
          </span>
        </div>
      </div>
    </div>
  );
}
