"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { passwordSchema } from "@/lib/auth/validation";

export function AccountControls() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function signOut(all = false) {
    setBusy(true); setMessage("");
    try {
      if (all) {
        const result = await authClient.revokeSessions();
        if (result.error) throw new Error(result.error.message || "Failed to revoke sessions");
        // Session may already be invalid, so sign-out can return unauthorized.
        await authClient.signOut();
      } else {
        const result = await authClient.signOut();
        if (result.error) throw new Error(result.error.message || "Failed to sign out");
      }
      router.replace("/login"); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Request failed"); setBusy(false); }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    const currentPassword = String(fd.get("currentPassword") || "");
    const newPassword = String(fd.get("newPassword") || "");
    const parsed = passwordSchema.safeParse(newPassword);
    if (!parsed.success) { setMessage(parsed.error.issues[0].message); return; }
    const form = event.currentTarget;
    setBusy(true); setMessage("");
    try {
      const result = await authClient.changePassword({ currentPassword, newPassword: parsed.data, revokeOtherSessions: true });
      if (result.error) throw new Error(result.error.message || "Could not change password");
      setMessage("Password changed. Other devices were signed out.");
      form.reset();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Request failed"); }
    finally { setBusy(false); }
  }

  return <section aria-label="Account security" className="mt-8 space-y-8">
    {message && <p role="status" className="rounded-lg border p-3 text-sm">{message}</p>}
    <form onSubmit={changePassword} className="max-w-md space-y-4 rounded-xl border border-slate-300 p-5 dark:border-slate-700">
      <h2 className="font-bold">Change password</h2>
      <label className="block text-sm">Current password<input name="currentPassword" required type="password" autoComplete="current-password" className="mt-1 w-full rounded border bg-transparent p-2" /></label>
      <label className="block text-sm">New password<input name="newPassword" required minLength={8} maxLength={128} type="password" autoComplete="new-password" className="mt-1 w-full rounded border bg-transparent p-2" /></label>
      <button disabled={busy} className="rounded-lg bg-rose-700 px-4 py-2 font-semibold text-white disabled:opacity-60">Change password</button>
    </form>
    <SessionDevices />
    <div className="flex flex-wrap gap-3">
      <button type="button" disabled={busy} onClick={() => void signOut()} className="rounded-lg border border-slate-400 px-4 py-2 disabled:opacity-60">Sign out</button>
      <button type="button" disabled={busy} onClick={() => void signOut(true)} className="rounded-lg bg-rose-700 px-4 py-2 font-semibold text-white disabled:opacity-60">Sign out of every device</button>
    </div>
  </section>;
}


function SessionDevices() {
  const [sessions, setSessions] = useState<Array<{ token: string; createdAt: Date; userAgent?: string | null; ipAddress?: string | null }>>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function refresh() {
    setLoading(true);
    try {
      const result = await authClient.listSessions();
      if (result.error) throw new Error(result.error.message || "Sessions unavailable");
      setSessions((result.data || []).map((s) => ({
        token: s.token, createdAt: new Date(s.createdAt), userAgent: s.userAgent, ipAddress: s.ipAddress,
      })));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load sessions"); }
    finally { setLoading(false); }
  }
  return <div className="max-w-xl rounded-xl border border-slate-300 p-5 dark:border-slate-700">
    <h2 className="font-bold">Devices and sessions</h2>
    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Only sessions belonging to your account are shown. Session tokens are never displayed.</p>
    {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
    <ul className="mt-4 space-y-3">
      {sessions.map((s) => <li key={s.token} className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
        <span><span className="block break-all">{(s.userAgent || "Unknown device").slice(0, 90)}</span><span className="text-xs text-slate-500 dark:text-slate-400">{s.createdAt.toLocaleString()}</span></span>
        <button type="button" disabled={loading} className="rounded border border-rose-700 px-3 py-1 text-rose-700 dark:text-rose-300" onClick={async () => {
          setLoading(true);
          const result = await authClient.revokeSession({ token: s.token });
          if (result.error) setError(result.error.message || "Unable to revoke session");
          else await refresh();
          setLoading(false);
        }}>Revoke</button>
      </li>)}
    </ul>
    <button type="button" onClick={() => void refresh()} disabled={loading} className="mt-4 rounded border px-3 py-1 text-sm disabled:opacity-60">Load / refresh sessions</button>
  </div>;
}
