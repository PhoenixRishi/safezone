import { NextResponse } from "next/server";
import { getPool } from "@/lib/db/client";
import { getRedis } from "@/lib/upstash";
import { getHealthResult, type DependencyState } from "@/lib/health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let database: DependencyState = "down";
  let redis: DependencyState = "down";
  try {
    await getPool().query("SELECT 1");
    database = "up";
  } catch { /* No provider internals or credentials in API output. */ }

  try {
    if ((await getRedis().ping()) === "PONG") redis = "up";
  } catch { /* Redis unavailable. */ }

  const result = getHealthResult(database, redis);
  return NextResponse.json(result, {
    status: result.status === "ok" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
