import { NextResponse } from "next/server";
import { getActor } from "@/lib/auth/authorization";
import { getOwnReports } from "@/lib/safety/reporting";
export const dynamic = "force-dynamic";
export async function GET() {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const reports = await getOwnReports(actor.id);
    return NextResponse.json({ reports }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Your reports are unavailable" }, { status: 503 });
  }
}
