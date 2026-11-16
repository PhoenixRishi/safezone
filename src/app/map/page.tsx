import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { SafetyMap } from "@/components/map/safety-map";
import { getActor } from "@/lib/auth/authorization";
export const dynamic = "force-dynamic";
export const metadata = { title: "Community risk map | SafeZone" };

export default async function MapPage() {
  const actor = await getActor();
  const mapKey = process.env.NEXT_PUBLIC_MAPTILER_KEY ?? "";
  return (
    <main id="main" className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
      <header className="border-b border-slate-200 bg-white/95 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold"><ShieldAlert className="h-6 w-6 text-rose-600"/> SafeZone <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs text-rose-900 dark:bg-rose-950 dark:text-rose-200">Map</span></Link>
          <nav aria-label="Account navigation" className="flex items-center gap-4 text-sm">
            <Link href="/" className="inline-flex items-center gap-1 underline-offset-4 hover:underline"><ArrowLeft size={16}/> Home</Link>
            <Link href={actor ? "/my-reports" : "/login"} className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white dark:bg-white dark:text-slate-900">{actor ? "My reports" : "Sign in"}</Link>
          </nav>
        </div>
      </header>
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-5 max-w-3xl">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Community safety map</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Explore corroborated area-level safety concerns. Select a point to report where you felt unsafe. Exact report locations and notes never appear on the public map.</p>
        </div>
        <SafetyMap tileKey={mapKey} canReport={Boolean(actor)} />
        <p className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <strong>Not an emergency service.</strong> Map risk scores reflect community reports, not verified crime predictions. A clear area is not necessarily safe. For emergencies in India call <a className="font-bold underline" href="tel:112">112</a>. Police dispatch and live SOS are not active in this phase.
        </p>
      </section>
    </main>
  );
}
