"use server";
import { createHash } from "node:crypto";
import { sql, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { users, policeInvites, policeMemberships, authSession, auditLogs } from "@/lib/db/schema";
import { requireActor } from "@/lib/auth/authorization";
import { invitationTokenSchema } from "@/lib/auth/validation";

const inviteRowSchema = z.object({
  id: z.uuid(),
  department_id: z.uuid(),
  email: z.email(),
});

export async function acceptPoliceInvite(formData: FormData) {
  const actor = await requireActor();
  const parsed = invitationTokenSchema.safeParse(formData.get("token"));
  if (!parsed.success) throw new Error("Invalid invitation link");

  const tokenHash = createHash("sha256").update(parsed.data).digest("hex");
  const db = getDb();

  await db.transaction(async (tx) => {
    // FOR UPDATE makes redemption atomic across concurrent Vercel requests.
    const records = await tx.execute(sql`
      SELECT id, department_id, email
      FROM police_invites
      WHERE token_hash = ${tokenHash}
        AND accepted_at IS NULL
        AND expires_at > now()
      FOR UPDATE
    `);
    // Raw SQL rows have unknown field types: validate before authorizing or writing.
    const inviteResult = inviteRowSchema.safeParse(records.rows[0]);
    if (
      !inviteResult.success ||
      inviteResult.data.email.toLowerCase() !== actor.email.toLowerCase() ||
      !actor.emailVerified
    ) {
      throw new Error("This invitation is expired, used, or not issued for your verified email");
    }
    const invite = inviteResult.data;

    const [current] = await tx.select({ role: users.role })
      .from(users)
      .where(eq(users.id, actor.id))
      .limit(1);
    if (!current || current.role === "admin") {
      throw new Error("Cannot change this account's role");
    }

    await tx.update(users)
      .set({ role: "police", updatedAt: new Date() })
      .where(eq(users.id, actor.id));

    await tx.insert(policeMemberships).values({
      userId: actor.id,
      departmentId: invite.department_id,
    }).onConflictDoNothing();

    await tx.update(policeInvites)
      .set({ acceptedAt: new Date(), acceptedBy: actor.id })
      .where(eq(policeInvites.id, invite.id));

    await tx.insert(auditLogs).values({
      actorUserId: actor.id,
      departmentId: invite.department_id,
      action: "police.invite.accept",
      resourceType: "police_invite",
      resourceId: invite.id,
    });

    // All existing sessions revoked after role change; user must sign in again.
    await tx.delete(authSession).where(eq(authSession.userId, actor.id));
  });

  redirect("/login?invited=1");
}
