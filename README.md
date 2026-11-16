# SafeZone Phase 3 — Community risk map, private incident reports

**Existing project:** `https://safezone.sukhad.online` (Next.js 16, Better Auth, Supabase PostGIS, Upstash Redis, GitHub Desktop, Vercel). This archive **extends** Phase 2, it is not a new Supabase/Vercel project.

> **NOT AN EMERGENCY SERVICE.** Reports/risk estimates are unverified community signals. There is no real-time police dispatch or SOS in this phase. For emergencies in India dial **112**.

## Architecture

```text
Browser /map (MapLibre + MapTiler vector tiles)
     |                  | report POST (same-origin, verified session)
     | public GET       +--> Next.js Route Handler --> Redis rate limits
     v                                           |        |
  /api/v1/zones     DB security-definer         |    PostgreSQL RLS
     |              coarse aggregate            v
     +--> Supabase PostGIS <-- 6-char geohash zone and PRIVATE coordinate/report
                 ^
                 | daily Vercel Cron with secret -> delete reports older than 90 days
```

**Trade-offs:** Geohash-6 is more portable on Supabase than an H3 extension; score and risk band are calculated at query time instead of a permanently stale cache. To protect anonymity, the public map requires three distinct verified users in the same zone *after filters*. This is stricter than simply publishing each report and may yield an empty map while adoption grows. You must not claim a blank map is safe.

## 1. Update the existing Windows clone

1. Stop the local Next.js server.
2. Back up `C:\Users\Dell\Documents\GitHub\safezone`.
3. **Recommended:** download `safezone-phase3-upgrade.zip` alongside this full archive. Extract its contents over the **existing** cloned repository folder. It includes only changed/added files and will not touch your existing `.git`, `.env.local`, or local `package-lock.json`.
4. If using the **full** project zip instead, copy **the contents** over the same repository, NOT a nested directory. Do not overwrite `.git`, `.env.local`, or your local `package-lock.json`.
5. Open the existing `safezone` folder in VS Code/Windows CMD.

```cmd
npm install
npm run lint
npm run typecheck
npm test
npm run build
```

`npm install` updates `package-lock.json` with MapLibre and the previously working dependency override. Commit that lockfile to GitHub. If `npm run typecheck` complains about a removed/generated route, stop dev and run `rmdir /s /q .next` and retry.

## 2. MapTiler tiles

- Create a MapTiler account at <https://cloud.maptiler.com/>.
- Copy a browser/public map key from Keys. Use the starter/free tier if eligible; check terms/usage limits.
- Restrict the browser key to `https://safezone.sukhad.online` and to your permitted localhost origin when developing. MapTiler keys are public by design, but domain restriction reduces abuse.
- Add `NEXT_PUBLIC_MAPTILER_KEY=YOUR_MAP_KEY` to **`.env.local`** on Windows and to **Vercel → SafeZone → Settings → Environment Variables** for Production.
- Keep existing Better Auth, Supabase, Upstash, Resend variables untouched. For production `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` must be `https://safezone.sukhad.online`.

## 3. Database migration — run ONCE with your existing Supabase database

From the existing clone with its **privileged, LOCAL ONLY** `DATABASE_MIGRATION_URL` in `.env.local`:

```cmd
npm run db:migrate
npm run db:check
```

The incremental `0002_reporting.sql` adds a safezone_app zone-insert policy and two limited privilege SQL functions. Drizzle applies only migrations not already in its journal. **Do not edit or rerun `0000_foundation.sql` or `0001_auth.sql` directly.** Don't run test SQL files against your real Supabase project. Do not run `DROP EXTENSION postgis` against Supabase.

Your current user, admin and police invitation records remain intact.

## 4. Retention (mandatory)

Generate a random secret on Windows:

```cmd
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Add `CRON_SECRET=<generated>` to **Vercel Production** environment variables. Optionally add to `.env.local` for testing. Never commit it. Vercel automatically sends the `Authorization: Bearer <CRON_SECRET>` header to the cron path in `vercel.json` at `03:00 UTC` each day. This job physically deletes expired incident report rows; report confirmations cascade. Ensure your Vercel plan supports the specified daily cron job, and monitor failures via Vercel logs. Disable public reporting if you cannot operate the retention process.

**Never put `DATABASE_MIGRATION_URL` in Vercel.** It remains local-only.

## 5. Local test

```cmd
npm run dev
```

Open <http://localhost:3000/map>. Ensure local `BETTER_AUTH_URL=http://localhost:3000`. Sign in with your verified account. Select a location by tapping the map, GPS, or manual coordinates, choose category/severity/day-night, and submit. Open <http://localhost:3000/my-reports> to confirm it is stored. The public map won't show a zone until at least **3 distinct users** report the same geohash-6 area (and match the current filters). Use a **dedicated non-production test database** if testing with multiple dummy accounts and synthetic incident locations; don't seed invented incidents into the live platform.

Optional API check (bounds around Bengaluru):

```text
http://localhost:3000/api/v1/zones?west=77.4&south=12.8&east=77.8&north=13.2&category=all&period=all
```

Expected object: `{"zones":[],"privacy":"..."}` initially. When populated it returns only `{zone_id,polygon,longitude,latitude,level}`, never report/user identifiers, text, or exact coordinates.

## 6. Push and production deploy

1. Confirm `npm run check`, `npm run db:check`, and `npm audit --omit=dev` are clean (review any warnings; do not use `npm audit fix --force`).
2. Verify `.env.local`, `node_modules`, `.next`, SQL passwords and other credentials are NOT staged in GitHub Desktop.
3. Set Vercel `NEXT_PUBLIC_MAPTILER_KEY`, `CRON_SECRET`; retain current database/Redis/auth/Resend environment values. Changing env requires a new production deployment.
4. In **GitHub Desktop**, Commit to main (`SafeZone Phase 3: private reporting and public risk zones`), then **Push origin**.
5. Wait for **both** GitHub Actions jobs (quality and database) and the Vercel deployment to pass.
6. Open <https://safezone.sukhad.online/map> and check filters, accessible manual coordinates, a verified test account's report, and <https://safezone.sukhad.online/api/health>.
7. Monitor Vercel function logs and Cron history. If deployment fails, revert the code deployment; do not blindly roll back a migration containing existing data.

## Tests

- Vitest: geohash encoding, deterministic 14-day decay and bands, minimum three unique reporters, strict request/bbox validation, existing Phase 2 auth tests.
- GitHub Actions database job: isolated PostGIS container initializes `extensions` schema (CI **only**), runs all 3 migrations, verifies RLS and checks public aggregation with 1 vs 3 distinct reports, category/day filter, and absence of sensitive fields.
- Playwright: existing auth navigation plus map page smoke test.

## Where each file lives

See `PHASE3_CHANGES.md` for the full file-level change list.

## Scope of future phases

Phase 4 adds trusted contacts, live SOS alerts and notifications; Phase 5 verified police dashboard, API keys, signed webhooks, audit; Phase 6 moderation and anti-abuse; Phase 7 safe routes, check-ins, PWA, i18n; Phase 8 extensive security, incident response, load testing and deployment hardening. Do not present Phase 3's reports or map as verified criminal data or a guaranteed safe routing solution.
