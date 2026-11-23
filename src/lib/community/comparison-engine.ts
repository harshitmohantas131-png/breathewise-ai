import {
  CommunityObservation,
  CommunityComparisonResult,
  PollutantComparisonItem,
  MonitoredPollutantKey,
} from "@/types/community";

export const CITYWIDE_AGGREGATION_DISCLAIMER =
  "Official Citywide AQI Prohibition: An official citywide air quality index CANNOT be calculated by mathematically averaging disparate neighborhood observations. Under CPCB statutory guidelines, official citywide NAQI requires certified Continuous Ambient Air Quality Monitoring Stations (CAAQMS) reporting statutory 24-hour time-weighted averages across regulatory criteria pollutants. Averaging local microclimates or modelled reanalysis points creates false precision and obscures severe localized exposure spikes.";

export const SAFETY_RANKING_PROHIBITION_DISCLAIMER =
  "Neighborhood Safety Ranking Prohibition: BreatheWiseAI strictly prohibits ranking neighborhoods as 'safer' or 'more dangerous' based on limited monitoring coverage. Differences in monitoring density, wind corridors, point-source emission spikes, and microclimate terrain mean that an area with fewer monitored points cannot be assumed to have cleaner air. Residents must exercise protective precautions based on prevailing regional smog conditions.";

export const ALL_MONITORED_POLLUTANTS: {
  key: MonitoredPollutantKey;
  label: string;
  unit: string;
}[] = [
  { key: "pm25", label: "PM2.5", unit: "µg/m³" },
  { key: "pm10", label: "PM10", unit: "µg/m³" },
  { key: "no2", label: "NO₂", unit: "µg/m³" },
  { key: "so2", label: "SO₂", unit: "µg/m³" },
  { key: "co", label: "CO", unit: "µg/m³" },
  { key: "o3", label: "O₃ (Ozone)", unit: "µg/m³" },
  { key: "nh3", label: "NH₃ (Ammonia)", unit: "µg/m³" },
];

/**
 * Compares two or more community observations deterministically.
 */
