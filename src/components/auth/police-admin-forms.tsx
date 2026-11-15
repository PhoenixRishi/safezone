"use client";
import { useActionState } from "react";
import { createDepartment, invitePolice, type ActionState } from "@/app/admin/police/actions";

const initial: ActionState = { ok: false, message: "" };
const style = "mt-1 w-full rounded-lg border border-slate-400 bg-transparent p-2 focus-visible:outline-2 focus-visible:outline-rose-600";
export function PoliceAdminForms({ departments }: { departments: { id: string; name: string }[] }) {
  const [departmentState, departmentAction, departmentPending] = useActionState(createDepartment, initial);
  const [inviteState, inviteAction, invitePending] = useActionState(invitePolice, initial);
  return <div className="mt-8 grid gap-6 md:grid-cols-2">
    <form action={departmentAction} className="space-y-4 rounded-xl border border-slate-300 p-5 dark:border-slate-700">
      <h2 className="font-bold">Create police department</h2>
      <label className="block text-sm">Department name<input name="name" required minLength={3} maxLength={160} className={style} /></label>
      <button disabled={departmentPending} className="rounded-lg bg-rose-700 px-4 py-2 text-white disabled:opacity-60">Create department</button>
      {departmentState.message && <p role="status" className="text-sm">{departmentState.message}</p>}
    </form>
    <form action={inviteAction} className="space-y-4 rounded-xl border border-slate-300 p-5 dark:border-slate-700">
      <h2 className="font-bold">Invite verified police personnel</h2>
      <label className="block text-sm">Officer email<input name="email" type="email" required autoComplete="email" className={style} /></label>
      <label className="block text-sm">Department<select name="departmentId" required className={style} defaultValue="">
        <option value="" disabled>Select department</option>
        {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select></label>
      <button disabled={invitePending || departments.length === 0} className="rounded-lg bg-rose-700 px-4 py-2 text-white disabled:opacity-60">Email invite</button>
      {inviteState.message && <p role="status" className="text-sm">{inviteState.message}</p>}
    </form>
  </div>;
}
