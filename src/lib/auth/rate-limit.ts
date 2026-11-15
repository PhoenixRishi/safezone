import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { getRedis } from "@/lib/upstash";

// Atomic rate limit shared by every Vercel function instance.
// The key is hashed, so raw visitor IPs are never stored in Upstash.
const script = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1])) end
local ttl = redis.call('TTL', KEYS[1])
return {count, ttl}
`;

const rateLimitResponseSchema = z.tuple([z.number().int(), z.number().int()]);

export async function consumeAuthRateLimit(
  key: string,
  rule: { window: number; max: number },
) {
  const digest = createHash("sha256").update(key).digest("hex");
  // Upstash eval returns unknown. Validate the two Redis integers at runtime.
  const response: unknown = await getRedis().eval(
    script,
    [`safezone:auth:limit:${digest}`],
    [Math.ceil(rule.window)],
  );
  const [count, ttl] = rateLimitResponseSchema.parse(response);

  return {
    allowed: count <= rule.max,
    retryAfter: count > rule.max ? Math.max(1, ttl) : null,
  };
}
