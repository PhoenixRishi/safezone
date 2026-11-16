import { describe, it, expect } from "vitest";
import { decayedWeight, riskLevel, isPubliclyVisible } from "@/lib/safety/risk";

describe("risk score and privacy", () => {
  it("halves every 14 days", () => {
    expect(decayedWeight("dangerous", 0)).toBe(6);
    expect(decayedWeight("dangerous", 14)).toBe(3);
    expect(decayedWeight("threatened", 28)).toBe(0.75);
  });
  it("maps risk bands deterministically", () => {
    expect(riskLevel(3.99)).toBe("low");
    expect(riskLevel(4)).toBe("medium");
    expect(riskLevel(9)).toBe("high");
    expect(riskLevel(18)).toBe("critical");
  });
  it("requires three different people; repeats never qualify", () => {
    expect(isPubliclyVisible(["a", "a", "b", "b"])).toBe(false);
    expect(isPubliclyVisible(["a", "b", "c"])).toBe(true);
  });
});
