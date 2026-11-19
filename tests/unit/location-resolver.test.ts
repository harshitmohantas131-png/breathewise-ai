import { describe, it, expect } from "vitest";
import {
  resolveLocationLabel,
  MONITORED_URBAN_CENTERS,
} from "@/lib/aq/location-resolver";

describe("Location Resolver", () => {
  it("resolves exact coordinates of monitored Indian cities", () => {
    const delhi = resolveLocationLabel({ latitude: 28.6139, longitude: 77.209 });
    expect(delhi.city).toBe("New Delhi");
    expect(delhi.country).toBe("India");

    const jalandhar = resolveLocationLabel({ latitude: 31.326, longitude: 75.5762 });
    expect(jalandhar.city).toBe("Jalandhar");
    expect(jalandhar.region).toContain("Punjab");

    const mumbai = resolveLocationLabel({ latitude: 19.0596, longitude: 72.8295 });
    expect(mumbai.city).toBe("Mumbai");
  });

  it("resolves coordinates within proximity threshold to the nearest city", () => {
    // 28.62, 77.21 is ~1 km from central New Delhi
    const nearDelhi = resolveLocationLabel({ latitude: 28.62, longitude: 77.21 });
    expect(nearDelhi.city).toBe("New Delhi");
  });

  it("returns formatted coordinates fallback for unmonitored locations", () => {
    // Coordinate in the Pacific Ocean (0, 0)
    const remoteLocation = resolveLocationLabel({ latitude: 0.1234, longitude: 0.5678 });
    expect(remoteLocation.city).toBe("Lat: 0.12, Lon: 0.57");
    expect(remoteLocation.country).toBe("Custom Coordinates");
  });

  it("contains all 7 major monitored urban smog centers", () => {
    expect(MONITORED_URBAN_CENTERS.length).toBe(7);
  });
});

