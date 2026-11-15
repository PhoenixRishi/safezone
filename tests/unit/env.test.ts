import { describe, expect, it } from "vitest";
import { parseServerEnv } from "@/lib/env";

const valid = {
  DATABASE_URL: "postgresql://safezone_app.example:pw@example.pooler.supabase.com:6543/postgres?sslmode=verify-full",
  UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "test-only-token",
};

describe("server environment", () => {
  it("accepts hosted PostgreSQL and Upstash HTTPS", () => {
    expect(parseServerEnv(valid).LOG_LEVEL).toBe("info");
  });
  it("rejects missing database URL", () => {
    expect(() => parseServerEnv({ ...valid, DATABASE_URL: undefined })).toThrow();
  });
  it("rejects plaintext Upstash URLs", () => {
    expect(() => parseServerEnv({ ...valid, UPSTASH_REDIS_REST_URL: "http://example.com" })).toThrow();
  });
  it("requires a Redis secret", () => {
    expect(() => parseServerEnv({ ...valid, UPSTASH_REDIS_REST_TOKEN: "" })).toThrow();
  });
});
