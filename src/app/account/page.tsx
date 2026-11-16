import Link from "next/link";
import { requireActor } from "@/lib/auth/authorization";
import { AccountControls } from "@/components/auth/account-controls";
export const dynamic = "force-dynamic";
export default async function AccountPage() {
  const user = await requireActor();
  return <main id="main" className="mx-auto max-w-4xl px-5 py-10">
    <h1 className="text-3xl font-extrabold">Your SafeZone account</h1>
    <dl className="mt-6 grid gap-3 rounded-xl border border-slate-300 p-5 dark:border-slate-700">
      <div><dt className="text-xs text-slate-500 dark:text-slate-400">Name</dt><dd>{user.name}</dd></div>
      <div><dt className="text-xs text-slate-500 dark:text-slate-400">Verified email</dt><dd>{user.email}</dd></div>
      <div><dt className="text-xs text-slate-500 dark:text-slate-400">Role</dt><dd className="capitalize">{user.role}</dd></div>
    </dl>
    {user.role === "admin" && <Link className="mt-5 inline-block text-rose-700 underline dark:text-rose-300" href="/admin/police">Manage police access</Link>}
    <p className="mt-5"><Link className="font-semibold text-rose-700 underline dark:text-rose-300" href="/map">Open safety map and report an unsafe area</Link> · <Link className="font-semibold text-rose-700 underline dark:text-rose-300" href="/my-reports">My reports</Link></p>
    <AccountControls />
    <p className="mt-10 text-sm text-slate-600 dark:text-slate-300">Emergency dispatch is not operational yet. In India, call <a href="tel:112" className="underline">112</a> for immediate help.</p>
  </main>;
}
