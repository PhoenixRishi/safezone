import "server-only";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { encodeZone } from "@/lib/safety/geohash";
import type { ReportInput } from "@/lib/safety/validation";

const existence = z.object({ recent: z.boolean() });
const created = z.object({ id: z.uuid() });

export class DuplicateZoneReportError extends Error {
  constructor() { super("Only one report per area every six hours is allowed"); }
}

export async function createSafetyReport(actorId: string, data: ReportInput) {
  const zoneId = encodeZone(data.latitude, data.longitude);
  return getDb().transaction(async (tx) => {
    // RLS identity is always scoped to a single connection AND transaction.
    await tx.execute(sql`SELECT set_config('safezone.user_id', ${actorId}, true)`);
    // Serialize reports for this user/zone; avoids concurrent bypass of 6-hour rule.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${actorId}), hashtext(${zoneId}))`);

    const existing = await tx.execute(sql`
      SELECT EXISTS(
        SELECT 1 FROM public.reports
        WHERE user_id = ${actorId} AND zone_id = ${zoneId}
          AND created_at > now() - interval '6 hours'
      ) AS recent
    `);
    if (existence.parse(existing.rows[0]).recent) throw new DuplicateZoneReportError();

    await tx.execute(sql`
      INSERT INTO public.zones (id, boundary)
      VALUES (${zoneId}, extensions.ST_SetSRID(extensions.ST_GeomFromGeoHash(${zoneId}), 4326))
      ON CONFLICT (id) DO NOTHING
    `);
    const saved = await tx.execute(sql`
      INSERT INTO public.reports (
        user_id, zone_id, exact_location, category, severity, period, note,
        is_anonymous, status, expires_at
      ) VALUES (
        ${actorId}, ${zoneId},
        extensions.ST_SetSRID(extensions.ST_MakePoint(${data.longitude}, ${data.latitude}), 4326),
        ${data.category}::report_category, ${data.severity}::report_severity,
        ${data.period}::time_of_day, ${data.note || null}, ${data.anonymous},
        'published'::report_status, now() + interval '90 days'
      ) RETURNING id
    `);
    return { id: created.parse(saved.rows[0]).id, zoneId };
  });
}

export const privateReportSchema = z.object({
  id: z.uuid(), zone_id: z.string(), category: z.string(),
  severity: z.string(), period: z.string(), created_at: z.coerce.date(),
  status: z.string(), anonymous: z.boolean(),
});

export async function getOwnReports(actorId: string) {
  const rows = await getDb().transaction(async tx => {
    await tx.execute(sql`SELECT set_config('safezone.user_id', ${actorId}, true)`);
    return tx.execute(sql`
      SELECT id, zone_id, category::text, severity::text, period::text,
        created_at, status::text, is_anonymous AS anonymous
      FROM public.reports WHERE user_id = ${actorId}
      ORDER BY created_at DESC LIMIT 20
    `);
  });
  return z.array(privateReportSchema).parse(rows.rows);
}