export function compareCommunityLocations(
  observations: CommunityObservation[]
): CommunityComparisonResult {
  if (!observations || observations.length === 0) {
    return {
      comparedLocationIds: [],
      isDirectlyComparable: false,
      scaleCompatibility: {
        compatible: false,
        warning: "No observations provided for comparison.",
      },
      measurementTypeCompatibility: {
        compatible: false,
        types: {},
        warning: "No observations provided.",
      },
      freshnessCompatibility: {
        compatible: false,
        maxTimestampDeltaMinutes: 0,
        warning: "No observations provided.",
      },
      pollutantDeltas: [],
      missingPollutantsByLocation: {},
      scientificWarnings: ["At least two observations are required to perform a neighborhood comparison."],
      guardrailDisclaimers: {
        noCitywideAggregationNotice: CITYWIDE_AGGREGATION_DISCLAIMER,
        noNeighborhoodSafetyRankingNotice: SAFETY_RANKING_PROHIBITION_DISCLAIMER,
      },
    };
  }

  const comparedLocationIds = observations.map((o) => o.locationId);
  const scientificWarnings: string[] = [];

  // Filter available readings
  const validObservations = observations.filter(
    (o) => o.status === "available" && o.reading !== null
  );

  // 1. Scale Compatibility Check
  const scalesPresent = Array.from(
    new Set(validObservations.map((o) => o.reading?.scale).filter(Boolean))
  );

  let scaleCompatible = true;
  let scaleWarning: string | undefined;

  if (scalesPresent.length > 1) {
    scaleCompatible = false;
    scaleWarning = `Scale Incompatibility: Observations use divergent AQI scales (${scalesPresent.join(
      ", "
    )}). A CPCB NAQI (0-500) reading cannot be directly compared against US EPA AQI or OpenWeather 1-5 index without mathematical distortion.`;
    scientificWarnings.push(scaleWarning);
  }

  // 2. Measurement Type Compatibility Check
  const typesMap: Record<string, "physical_station" | "modelled_coordinate"> = {};
  observations.forEach((o) => {
    typesMap[o.locationId] = o.location.classification;
  });

  const distinctTypes = Array.from(new Set(Object.values(typesMap)));
  let measurementTypeCompatible = true;
  let measurementTypeWarning: string | undefined;

  if (distinctTypes.length > 1) {
    measurementTypeCompatible = false;
    measurementTypeWarning =
      "Methodological Divergence: Comparison includes both physical ground sensor stations and modelled gridded reanalysis points. Physical stations capture hyper-local street-level boundary layers and traffic plumes, whereas modelled points represent spatial averages across a 0.25° grid (~25 km resolution).";
    scientificWarnings.push(measurementTypeWarning);
  }

  // 3. Temporal Freshness Compatibility Check
  const timestamps = validObservations
    .map((o) => new Date(o.observedAt).getTime())
    .filter((t) => !isNaN(t));

  let maxDeltaMinutes = 0;
  let freshnessCompatible = true;
  let freshnessWarning: string | undefined;

  if (timestamps.length >= 2) {
    const minTime = Math.min(...timestamps);
    const maxTime = Math.max(...timestamps);
    maxDeltaMinutes = Math.round((maxTime - minTime) / 60000);

    if (maxDeltaMinutes > 120) {
      freshnessCompatible = false;
      freshnessWarning = `Temporal Divergence: Observation timestamps differ by ${maxDeltaMinutes} minutes (>2 hours). In severe winter conditions, diurnal thermal inversions alter particulate concentrations rapidly between morning peaks and midday mixing, rendering asynchronous comparisons misleading.`;
      scientificWarnings.push(freshnessWarning);
    }
  }

  // Check if any individual observation is stale or outdated
  const staleObs = observations.filter(
    (o) => o.freshnessStatus === "stale" || o.freshnessStatus === "outdated"
  );
  if (staleObs.length > 0) {
    scientificWarnings.push(
      `Stale Data Notice: ${staleObs.length} location(s) (${staleObs
        .map((s) => s.location.name)
        .join(", ")}) have data older than 60 minutes.`
    );
  }

  // 4. Missing Pollutants Tracking & Pollutant Deltas
  const missingPollutantsByLocation: Record<string, MonitoredPollutantKey[]> = {};
  const pollutantDeltas: PollutantComparisonItem[] = [];

  observations.forEach((o) => {
    const missing: MonitoredPollutantKey[] = [];
    const concentrations = o.reading?.pollutants;

    ALL_MONITORED_POLLUTANTS.forEach(({ key }) => {
      if (
        !concentrations ||
        concentrations[key] === undefined ||
        concentrations[key] === null
      ) {
        missing.push(key);
      }
    });

    if (missing.length > 0) {
      missingPollutantsByLocation[o.locationId] = missing;
    }
  });

  // Calculate pollutant deltas
  ALL_MONITORED_POLLUTANTS.forEach(({ key, unit }) => {
    const valuesByLocation: Record<string, number | null> = {};
    let hasAtLeastOneValue = false;

    observations.forEach((o) => {
      const val = o.reading?.pollutants?.[key];
      if (typeof val === "number" && !isNaN(val)) {
        valuesByLocation[o.locationId] = Math.round(val * 10) / 10;
        hasAtLeastOneValue = true;
      } else {
        valuesByLocation[o.locationId] = null;
      }
    });

    if (hasAtLeastOneValue) {
      const item: PollutantComparisonItem = {
        pollutant: key,
        unit,
        valuesByLocation,
      };

      // Pairwise difference when exactly 2 locations
      if (observations.length === 2) {
        const idA = observations[0].locationId;
        const idB = observations[1].locationId;
        const valA = valuesByLocation[idA];
        const valB = valuesByLocation[idB];

        if (valA !== null && valB !== null) {
          const diff = Math.round((valA - valB) * 10) / 10;
          item.difference = diff;
          const avg = (valA + valB) / 2;
          item.percentDifference =
            avg > 0 ? Math.round((Math.abs(diff) / avg) * 1000) / 10 : 0;
          item.higherLocationId = diff > 0 ? idA : diff < 0 ? idB : null;
        }
      }

      pollutantDeltas.push(item);
    }
  });

  // Overall Direct Comparability Determination
  const isDirectlyComparable =
    observations.length >= 2 &&
    validObservations.length === observations.length &&
    scaleCompatible &&
    measurementTypeCompatible &&
    freshnessCompatible;

  if (!isDirectlyComparable && observations.length >= 2 && scientificWarnings.length === 0) {
    scientificWarnings.push(
      "Direct comparison is limited because one or more locations have unavailable or incomplete readings."
    );
  }

  return {
    comparedLocationIds,
    isDirectlyComparable,
    scaleCompatibility: {
      compatible: scaleCompatible,
      scaleA: validObservations[0]?.reading?.scale,
      scaleB: validObservations[1]?.reading?.scale,
      warning: scaleWarning,
    },
    measurementTypeCompatibility: {
      compatible: measurementTypeCompatible,
      types: typesMap,
      warning: measurementTypeWarning,
    },
    freshnessCompatibility: {
      compatible: freshnessCompatible,
      maxTimestampDeltaMinutes: maxDeltaMinutes,
      warning: freshnessWarning,
    },
    pollutantDeltas,
    missingPollutantsByLocation,
    scientificWarnings,
    guardrailDisclaimers: {
      noCitywideAggregationNotice: CITYWIDE_AGGREGATION_DISCLAIMER,
      noNeighborhoodSafetyRankingNotice: SAFETY_RANKING_PROHIBITION_DISCLAIMER,
    },
  };
}
