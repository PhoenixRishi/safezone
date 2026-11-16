import { describe, expect, it } from "vitest";
import { decodeZoneBounds, encodeZone } from "@/lib/safety/geohash";

describe("six-character privacy zones", () => {
  it("produces a deterministic standard geohash", () => {
    expect(encodeZone(42.6, -5.6)).toBe("ezs42e");
  });
  it("round-trips a coordinate into its containing zone", () => {
    const code = encodeZone(12.9716, 77.5946);
    expect(code).toMatch(/^[0123456789bcdefghjkmnpqrstuvwxyz]{6}$/);
    const b = decodeZoneBounds(code);
    expect(b.south).toBeLessThanOrEqual(12.9716);
    expect(b.north).toBeGreaterThan(12.9716);
    expect(b.west).toBeLessThanOrEqual(77.5946);
    expect(b.east).toBeGreaterThan(77.5946);
  });
  it("rejects invalid coordinates and zone IDs", () => {
    expect(() => encodeZone(Number.NaN, 10)).toThrow();
    expect(() => encodeZone(91, 10)).toThrow();
    expect(() => decodeZoneBounds("Aaaaaa")).toThrow();
  });
});
