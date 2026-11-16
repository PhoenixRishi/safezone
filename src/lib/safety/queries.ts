import "server-only";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import type { ZoneQuery } from "@/lib/safety/validation";

const riskRow = z.object({
  zone_id: z.string().regex(/^[0123456789bcdefghjkmnpqrstuvwxyz]{6}$/),
  polygon: z.object({ type: z.literal("Polygon"), coordinates: z.array(z.array(z.tuple([z.number(), z.number()])).min(4)).min(1) }),
  longitude: z.number().finite(),
  latitude: z.number().finite(),
  level: z.enum(["low", "medium", "high", "critical"]),
});
export type PublicZone = z.infer<typeof riskRow>;
export async function getRiskZones(input: ZoneQuery): Promise<PublicZone[]> {
  // The database function is a deliberately narrow, SECURITY DEFINER interface.
  // Reports, coordinates, notes, users, scores and timestamps never cross this boundary.
  const result = await getDb().execute(sql`
    SELECT zone_id, polygon, longitude, latitude, level
    FROM public.safezone_public_risk(
      ${input.west}, ${input.south}, ${input.east}, ${input.north},
      ${input.period === "all" ? null : input.period},
      ${input.category === "all" ? null : input.category}
    )
  `);
  return z.array(riskRow).max(250).parse(result.rows);
}
