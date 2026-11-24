import {
  CommunityObservation,
  CommunityComparisonResult,
  PollutantComparisonItem,
  AQIComparisonResult,
  MonitoredPollutantKey,
} from "@/types/community";

export const CITYWIDE_AGGREGATION_DISCLAIMER =
  "Official Citywide AQI Prohibition: An official citywide air quality index CANNOT be calculated by mathematically averaging disparate neighborhood observations or coordinate estimates. Under CPCB statutory guidelines, official citywide NAQI requires certified Continuous Ambient Air Quality Monitoring Stations (CAAQMS) reporting statutory 24-hour time-weighted averages across regulatory criteria pollutants. Averaging local microclimates or modelled coordinate estimates creates false precision and obscures severe localized exposure spikes.";

export const SAFETY_RANKING_PROHIBITION_DISCLAIMER =
  "Neighborhood Safety Ranking Prohibition: BreatheWiseAI strictly prohibits ranking neighborhoods as 'safer' or 'more dangerous' based on limited monitoring coverage or coordinate estimates. Differences in monitoring density, wind corridors, point-source emission spikes, and microclimate terrain mean that an area with fewer monitored points or lower coordinate model estimates cannot be assumed to have cleaner air. Residents must exercise protective precautions based on prevailing regional smog conditions.";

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
      aqiComparison: null,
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
    )}). An Indian CPCB NAQI (0-500) reading cannot be directly compared against US EPA AQI or OpenWeather 1-5 ordinal index without mathematical distortion. Numerical AQI deltas are suppressed between divergent scales, though compatible individual pollutant concentrations (µg/m³) are compared below.`;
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
      "Methodological Divergence: Comparison includes both physical ground sensor stations and provider-reported coordinate model estimates. Physical stations capture hyper-local street-level boundary layers and traffic plumes, whereas modelled coordinate estimates represent regional numerical simulations with undisclosed spatial resolution and data sources. Direct comparative deltas between these methodologies are suppressed.";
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

    if (maxDeltaMinutes > 60) {
      freshnessCompatible = false;
      freshnessWarning = `Temporal Divergence: Observation timestamps differ by ${maxDeltaMinutes} minutes (>60 minutes). In severe winter conditions, diurnal thermal inversions alter particulate concentrations rapidly between morning peaks and midday mixing, rendering asynchronous numerical deltas non-comparable.`;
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
        isComparable: true,
      };

      // Pairwise difference when exactly 2 locations
      if (observations.length === 2) {
        const idA = observations[0].locationId;
        const idB = observations[1].locationId;
        const valA = valuesByLocation[idA];
        const valB = valuesByLocation[idB];

        // Methodology, temporal, and unit compatibility checks
        if (!measurementTypeCompatible) {
          item.isComparable = false;
          item.difference = null;
          item.percentDifference = null;
          item.higherLocationId = null;
          item.suppressionReason =
            "Comparative delta suppressed: Comparison between physical ground sensors and modelled coordinate estimates is methodologically incompatible.";
        } else if (!freshnessCompatible) {
          item.isComparable = false;
          item.difference = null;
          item.percentDifference = null;
          item.higherLocationId = null;
          item.suppressionReason =
            `Comparative delta suppressed: Observations were recorded ${maxDeltaMinutes} minutes apart (>60 minutes) under dynamic diurnal conditions.`;
        } else if (valA !== null && valB !== null) {
          // Check unit compatibility
          const unitA = observations[0].reading?.metadata?.pollutantUnits?.[key] || unit;
          const unitB = observations[1].reading?.metadata?.pollutantUnits?.[key] || unit;

          if (unitA !== unitB) {
            item.isComparable = false;
            item.difference = null;
            item.percentDifference = null;
            item.higherLocationId = null;
            item.suppressionReason =
              `Comparative delta suppressed: Incompatible pollutant units (${unitA} vs ${unitB}).`;
          } else {
            const diff = Math.round((valA - valB) * 10) / 10;
            item.difference = diff;
            const avg = (valA + valB) / 2;
            item.percentDifference =
              avg > 0 ? Math.round((Math.abs(diff) / avg) * 1000) / 10 : 0;
            item.higherLocationId = diff > 0 ? idA : diff < 0 ? idB : null;
          }
        }
      }

      pollutantDeltas.push(item);
    }
  });

  // 5. AQI Scale Comparison Evaluation (Strict Ordinal & Scale Incompatibility Rules)
  let aqiComparison: AQIComparisonResult | null = null;

  if (observations.length === 2) {
    const obsA = observations[0];
    const obsB = observations[1];
    const readA = obsA.reading;
    const readB = obsB.reading;

    const scaleA = readA?.scale;
    const scaleB = readB?.scale;
    const aqiA = readA?.aqi ?? null;
    const aqiB = readB?.aqi ?? null;
    const catA = readA?.category ? String(readA.category) : null;
    const catB = readB?.category ? String(readB.category) : null;

    if (!readA || !readB || aqiA === null || aqiB === null) {
      aqiComparison = {
        isComparable: false,
        scaleA,
        scaleB,
        aqiA,
        aqiB,
        categoryA: catA,
        categoryB: catB,
        numericalDelta: null,
        percentDifference: null,
        status: "unavailable",
        explanation: "One or both observations lack active air quality readings.",
      };
    } else if (!measurementTypeCompatible) {
      aqiComparison = {
        isComparable: false,
        scaleA,
        scaleB,
        aqiA,
        aqiB,
        categoryA: catA,
        categoryB: catB,
        numericalDelta: null,
        percentDifference: null,
        status: "methodology_mismatch",
        explanation:
          "Numerical AQI delta suppressed: Comparing physical ground monitoring stations with provider-reported coordinate model estimates is methodologically incompatible.",
      };
    } else if (!freshnessCompatible) {
      aqiComparison = {
        isComparable: false,
        scaleA,
        scaleB,
        aqiA,
        aqiB,
        categoryA: catA,
        categoryB: catB,
        numericalDelta: null,
        percentDifference: null,
        status: "temporal_divergence",
        explanation:
          `Numerical AQI delta suppressed: Observation timestamps differ by ${maxDeltaMinutes} minutes (>60 minutes). Asynchronous AQI comparison is invalid under dynamic diurnal atmospheric conditions.`,
      };
    } else if (!scaleCompatible || scaleA !== scaleB) {
      aqiComparison = {
        isComparable: false,
        scaleA,
        scaleB,
        aqiA,
        aqiB,
        categoryA: catA,
        categoryB: catB,
        numericalDelta: null,
        percentDifference: null,
        status: "incompatible_scales",
        explanation: `Numerical AQI delta suppressed: Incompatible AQI scales (${scaleA} vs ${scaleB}). Each scale uses distinct index ranges, breakpoints, and averaging conventions.`,
      };
    } else if (scaleA === "openweather") {
      // Both are OpenWeather: ordinal 1-5 scale!
      // Rule 1: Never calculate percentage AQI differences using OpenWeather 1-5 index.
      // Rule 2: Never treat it as a 0-500 scale.
      const delta = aqiA - aqiB;
      aqiComparison = {
        isComparable: true,
        scaleA,
        scaleB,
        aqiA,
        aqiB,
        categoryA: catA,
        categoryB: catB,
        numericalDelta: delta,
        percentDifference: null, // STRICT: Strictly null on ordinal scale
        status: "ordinal_scale_step_only",
        explanation:
          "OpenWeather reports an ordinal qualitative index (1–5). Category step difference is reported (+1 to +4 steps), but percentage variances are mathematically invalid on ordinal scales and are strictly suppressed.",
      };
    } else {
      // Continuous 0-500 scales (CPCB or US EPA)
      const diff = Math.round((aqiA - aqiB) * 10) / 10;
      const avg = (aqiA + aqiB) / 2;
      const pct = avg > 0 ? Math.round((Math.abs(diff) / avg) * 1000) / 10 : 0;
      aqiComparison = {
        isComparable: true,
        scaleA,
        scaleB,
        aqiA,
        aqiB,
        categoryA: catA,
        categoryB: catB,
        numericalDelta: diff,
        percentDifference: pct,
        status: "comparable",
        explanation: `Continuous ${scaleA?.toUpperCase()} AQI scale comparison.`,
      };
    }
  }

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
    aqiComparison,
    pollutantDeltas,
    missingPollutantsByLocation,
    scientificWarnings,
    guardrailDisclaimers: {
      noCitywideAggregationNotice: CITYWIDE_AGGREGATION_DISCLAIMER,
      noNeighborhoodSafetyRankingNotice: SAFETY_RANKING_PROHIBITION_DISCLAIMER,
    },
  };
}
