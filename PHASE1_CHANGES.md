\# SafeZone — Phase 1, Vercel-first edition



\*\*Status: foundation/demo only, NOT an operational emergency-response service.\*\* Registration, reporting, police dispatch, and SOS do not work in Phase 1. In India, call \*\*112\*\* for an emergency. Never claim police have received an alert without independently verified integration and acknowledgment.



This is the \*\*revised Phase 1\*\* of the 8-phase SafeZone project, not a completed 8-phase product. No Docker, local PostgreSQL, or Redis server is needed to develop it. Use a fresh Supabase database (do not reuse a database where the earlier Docker migration was already applied).



\## Production-target architecture



```

Mobile/browser / installable PWA (future)

&#x20;   |

&#x20;   v

Vercel Mumbai (bom1) — Next.js 16 App Router, TypeScript, shadcn-style UI, Tailwind 4

&#x20;   |                                   |

&#x20;   |                                   +--> Upstash Redis REST (rate limiting/cache)

&#x20;   |

&#x20;   +--> Supabase PostgreSQL + PostGIS (Mumbai/ap-south-1)

&#x20;   |      ├── restricted safezone\_app login through transaction pooler (6543)

&#x20;   |      ├── migration-only postgres owner through direct/session (5432)

&#x20;   |      ├── PostGIS in extensions schema

&#x20;   |      └── RLS + revoked public Data API grants on SafeZone tables

&#x20;   |

&#x20;   +--> Inngest event handler (no jobs until Phase 4)

&#x20;          └── future retryable SMS/email/webhook notifications



Future real-time: Supabase Realtime with tightly authorized private subscriptions,

plus polling/Push fallback; DO NOT run a WebSocket server in Vercel Functions.

```



\### Why not BullMQ or Docker on Vercel?



BullMQ requires an always-running consumer. Vercel's request-driven Functions are not suitable for a permanent worker. Inngest provides durable event orchestration and retries while calling Vercel Route Handlers on demand. Upstash provides Redis over HTTPS for caching and rate limiting — Redis is not installed on the Vercel server. Vercel Daemons (beta) can host workers, but that adds operational complexity and isn't required for the recommended architecture.



\### Required websites and accounts



| Platform | Purpose | Action |

|---|---|---|

| https://github.com | Code repository, pull requests, CI | Create a \*\*private\*\* `safezone` repository initially |

| https://supabase.com/dashboard | PostgreSQL + PostGIS | Create a \*\*new\*\* project in \*\*South Asia (Mumbai), ap-south-1\*\* |

| https://console.upstash.com | Redis over HTTPS | Create a Redis DB near Mumbai (closest available region) |

| https://vercel.com | Host the Next.js application | Import the GitHub repository; choose \*\*Mumbai `bom1`\*\* function region |

| https://www.inngest.com | Background workflows | Connect to Vercel; configure Phase 4 notification jobs later |

| https://resend.com | Verification/reset email | Phase 2 |

| https://www.twilio.com | SMS/WhatsApp (subject to registration, location and approval) | Phase 4 |

| https://www.maptiler.com or https://protomaps.com | MapLibre vector tile hosting | Phase 3; check licensing/keys |

| https://sentry.io | Error monitoring | Phase 8 |



\*\*Operational caution:\*\* Real police integration requires coordination and explicit authorization with actual police departments. Neither this code nor a provider account automatically sends an alert to police. Create an escalation/fallback plan before public launch. The system requires availability monitoring, anti-abuse, consent, location minimization, security review, delivery receipts, and end-to-end drills.



\## Windows PowerShell setup (NO Docker)



\### 1. Install prerequisites



\- Node.js 22+, Git, VS Code (or any editor). Node 22 is the CI runtime.

\- Optional `npm install -g vercel` for CLI deployments. Connecting GitHub through the Vercel dashboard is sufficient.



Unzip and open this directory in a PowerShell terminal:



```powershell

npm install

Copy-Item .env.example .env.local

```



Do NOT commit `.env.local` or share screenshots exposing the DB password or Redis token.



\### 2. Create the Supabase database



1\. Supabase -> \*\*New project\*\*, choose `ap-south-1` (Mumbai). Store the generated admin password securely.

2\. Database -> \*\*Extensions\*\* -> enable `postgis`, \*\*in schema `extensions`\*\* (the Phase 1 migration also attempts to create the extension, if not already enabled). Do not install PostGIS in `public`.

