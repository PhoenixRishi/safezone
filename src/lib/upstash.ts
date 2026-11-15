import "server-only";
import { Redis } from "@upstash/redis";
import { getServerEnv } from "@/lib/env";

let redis: Redis | undefined;
export function getRedis(): Redis {
  if (!redis) {
    const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = getServerEnv();
    redis = new Redis({ url, token });
  }
  return redis;
}
