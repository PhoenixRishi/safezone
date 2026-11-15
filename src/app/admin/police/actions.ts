"use server";
import { randomBytes, createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { policeDepartments, policeInvites, auditLogs } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth/authorization";
import { departmentSchema, inviteSchema } from "@/lib/auth/validation";
import { sendSafezoneEmail } from "@/lib/auth/email";
import { getAuthEnv } from "@/lib/env";

export type ActionState = { ok: boolean; message: string };

export async function createDepartment(_state: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const result = departmentSchema.safeParse({ name: formData.get("name") });
  if (!result.success) return { ok: false, message: result.error.issues[0].message };
  const db = getDb();
  const [record] = await db.insert(policeDepartments).values({ name: result.data.name }).returning({ id: policeDepartments.id });
  await db.insert(auditLogs).values({ actorUserId: admin.id, action: "department.create", resourceType: "police_department", resourceId: record.id });
  return { ok: true, message: "Department created. Refresh to select it for an invitation." };
}

export async function invitePolice(_state: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const result = inviteSchema.safeParse({ email: formData.get("email"), departmentId: formData.get("departmentId") });
  if (!result.success) return { ok: false, message: result.error.issues[0].message };
  const db = getDb();
  const [department] = await db.select({ id: policeDepartments.id, name: policeDepartments.name })
    .from(policeDepartments).where(eq(policeDepartments.id, result.data.departmentId)).limit(1);
  if (!department) return { ok: false, message: "Department not found" };
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const [invite] = await db.insert(policeInvites).values({
    invitedBy: admin.id, departmentId: department.id, email: result.data.email,
    tokenHash, expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
  }).returning({ id: policeInvites.id });
  const { BETTER_AUTH_URL } = getAuthEnv();
  try {
    await sendSafezoneEmail(result.data.email, "SafeZone police access invitation",
      `An administrator invited you to join ${department.name} on SafeZone.\n\n` +
      `Register using this email address, verify your email, and sign in. Then open this invitation link (valid 48 hours, single use):\n` +
      `${BETTER_AUTH_URL}/join-police?token=${token}\n\nIf unexpected, ignore this email.`);
  } catch {
    await db.delete(policeInvites).where(eq(policeInvites.id, invite.id));
    return { ok: false, message: "Unable to send invitation; check Resend configuration." };
  }
  await db.insert(auditLogs).values({ actorUserId: admin.id, action: "police.invite", resourceType: "police_invite", resourceId: invite.id });
  return { ok: true, message: "Invitation sent. The link expires after 48 hours." };
}
