import { describe, it, expect, beforeEach } from "vitest";
import { AirQualityCache } from "@/lib/aq/cache";

describe("AirQualityCache", () => {
  let cache: AirQualityCache;

  beforeEach(() => {
    cache = new AirQualityCache(50);
  });

  it("generates deterministic keys normalized to 4 decimal places", () => {
    const key1 = cache.generateKey("OpenWeather", "current", 28.613912, 77.209023);
    const key2 = cache.generateKey("openweather", "current", 28.613945, 77.209012);
    expect(key1).toBe("openweather:current:28.6139:77.2090");
    expect(key2).toBe(key1);

    const forecastKey = cache.generateKey("OpenWeather", "forecast", 28.6139, 77.209);
    expect(forecastKey).toBe("openweather:forecast:28.6139:77.2090");
    expect(forecastKey).not.toBe(key1);
  });

  it("stores and retrieves cached data before TTL expiry", () => {
    const key = "test:current:28.6139:77.2090";
    const data = { aqi: 150, city: "Delhi" };

    cache.set(key, data, 10000);
    expect(cache.has(key)).toBe(true);
    expect(cache.get(key)).toEqual(data);
  });

  it("returns null for expired cache entries", async () => {
    const key = "test:current:28.6139:77.2090";
    const data = { aqi: 150 };

    // Set with 20ms TTL
    cache.set(key, data, 20);
    expect(cache.has(key)).toBe(true);

    // Wait 35ms
    await new Promise((resolve) => setTimeout(resolve, 35));

    expect(cache.has(key)).toBe(false);
    expect(cache.get(key)).toBeNull();
  });

  it("clears all cache entries cleanly", () => {
    cache.set("key1", { v: 1 }, 10000);
    cache.set("key2", { v: 2 }, 10000);
    expect(cache.size()).toBe(2);

    cache.clear();
    expect(cache.size()).toBe(0);
    expect(cache.get("key1")).toBeNull();
  });
});

