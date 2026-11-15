import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

export type SafezoneRole = "user" | "police" | "admin";

export async function getActor() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  // Always read current permissions from DB; never trust a cached role in a cookie.
  const [user] = await getDb().select({
    id: users.id, email: users.email, name: users.name, role: users.role,
    disabledAt: users.disabledAt, emailVerified: users.emailVerified,
  }).from(users).where(eq(users.id, session.user.id)).limit(1);
  if (!user || user.disabledAt || !user.emailVerified) return null;
  return user;
}
export async function requireActor() {
  const actor = await getActor();
  if (!actor) redirect("/login");
  return actor;
}
export async function requireAdmin() {
  const actor = await requireActor();
  if (actor.role !== "admin") redirect("/account");
  return actor;
}
