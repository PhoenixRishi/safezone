import "server-only";
import { createHmac } from "node:crypto";
import { z } from "zod";
import { getRedis } from "@/lib/upstash";
import { getAuthEnv } from "@/lib/env";

// Single atomic increment (one key per identity/window). Fail closed on Redis outage.
const LUA = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1])) end
local ttl = redis.call('TTL', KEYS[1])
return {count, ttl}
`;
const responseSchema = z.tuple([z.number().int(), z.number().int()]);

export async function consumeReportLimit(identity: string, max: number, seconds: number) {
  // Keyed digest avoids keeping a reversible raw IP in Redis.
  const digest = createHmac("sha256", getAuthEnv().BETTER_AUTH_SECRET).update(identity).digest("hex");
  const response: unknown = await getRedis().eval(LUA, [`sz:report:${digest}`], [seconds]);
  const [count, ttl] = responseSchema.parse(response);
  return { allowed: count <= max, retryAfter: Math.max(1, ttl) };
}
