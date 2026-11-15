/** One-time, LOCAL-only admin bootstrap. Requires the privileged migration URL. */
import { loadEnvConfig } from "@next/env";
import { Pool } from "pg";
import { emailSchema } from "../src/lib/auth/validation";

loadEnvConfig(process.cwd());
async function main() {
  const email = emailSchema.parse(process.argv[2]);
  if (!process.env.DATABASE_MIGRATION_URL) throw new Error("DATABASE_MIGRATION_URL required (never on Vercel)");
  const pool = new Pool({ connectionString: process.env.DATABASE_MIGRATION_URL, max: 1 });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(798271)");
    const existing = await client.query("SELECT count(*)::int AS total FROM users WHERE role = 'admin'");
    if (existing.rows[0].total !== 0) throw new Error("An admin already exists. Bootstrap is disabled.");
    const result = await client.query(
      `UPDATE users SET role = 'admin', updated_at = now()
       WHERE lower(email) = $1 AND email_verified = true AND role = 'user'
       RETURNING id`, [email],
    );
    if (result.rowCount !== 1) throw new Error("Verified regular user not found");
    await client.query(`INSERT INTO audit_logs (actor_user_id, action, resource_type, resource_id)
      VALUES ($1,'admin.bootstrap','user',$1)`, [result.rows[0].id]);
    await client.query("COMMIT");
    console.log("First admin promoted successfully. Sign out and sign in again.");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); await pool.end(); }
}
main().catch((error) => { console.error(error instanceof Error ? error.message : "Bootstrap failed"); process.exitCode = 1; });
