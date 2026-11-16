import Link from "next/link";
import { requireActor } from "@/lib/auth/authorization";
import { getOwnReports } from "@/lib/safety/reporting";

export const dynamic = "force-dynamic";
export const metadata = { title: "My private reports | SafeZone" };

export default async function MyReportsPage() {
  const actor = await requireActor();
  const reports = await getOwnReports(actor.id);
  return <main id="main" className="mx-auto max-w-4xl px-5 py-10">
    <Link href="/map" className="text-sm font-semibold text-rose-700 underline dark:text-rose-300">Back to risk map</Link>
    <h1 className="mt-4 text-3xl font-extrabold">My private reports</h1>
    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Only your authenticated account can view these entries. Exact locations and notes are deliberately omitted here.</p>
    {reports.length === 0 ? <p className="mt-7 rounded-lg border border-slate-300 p-5 dark:border-slate-700">You haven&apos;t submitted a report yet.</p> :
      <ul className="mt-6 space-y-3">
        {reports.map(report => <li key={report.id} className="rounded-xl border border-slate-300 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="capitalize">{report.category.replaceAll("_", " ")}</strong>
            <span className="text-xs text-slate-600 dark:text-slate-300">{report.created_at.toLocaleDateString("en-IN", { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" })}</span>
          </div>
          <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">Area {report.zone_id} · {report.severity} · {report.period} · {report.status}</p>
          {report.anonymous && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Anonymous display preference enabled</p>}
        </li>)}
      </ul>
    }
  </main>;
}
