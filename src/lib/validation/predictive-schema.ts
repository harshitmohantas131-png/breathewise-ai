import { z } from "zod";

export const PredictionHorizonSchema = z.enum(["6h", "12h", "24h"]);

export const WeatherInfluenceInputSchema = z.object({
  source: z.string().trim().min(1).max(200),
  freshness: z.enum(["fresh", "stale", "historical"]).default("fresh"),
  temperatureCelsius: z.number().min(-50).max(60).nullable().optional(),
  relativeHumidityPercent: z.number().min(0).max(100).nullable().optional(),
  windSpeedMps: z.number().min(0).max(150).nullable().optional(),
  windDirectionDegrees: z.number().min(0).max(360).nullable().optional(),
  precipitationMm: z.number().min(0).max(500).nullable().optional(),
  meteorologicalContext: z.string().trim().max(500).nullable().optional(),
  recordedAt: z.string().datetime().optional(),
});

export const GeneratePredictionSchema = z.object({
  locationId: z.string().trim().min(1, "Location ID is required").max(100),
  geographicReference: z.string().trim().max(200).optional(),
  pollutant: z.string().trim().min(1).max(50).default("PM2.5"),
  horizon: PredictionHorizonSchema.default("6h"),
  observationIds: z.array(z.string().trim().min(1)).max(200).optional(),
  customObservations: z
    .array(
      z.object({
        id: z.string().optional(),
        timestamp: z.string().datetime(),
        value: z.number().nonnegative(),
        unit: z.string().trim().min(1),
        pollutant: z.string().trim().min(1),
        methodology: z.string().trim().min(1).default("regulatory_reference_station"),
        calibrationState: z.string().trim().max(100).nullable().optional(),
        dataFreshness: z.enum(["fresh", "stale", "historical"]).default("fresh"),
        geographicReference: z.string().trim().min(1),
      })
    )
    .max(200)
    .optional(),
  weatherData: WeatherInfluenceInputSchema.optional(),
  comparisonNotes: z.string().trim().max(500).optional(),
});

export const QueryForecastsSchema = z.object({
  locationId: z.string().trim().max(100).optional(),
  pollutant: z.string().trim().max(50).optional(),
  horizon: PredictionHorizonSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const QueryTrendsSchema = z.object({
  locationId: z.string().trim().min(1, "Location ID is required").max(100),
  pollutant: z.string().trim().max(50).default("PM2.5"),
  windowHours: z.coerce.number().int().min(3).max(72).default(24),
});

export const QueryRiskSchema = z.object({
  locationId: z.string().trim().min(1, "Location ID is required").max(100),
  horizon: PredictionHorizonSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const QueryBacktestSchema = z.object({
  locationId: z.string().trim().min(1, "Location ID is required").max(100),
  pollutant: z.string().trim().max(50).default("PM2.5"),
  horizon: PredictionHorizonSchema.default("6h"),
  limit: z.coerce.number().int().min(4).max(200).default(48),
  stepHours: z.coerce.number().int().min(1).max(12).default(1),
  minPaired: z.coerce.number().int().min(1).max(50).default(3),
  targetToleranceMinutes: z.coerce.number().int().min(5).max(180).optional(),
});

export type GeneratePredictionInput = z.infer<typeof GeneratePredictionSchema>;
export type QueryForecastsInput = z.infer<typeof QueryForecastsSchema>;
export type QueryTrendsInput = z.infer<typeof QueryTrendsSchema>;
export type QueryRiskInput = z.infer<typeof QueryRiskSchema>;
export type QueryBacktestInput = z.infer<typeof QueryBacktestSchema>;
