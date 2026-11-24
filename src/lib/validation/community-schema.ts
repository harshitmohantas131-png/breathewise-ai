import { z } from "zod";

export const MonitoringClassificationSchema = z.enum([
  "physical_station",
  "modelled_coordinate",
]);

export const DataFreshnessStatusSchema = z.enum([
  "fresh",
  "stale",
  "outdated",
  "unknown",
]);

export const MonitoredPollutantKeySchema = z.enum([
  "pm25",
  "pm10",
  "o3",
  "no2",
  "so2",
  "co",
  "nh3",
  "no",
]);

export const CommunityLocationSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().min(1).max(200),
  neighborhood: z.string().min(1).max(100),
  city: z.string().min(1).max(100),
  stateOrRegion: z.string().min(1).max(100),
  country: z.string().min(1).max(100),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  classification: MonitoringClassificationSchema,
  provider: z.string().min(1).max(100),
  pollutantCoverage: z.array(MonitoredPollutantKeySchema).min(1),
  provenance: z.object({
    sourceName: z.string().min(1),
    description: z.string().min(1),
    updateFrequency: z.string().min(1),
    limitations: z.string().min(1),
    spatialResolution: z.string().optional(),
  }),
});

/**
 * Request schema for /api/community/air-quality
 */
export const CommunityAirQualityRequestSchema = z.object({
  locationIds: z
    .array(z.string().min(1).max(100))
    .min(1, "At least one location ID must be specified.")
    .max(20, "Cannot query more than 20 community locations simultaneously.")
    .optional(),
  boundingBox: z
    .object({
      minLat: z.number().min(-90).max(90),
      maxLat: z.number().min(-90).max(90),
      minLon: z.number().min(-180).max(180),
      maxLon: z.number().min(-180).max(180),
    })
    .refine((b) => b.minLat <= b.maxLat && b.minLon <= b.maxLon, {
      message: "minLat must be <= maxLat and minLon must be <= maxLon.",
    })
    .optional(),
  scale: z.enum(["cpcb", "us-epa", "openweather"]).optional().default("cpcb"),
});

export type CommunityAirQualityRequest = z.infer<typeof CommunityAirQualityRequestSchema>;