3\. Settings -> \*\*API\*\* -> disable Supabase Data API / PostgREST if you are using \*\*only Drizzle\*\* (recommended). Never expose DB passwords or a `service\_role` key to the browser.

4\. Supabase SQL Editor -> open `supabase/00-create-app-role.sql`. Replace its placeholder with a \*\*new random password, minimum 32 chars\*\*, then execute. Save that password in your password manager. The template intentionally fails if left unchanged.

5\. Supabase Dashboard -> \*\*Connect\*\* -> copy the \*\*transaction pooler\*\* connection string (`6543`). Replace `postgres.PROJECT\_REF` with `safezone\_app.PROJECT\_REF`, replacing password with the new app-role password. Paste it into `DATABASE\_URL` in `.env.local`. Custom roles on Supabase pooler require the `.PROJECT\_REF` username suffix.

6\. In the Connect dialog, copy the \*\*direct\*\* database connection string (best when IPv6 is available) or \*\*session pooler\*\* (`5432`, IPv4 compatible). Keep its `postgres` admin username. Paste into `DATABASE\_MIGRATION\_URL` in `.env.local`. \*\*NEVER configure this privileged URL in Vercel.\*\*

7\. Use TLS certificate verification (`?sslmode=verify-full`) and URL-encode special characters in passwords. If TLS fails, correct your connection/certificate configuration; never disable certificate validation just to make it connect.



The SQL migration revokes `anon`/`authenticated` privileges for \*\*SafeZone's tables only\*\*, enables RLS and grants access to `safezone\_app`. No broad grants are made across an existing Supabase project's unrelated tables, but use a dedicated project anyway.



> \*\*Important:\*\* If any command runs into `permission denied for schema extensions`, ensure PostGIS was enabled in Supabase's \*\*Extensions\*\* panel and use the `postgres` owner migration URL. Managed-provider privileges vary by project.



\### 3. Create Upstash Redis



1\. Upstash -> Create Database -> choose Redis and the region nearest the app and Supabase database.

2\. Copy \*\*REST URL\*\* and \*\*REST Token\*\*, not the TCP Redis URL.

3\. Enter `UPSTASH\_REDIS\_REST\_URL` and `UPSTASH\_REDIS\_REST\_TOKEN` in `.env.local`.

4\. Never place these values under `NEXT\_PUBLIC\_`.



\### 4. Run migration from Windows (one-time per schema revision)



```powershell

npm run db:migrate

npm run db:check

```



`db:check` verifies that the runtime URL connects as `safezone\_app`, PostGIS exists, and unauthenticated application connections cannot read private reports. If it fails, fix permissions/URLs before proceeding. The DB migration uses Drizzle's journal; do not manually execute `0000\_foundation.sql` if you intend to use `npm run db:migrate`.



The SQL integration smoke test in GitHub CI also checks row-level policies with an isolated database. For later schema changes, use `npm run db:new` and author versioned SQL; never use `drizzle-kit push` directly on production.



\### 5. Start the application



```powershell

npm run dev

```



\- App: http://localhost:3000

\- Health: http://localhost:3000/api/health



Example healthy response \*\*only after your real services are connected\*\*:



```json

{"status":"ok","checks":{"database":"up","redis":"up"}}

```



`503` with `"degraded"` means a dependency is unreachable; credentials are not returned. The Inngest endpoint `/api/inngest` is a placeholder with \*\*no registered notification/SOS jobs\*\*.



\### 6. Test code locally



```powershell

npm run lint

npm run typecheck

npm test

npx playwright install chromium

npm run test:e2e

npm run build

```



GitHub Actions repeats lint, typecheck, unit tests, build, PostGIS migration and SQL smoke test using its \*\*own temporary PostGIS service\*\*. Docker is used by the \*\*GitHub CI runner\*\*, not by your Windows machine or Vercel.



\### 7. Push code to GitHub



```powershell

git init

git add .

git commit -m "SafeZone phase 1 Vercel-first foundation"

git branch -M main

git remote add origin https://github.com/YOUR\_USERNAME/safezone.git

git push -u origin main

```



Create the repository first on GitHub, and replace `YOUR\_USERNAME`. Commit the generated \*\*package-lock.json\*\* from `npm install`, so GitHub Actions can use `npm ci`.



