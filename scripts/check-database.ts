import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import { Pool } from "pg";

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("Missing DATABASE_URL");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1, connectionTimeoutMillis: 5000 });
  try {
    const result = await pool.query<{current_user: string; postgis: string}>(
      "SELECT current_user, (SELECT extversion FROM pg_extension WHERE extname = 'postgis') AS postgis",
    );
    if (result.rows[0]?.current_user !== "safezone_app") {
      throw new Error("Refusing a privileged runtime connection. DATABASE_URL must use safezone_app.");
    }
    if (!result.rows[0]?.postgis) throw new Error("PostGIS extension is not installed");
    const privateRows = await pool.query("SELECT id FROM public.reports LIMIT 1");
    if (privateRows.rows.length > 0) throw new Error("RLS leak: the unauthenticated runtime role can read private reports");
    console.log("Database OK: restricted role, PostGIS, unauthenticated report isolation");
  } finally { await pool.end(); }
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
