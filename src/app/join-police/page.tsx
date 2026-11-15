import { requireActor } from "@/lib/auth/authorization";
import { acceptPoliceInvite } from "./actions";
export const dynamic = "force-dynamic";
export default async function PoliceJoinPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const actor = await requireActor();
  const { token } = await searchParams;
  return <main id="main" className="mx-auto max-w-xl px-5 py-12">
    <h1 className="text-3xl font-bold">Accept police invitation</h1>
    <p className="mt-4">Signed in as <strong>{actor.email}</strong>. The invite must match your verified email address.</p>
    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">Your existing sessions will be signed out and you&apos;ll need to sign in again after accepting.</p>
    <form action={acceptPoliceInvite} className="mt-8">
      <input type="hidden" name="token" value={token || ""} />
      <button disabled={!token} className="rounded-lg bg-rose-700 px-5 py-3 font-semibold text-white disabled:opacity-60">Accept police access</button>
    </form>
    {!token && <p role="alert" className="mt-4 text-rose-700">Invitation token is missing.</p>}
  </main>;
}
