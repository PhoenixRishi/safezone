import { NextRequest, NextResponse } from "next/server";
import { zoneQuerySchema } from "@/lib/safety/validation";
import { getRiskZones } from "@/lib/safety/queries";

export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const input = zoneQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!input.success) return NextResponse.json({ error: "Invalid map bounds or filters. Zoom in." }, { status: 400 });
  try {
    const zones = await getRiskZones(input.data);
    return NextResponse.json({ zones, privacy: "Only geohash zones with three or more distinct reporters are shown." }, {
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return NextResponse.json({ error: "Risk map temporarily unavailable" }, { status: 503 });
  }
}