\### 8. Deploy on Vercel



1\. Vercel -> Add New Project -> import the GitHub repo -> Framework: \*\*Next.js\*\* -> Root: `/`.

2\. This project includes `vercel.json` with `bom1` function region. If your Supabase project is \*\*not\*\* in Mumbai, change the region to one close to that project.

3\. Under Vercel Project -> \*\*Settings -> Environment Variables\*\* add these \*\*runtime\*\* variables for the appropriate environment:

&#x20;  - `DATABASE\_URL`: app-role \*\*transaction pooler\*\* URI (never admin connection)

&#x20;  - `UPSTASH\_REDIS\_REST\_URL`: your HTTPS Upstash REST URL

&#x20;  - `UPSTASH\_REDIS\_REST\_TOKEN`: your Upstash REST token

&#x20;  - `NEXT\_PUBLIC\_APP\_URL`: the HTTPS origin of the deployed app (later used by auth)

&#x20;  - `LOG\_LEVEL`: `info` (optional)

4\. \*\*DO NOT\*\* add `DATABASE\_MIGRATION\_URL`, `SUPABASE\_SERVICE\_ROLE\_KEY`, or credentials to source files.

5\. Build command: `npm run build` (default); do \*\*NOT\*\* run DB migrations in Vercel builds. Do migrations from a trusted terminal or CI gated migration job \*\*before\*\* deploying code that depends on them.

6\. Deploy, then visit `https://YOUR\_PROJECT.vercel.app/api/health`. The Phase 1 landing page should show an explicit "not a live emergency service" warning.

7\. For future Inngest jobs, connect Inngest to the project and configure signing/event keys in Vercel; the Phase 1 handler intentionally registers no jobs.

8\. Configure the final custom domain in \*\*Vercel -> Project -> Settings -> Domains\*\* when ready. Update `NEXT\_PUBLIC\_APP\_URL` and auth trusted origins in Phase 2.



\### Folder structure



```

safezone/

&#x20; .github/workflows/ci.yml       # GitHub Actions, PostGIS integration test

&#x20; drizzle/0000\_foundation.sql    # 16-table migration, RLS, geospatial indexes

&#x20; drizzle/meta/\_journal.json

&#x20; supabase/00-create-app-role.sql # one-time safezone\_app role template

&#x20; scripts/check-database.ts      # live app-role security connection check

&#x20; src/app/                      # Next.js App Router UI

&#x20; src/app/api/health/route.ts    # DB + Upstash dependency health

&#x20; src/app/api/inngest/route.ts   # dormant Inngest HTTP endpoint

&#x20; src/lib/db/                   # Drizzle schema/connection/migrator

&#x20; src/lib/upstash.ts            # REST-based Redis client

&#x20; src/lib/inngest/client.ts     # Inngest client (no workflows yet)

&#x20; src/lib/env.ts                # Zod validation for runtime env

&#x20; src/lib/security/csp.ts      # CSP builder used by proxy.ts

&#x20; tests/unit/                  # Vitest

&#x20; tests/e2e/                   # Playwright

&#x20; tests/sql/smoke.sql          # Database integration smoke test

&#x20; .env.example                 # example config

&#x20; vercel.json                  # Vercel function region

&#x20; README.md                    # this setup guide

&#x20; WORKPLAN.md                  # all eight project phases

```



\### Known limits and precautions



\- The restricted role's initial RLS policies \*\*default deny\*\* private data. Phase 2 must add safe authentication data access and session-scoped authorization, and cannot rely on a user-supplied PostgreSQL setting as its only authentication check.

\- No bulk customer data or exact emergency coordinates may be sent to logs, external error trackers, or the public map.

\- Geohash6 is a zone identifier, not a guaranteed privacy safeguard. Public maps must suppress/aggregate sparse zones before launch.

\- Emergency queues require transactional persistence, idempotency keys, receipts/acknowledgments, retries, timeouts, on-call alerts and safe fallback; scheduled jobs and webhooks do not constitute verified police dispatch.

\- Vercel does not host a WebSocket server in ordinary Functions; Phase 4/5 will use an external authorized realtime provider rather than exposing exact SOS locations via public broadcasts.

\- Supabase database backups, environment separation, geographic data residency, provider limits, DPA/DPDP compliance and notification registrations must be reviewed before real-user launch.

