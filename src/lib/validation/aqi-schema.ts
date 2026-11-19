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
  nh3: z.number().nonnegative().optional(),
  no: z.number().nonnegative().optional(),
});

export const AQICategorySchema = z.enum([
  "good",
  "moderate",
  "unhealthy-sensitive",
  "unhealthy",
  "very-unhealthy",
  "hazardous",
]);

export const CPCBCategorySchema = z.enum([
  "good",
  "satisfactory",
  "moderate",
  "poor",
  "very-poor",
  "severe",
]);

export const AirQualityQuerySchema = z.object({
  lat: z.coerce
    .number({ invalid_type_error: "Latitude must be a valid number" })
    .min(-90, "Latitude must be >= -90")
    .max(90, "Latitude must be <= 90"),
  lon: z.coerce
    .number({ invalid_type_error: "Longitude must be a valid number" })
    .min(-180, "Longitude must be >= -180")
    .max(180, "Longitude must be <= 180"),
  hours: z.coerce.number().int().min(1).max(96).optional().default(24),
});

// ==============================================================================
// Upstream OpenWeather Response Validation Schemas
// ==============================================================================

export const OpenWeatherComponentsSchema = z.object({
  co: z.number(),
  no: z.number().optional(),
  no2: z.number(),
  o3: z.number(),
  so2: z.number(),
  pm2_5: z.number(),
  pm10: z.number(),
  nh3: z.number().optional(),
});

export const OpenWeatherItemSchema = z.object({
  main: z.object({
    aqi: z.union([
      z.literal(1),
      z.literal(2),
      z.literal(3),
      z.literal(4),
      z.literal(5),
    ]),
  }),
  components: OpenWeatherComponentsSchema,
  dt: z.number().int(),
});

export const OpenWeatherResponseSchema = z.object({
  coord: z
    .object({
      lon: z.number(),
      lat: z.number(),
    })
    .optional(),
  list: z.array(OpenWeatherItemSchema).min(1, "OpenWeather response list cannot be empty"),
});

export type GeoLocationInput = z.infer<typeof GeoLocationSchema>;
export type AirQualityQueryInput = z.infer<typeof AirQualityQuerySchema>;
export type OpenWeatherResponseValidated = z.infer<typeof OpenWeatherResponseSchema>;
