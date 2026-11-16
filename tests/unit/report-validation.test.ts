import { describe, it, expect } from "vitest";
import { reportInputSchema, zoneQuerySchema } from "@/lib/safety/validation";
const good = { latitude: 12.97, longitude: 77.59, category: "harassment", severity: "threatened", period: "night", anonymous: true };

describe("report validation", () => {
  it("accepts only expected inputs", () => {
    expect(reportInputSchema.safeParse(good).success).toBe(true);
    expect(reportInputSchema.safeParse({ ...good, role: "admin" }).success).toBe(false);
    expect(reportInputSchema.safeParse({ ...good, latitude: 200 }).success).toBe(false);
    expect(reportInputSchema.safeParse({ ...good, longitude: Number.NaN }).success).toBe(false);
    expect(reportInputSchema.safeParse({ ...good, note: "x".repeat(501) }).success).toBe(false);
  });
  it("restricts public API viewports and filters", () => {
    const query = { west: "77.4", south: "12.8", east: "77.8", north: "13.2", period: "night", category: "all" };
    expect(zoneQuerySchema.safeParse(query).success).toBe(true);
    expect(zoneQuerySchema.safeParse({ ...query, east: "110" }).success).toBe(false);
    expect(zoneQuerySchema.safeParse({ ...query, period: "all' OR 1=1 --" }).success).toBe(false);
  });
});
