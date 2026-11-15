import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("Argon2id password hashing", () => {
  it("verifies the right password and rejects a wrong password", async () => {
    const hashed = await hashPassword("correct horse battery staple");
    expect(hashed).toMatch(/^\$argon2id\$/);
    expect(await verifyPassword({ hash: hashed, password: "correct horse battery staple" })).toBe(true);
    expect(await verifyPassword({ hash: hashed, password: "wrong pass" })).toBe(false);
  }, 20000);
});
