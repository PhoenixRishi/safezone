import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { getServerEnv } from "@/lib/env";
import * as schema from "@/lib/db/schema";

let pool: Pool | undefined;

export function getPool(): Pool {
  if (!pool) {
    // Supabase's transaction pooler is compatible with node-postgres unnamed queries.
    // Do not use SQL session state outside a BEGIN ... SET LOCAL ... COMMIT transaction.
    pool = new Pool({
      connectionString: getServerEnv().DATABASE_URL,
      max: 2, // Per Vercel function instance, not a global limit.
      connectionTimeoutMillis: 4000,
      idleTimeoutMillis: 5000,
      allowExitOnIdle: true,
    });
  }
  return pool;
}

export function getDb() {
  return drizzle(getPool(), { schema });
}
