import { z } from "zod";

const postgresUrl = z.string().url().refine(
  (value) => value.startsWith("postgres://") || value.startsWith("postgresql://"),
  "Expected a PostgreSQL connection URL",
);

export const serverEnvSchema = z.object({
  DATABASE_URL: postgresUrl,
  UPSTASH_REDIS_REST_URL: z.string().url().refine((value) => value.startsWith("https://"), "HTTPS Upstash endpoint required"),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export function parseServerEnv(env: Record<string, string | undefined>) {
  return serverEnvSchema.parse(env);
}

// Values are only accessed when a server-side dependency is used, not at build time.
export function getServerEnv() {
  return parseServerEnv(process.env);
}

// Validated separately so the Phase 1 database checker doesn't need email credentials.
export const authEnvSchema = z.object({
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.string().url().refine((url) =>
    url.startsWith("https://") || url === "http://localhost:3000", "Use an HTTPS origin or localhost"),
  RESEND_API_KEY: z.string().min(5),
  EMAIL_FROM: z.string().min(3),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
}).refine((data) => Boolean(data.GOOGLE_CLIENT_ID) === Boolean(data.GOOGLE_CLIENT_SECRET), {
  message: "Google client ID and secret must both be configured",
});

export function getAuthEnv() {
  return authEnvSchema.parse(process.env);
}
