import { z } from "zod";

export const GeoLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  city: z.string().optional(),
  country: z.string().optional(),
  region: z.string().optional(),
});

export const PollutantConcentrationsSchema = z.object({
  pm25: z.number().nonnegative(),
  pm10: z.number().nonnegative(),
  o3: z.number().nonnegative().optional().default(0),
  no2: z.number().nonnegative().optional().default(0),
  so2: z.number().nonnegative().optional().default(0),
  co: z.number().nonnegative().optional().default(0),
});

export const AQICategorySchema = z.enum([
  "good",
  "moderate",
  "unhealthy-sensitive",
  "unhealthy",
  "very-unhealthy",
  "hazardous",
]);

export const AirQualityQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});

export type GeoLocationInput = z.infer<typeof GeoLocationSchema>;
export type AirQualityQueryInput = z.infer<typeof AirQualityQuerySchema>;

