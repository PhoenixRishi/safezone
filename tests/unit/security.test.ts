import { describe, expect, it } from "vitest";
import { buildCsp } from "@/lib/security/csp";

describe("content security policy", () => {
  it("restricts scripts with a nonce and prevents embedding", () => {
    const csp = buildCsp("nonce123", false, true);
    expect(csp).toContain("'nonce-nonce123'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("upgrade-insecure-requests");
  });
  it("allows dev tooling only in development", () => {
    expect(buildCsp("x", true, false)).toContain("'unsafe-eval'");
    expect(buildCsp("x", true, false)).not.toContain("upgrade-insecure-requests");
    expect(buildCsp("x", false, false)).not.toContain("upgrade-insecure-requests");
  });
});
