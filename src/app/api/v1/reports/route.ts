import { NextRequest, NextResponse } from "next/server";
import { getActor } from "@/lib/auth/authorization";
import { getAuthEnv } from "@/lib/env";
import { reportInputSchema } from "@/lib/safety/validation";
import { createSafetyReport, DuplicateZoneReportError } from "@/lib/safety/reporting";
import { consumeReportLimit } from "@/lib/safety/limits";

export const dynamic = "force-dynamic";
export async function POST(request: NextRequest) {
  const trustedOrigin = new URL(getAuthEnv().BETTER_AUTH_URL).origin;
  if (request.headers.get("origin") !== trustedOrigin) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ error: "JSON required" }, { status: 415 });
  }
  const actor = await getActor();
  if (!actor) return NextResponse.json({ error: "Sign in with a verified account first" }, { status: 401 });

  // Bound request size before parsing; do not log GPS coordinates or user notes.
  const reader = request.body?.getReader();
  if (!reader) return NextResponse.json({ error: "Empty request" }, { status: 400 });
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 4096) {
      await reader.cancel();
      return NextResponse.json({ error: "Request too large" }, { status: 413 });
    }
    chunks.push(value);
  }
  let payload: unknown;
  try {
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    payload = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return NextResponse.json({ error: "Malformed JSON" }, { status: 400 });
  }
  const input = reportInputSchema.safeParse(payload);
  if (!input.success) return NextResponse.json({ error: "Invalid location or report details" }, { status: 400 });

  try {
    // Authenticated user limit is authoritative; IP limit is a second abuse guard.
    const userLimit = await consumeReportLimit(`user:${actor.id}`, 10, 86400);
    if (!userLimit.allowed) return NextResponse.json({ error: "Daily reporting limit reached" }, {
      status: 429, headers: { "Retry-After": String(userLimit.retryAfter) },
    });
    // Vercel manages this header. Never trust the browser to choose a user ID.
    const ip = request.headers.get("x-vercel-forwarded-for") ?? request.headers.get("x-real-ip") ?? "unavailable";
    const ipLimit = await consumeReportLimit(`ip:${ip.split(",")[0].trim()}`, 30, 86400);
    if (!ipLimit.allowed) return NextResponse.json({ error: "Too many requests" }, {
      status: 429, headers: { "Retry-After": String(ipLimit.retryAfter) },
    });
    const result = await createSafetyReport(actor.id, input.data);
    return NextResponse.json({ ...result, message: "Report saved privately. A zone appears after three distinct people report it." }, {
      status: 201, headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof DuplicateZoneReportError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    // Fail closed if Redis/Postgres fails; never print exact coordinates or notes.
    return NextResponse.json({ error: "Report could not be saved. Please try again." }, { status: 503 });
  }
}
