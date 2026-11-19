/**
 * Server-Side In-Memory Air Quality Cache
 *
 * Caching Policy:
 * - Current AQI: 10 minutes TTL (600,000 ms)
 *   Rationale: Meteorological dispersion models and sensor networks at OpenWeather
 *   refresh roughly once per hour. 10 minutes provides high freshness while preventing
 *   rapid burst duplicate upstream API billing.
 * - Forecast AQI: 30 minutes TTL (1,800,000 ms)
 *   Rationale: Forecast simulations are compute-intensive runs updated at 3 to 6-hour cycles.
 *   30 minutes preserves responsiveness and reduces upstream load.
 *
 * Serverless Deployment Architectural Note:
 * On serverless platforms (e.g., Vercel Functions, AWS Lambda), each isolated instance / cold start
 * possesses its own in-memory state. Cache hits occur across sequential invocations of warm instances.
 * For horizontally distributed serverless architectures requiring strict shared caching across all regions,
 * an external low-latency store (such as Redis or Upstash) is recommended in production.
 */

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
  createdAt: number;
}

export class AirQualityCache {
  private store: Map<string, CacheEntry<unknown>> = new Map();
  private maxEntries: number;

  constructor(maxEntries = 200) {
    this.maxEntries = maxEntries;
  }

  /**
   * Generates a deterministic cache key.
   * Coordinates are normalized to 4 decimal places (~11 meters precision)
   * to eliminate floating point rounding discrepancies.
   */
  public generateKey(
    provider: string,
    endpoint: "current" | "forecast",
    latitude: number,
    longitude: number
  ): string {
    const latKey = latitude.toFixed(4);
    const lonKey = longitude.toFixed(4);
    return `${provider.toLowerCase()}:${endpoint}:${latKey}:${lonKey}`;
  }

  /**
   * Retrieves an item from cache if not expired.
   */
  public get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }

    return entry.data as T;
  }

  /**
   * Stores an item with a specified Time-To-Live (TTL).
   * Will never cache undefined or null values.
   */
  public set<T>(key: string, data: T, ttlMs: number): void {
    if (data === null || data === undefined) return;

    // Guard max entries: Evict oldest if capacity exceeded
    if (this.store.size >= this.maxEntries) {
      this.evictOldest();
    }

    this.store.set(key, {
      data,
      expiresAt: Date.now() + ttlMs,
      createdAt: Date.now(),
    });
  }

  /**
   * Check if a valid, unexpired key exists.
   */
  public has(key: string): boolean {
    return this.get(key) !== null;
  }

  /**
   * Manually delete a cache key.
   */
  public delete(key: string): boolean {
    return this.store.delete(key);
  }

  /**
   * Clears all entries (useful for test isolation).
   */
  public clear(): void {
    this.store.clear();
  }

  /**
   * Returns current cache size and telemetry.
   */
  public size(): number {
    this.purgeExpired();
    return this.store.size;
  }

  private evictOldest(): void {
    const firstKey = this.store.keys().next().value;
    if (firstKey) {
      this.store.delete(firstKey);
    }
  }

  private purgeExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (now > entry.expiresAt) {
        this.store.delete(key);
      }
    }
  }
}

// Global server-side singleton instance
export const airQualityCache = new AirQualityCache();

// Standard TTL durations
export const CURRENT_AQI_TTL_MS = 10 * 60 * 1000;  // 10 minutes
export const FORECAST_AQI_TTL_MS = 30 * 60 * 1000; // 30 minutes

