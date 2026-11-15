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
