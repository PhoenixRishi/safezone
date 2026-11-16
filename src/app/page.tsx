import Link from "next/link";
import { ArrowUpRight, Database, HeartHandshake, Layers3, LockKeyhole, ShieldAlert } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

const modules = [
  { icon: Database, title: "Geospatial foundation", body: "PostGIS computes risk from published reports, without revealing exact locations." },
  { icon: LockKeyhole, title: "Security by design", body: "Restricted database role, row-level security, secure headers and Zod validation." },
  { icon: Layers3, title: "Reliable infrastructure", body: "Vercel-ready Supabase PostGIS, Upstash Redis and versioned migrations; no Docker required." },
];

export default function Home() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white/85 dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <div className="flex items-center gap-2 text-lg font-bold tracking-tight"><ShieldAlert className="text-rose-700 dark:text-rose-400" aria-hidden="true"/> SafeZone</div>
          <div className="flex items-center gap-4"><Link className="text-sm font-semibold text-rose-700 underline dark:text-rose-300" href="/map">Safety map</Link><Link className="text-sm font-semibold text-rose-700 underline dark:text-rose-300" href="/login">Sign in</Link><Link className="text-sm font-semibold text-rose-700 underline dark:text-rose-300" href="/signup">Register</Link><ThemeToggle /></div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="max-w-3xl">
          <div className="inline-flex items-center rounded-full border border-amber-400 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">PHASE 3 · COMMUNITY RISK MAP</div>
          <h1 className="mt-7 text-4xl font-extrabold tracking-tight sm:text-6xl">Safer communities start with <span className="text-rose-700 dark:text-rose-400">shared awareness.</span></h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-slate-300">Verified community members can now privately report unsafe places and explore corroborated risk zones. Emergency coordination remains unavailable.</p>
        </div>
        <section className="mt-12 grid gap-4 md:grid-cols-3" aria-label="SafeZone foundation">
          {modules.map(({ icon: Icon, title, body }) => (
            <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <Icon className="mb-4 text-rose-700 dark:text-rose-400" size={26} aria-hidden="true" />
              <h2 className="font-bold">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{body}</p>
            </article>
          ))}
        </section>
        <section className="mt-10 rounded-2xl border border-rose-200 bg-rose-50 p-6 dark:border-rose-950 dark:bg-rose-950/40" aria-labelledby="emergency-title">
          <div className="flex items-start gap-3"><HeartHandshake className="mt-1 shrink-0 text-rose-700 dark:text-rose-300" aria-hidden="true"/><div>
            <h2 id="emergency-title" className="font-bold">Emergency alerts are not active yet.</h2>
            <p className="mt-1 text-sm leading-relaxed">Do not rely on this preview for emergency help. If you are in immediate danger in India, call <a className="font-bold underline underline-offset-4" href="tel:112">112</a> or your local emergency service.</p>
          </div></div>
        </section>
        <div className="mt-8"><a href="/api/health" className="inline-flex items-center gap-1 text-sm font-semibold text-rose-700 underline underline-offset-4 hover:text-rose-900 dark:text-rose-300" rel="nofollow">Infrastructure health endpoint <ArrowUpRight size={16} aria-hidden="true"/></a></div>
      </main>
      <footer className="mx-auto max-w-6xl px-5 pb-8 text-xs text-slate-500 dark:text-slate-400">SafeZone · Community risk map preview · No dispatch or official police monitoring is operational</footer>
    </div>
  );
}
