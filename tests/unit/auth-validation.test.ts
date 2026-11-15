import { describe, expect, it } from "vitest";
import { registrationSchema, inviteSchema, usernameSchema, passwordSchema } from "@/lib/auth/validation";

describe("Phase 2 validation", () => {
  it("normalizes user identifiers", () => {
    const user = registrationSchema.parse({ name: "Jane Doe", username: "Jane_123", email: "Jane@EXAMPLE.COM", password: "valid-password" });
    expect(user.username).toBe("jane_123");
    expect(user.email).toBe("jane@example.com");
  });
  it("rejects weak and oversized passwords", () => {
    expect(passwordSchema.safeParse("short").success).toBe(false);
    expect(passwordSchema.safeParse("x".repeat(129)).success).toBe(false);
  });
  it("rejects injected roles, invalid usernames and department identifiers", () => {
    expect(usernameSchema.safeParse("police/admin").success).toBe(false);
    expect(inviteSchema.safeParse({ email: "officer@example.com", departmentId: "bad" }).success).toBe(false);
    expect(Object.keys(registrationSchema.shape)).not.toContain("role");
  });
});
