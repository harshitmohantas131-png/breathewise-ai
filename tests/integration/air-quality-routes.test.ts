import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { GET as getCurrentAQI } from "@/app/api/air-quality/current/route";
import { GET as getForecastAQI } from "@/app/api/air-quality/forecast/route";
import { airQualityCache } from "@/lib/aq/cache";

describe("Air Quality API Route Handlers", () => {
  const originalEnv = process.env.OPENWEATHER_API_KEY;

  beforeEach(() => {
    airQualityCache.clear();
    process.env.OPENWEATHER_API_KEY = "test-mock-key";
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env.OPENWEATHER_API_KEY = originalEnv;
    vi.restoreAllMocks();
  });

  const mockPayload = {
    coord: { lon: 77.209, lat: 28.6139 },
    list: [
      {
        main: { aqi: 3 },
        components: {
          co: 200,
          no: 0,
          no2: 20,
          o3: 50,
          so2: 10,
          pm2_5: 45,
          pm10: 80,
          nh3: 2,
        },
        dt: 1605182400,
      },
    ],
  };

  describe("GET /api/air-quality/current", () => {
    it("returns 400 Bad Request when coordinates are missing", async () => {
      const req = new NextRequest("http://localhost:3000/api/air-quality/current");
      const res = await getCurrentAQI(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.code).toBe("MISSING_COORDINATES");
    });

    it("returns 400 Bad Request when coordinates are out of valid range", async () => {
      const req = new NextRequest(
        "http://localhost:3000/api/air-quality/current?lat=120&lon=200"
      );
      const res = await getCurrentAQI(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.code).toBe("INVALID_COORDINATES");
    });

    it("returns 200 OK and normalized reading when coordinates are valid", async () => {
      vi.spyOn(global, "fetch").mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockPayload,
      } as unknown as Response);

      const req = new NextRequest(
        "http://localhost:3000/api/air-quality/current?lat=28.6139&lon=77.209"
      );
      const res = await getCurrentAQI(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.provider).toBe("OpenWeather");
      expect(json.data.aqi).toBe(3);
      expect(json.data.pollutants.pm25).toBe(45);
      expect(res.headers.get("Cache-Control")).toContain("s-maxage=600");
    });
  });

  describe("GET /api/air-quality/forecast", () => {
    it("returns 400 Bad Request when coordinates are missing", async () => {
      const req = new NextRequest("http://localhost:3000/api/air-quality/forecast");
      const res = await getForecastAQI(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.code).toBe("MISSING_COORDINATES");
    });

    it("returns 200 OK and forecast list for valid query", async () => {
      vi.spyOn(global, "fetch").mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockPayload,
      } as unknown as Response);

      const req = new NextRequest(
        "http://localhost:3000/api/air-quality/forecast?lat=28.6139&lon=77.209&hours=12"
      );
      const res = await getForecastAQI(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.isForecast).toBe(true);
      expect(Array.isArray(json.data)).toBe(true);
      expect(res.headers.get("Cache-Control")).toContain("s-maxage=1800");
    });
  });
});

