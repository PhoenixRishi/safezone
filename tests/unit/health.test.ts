import { describe, expect, it } from "vitest";
import { getHealthResult } from "@/lib/health";

describe("infrastructure health", () => {
  it("returns healthy only when BOTH dependencies are up", () => {
    expect(getHealthResult("up", "up")).toEqual({ status: "ok", checks: { database: "up", redis: "up" } });
  });
  it.each([["down", "up"], ["up", "down"], ["down", "down"]] as const)("degrades for %s / %s", (db, redis) => {
    expect(getHealthResult(db, redis).status).toBe("degraded");
  });
});
