# Phase 3 upgrade: what changed

This project is an **incremental continuation** of the live Phase 2 installation at `safezone.sukhad.online`. Do not reset Supabase, recreate the admin, replace the database role, or rerun old migrations by hand.

## Source files added

- `drizzle/0002_reporting.sql`: safe zone insert RLS policy, restricted security-definer aggregation, private 90-day purge.
- `src/lib/safety/geohash.ts`: geohash-6 encoding and bounds.
- `src/lib/safety/risk.ts`: severity weights, 14-day decay, thresholds and privacy minimum.
- `src/lib/safety/validation.ts`: strict Zod input/bbox/category validation.
- `src/lib/safety/limits.ts`: Redis-backed, hashed user/IP throttles.
- `src/lib/safety/queries.ts`: restricted public aggregate fetch (no locations/users/notes).
- `src/lib/safety/reporting.ts`: transactional RLS report insertion and own-report retrieval.
- `src/app/api/v1/reports/route.ts`: authenticated JSON POST, same-origin protection, size limit, rate limit, 6-hour deduplication.
- `src/app/api/v1/reports/me/route.ts`: user's private report list.
- `src/app/api/v1/zones/route.ts`: publicly accessible read-only zone risk API, bbox bound and coarse levels.
- `src/app/api/internal/retention/route.ts`: `CRON_SECRET`-protected daily deletion of expired reports.
- `src/app/map/page.tsx`, `src/components/map/safety-map.tsx`: MapLibre map, heatmap, zone polygons and report form.
- `src/app/my-reports/page.tsx`: current user's report history (no exact coordinates or notes).
- Unit tests and a disposable PostGIS integration test `tests/sql/reporting-smoke.sql`.

## Files changed

- `package.json` adds `maplibre-gl` and GeoJSON typing; retains the existing `@esbuild-kit/core-utils` override and TypeScript 6 compatibility. Run `npm install` and commit the resulting **package-lock.json**.
- `src/app/globals.css` imports MapLibre's stylesheet.
- `src/lib/security/csp.ts` explicitly allows MapTiler fetches and blob map workers while keeping script nonces.
- `src/app/page.tsx`, `src/app/account/page.tsx` link to the new map/report pages.
- `drizzle/meta/_journal.json` registers migration `0002_reporting` (do not edit old entries).
- `vercel.json` schedules the daily UTC 03:00 retention job.
- `.env.example` documents MapTiler and Vercel cron settings.
- `.github/workflows/ci.yml` exercises the new migration on isolated temporary PostGIS and updates quality build settings.

## Risk scores

Published reports younger than 90 days are used. An uneasy report weighs 1, threatened weighs 3, and dangerous weighs 6. Each report weight is multiplied by `0.5^(days/14)`. In public responses the exact score is intentionally **not returned**. Public risk bands: low under 4, medium 4 to under 9, high 9 to under 18, critical 18 or greater.

A filtered zone is returned only when **at least 3 independent user IDs** have published reports satisfying the requested category and day/night filter. No exact points, freeform notes, user IDs, report IDs, exact event times, or numeric risk scores are returned.

There is **no automatic map visibility from one report**. This is deliberate to reduce reverse identification. Zero visible zones does not mean the area is safe.

## Limitations not yet solved

- Phase 6 adds suspicious-report moderation, richer reputation and stronger identity-abuse resistance. Three accounts controlled by one person can still generate false areas.
- Phase 8 adds full security review, deletion/export UX, audit trails for processing, and operational verification of scheduled deletion.
- Phase 4 and 5 implement SOS and verified police integrations. **There is no emergency dispatch in Phase 3.**
- MapTiler receives map tile requests, including approximate viewport and IP address. The user's *precise GPS* is not transmitted to SafeZone until explicit report submission.
- Categories and day/night periods are self-reported. Map risk is an informational community signal, not a prediction or a crime dataset.
- Hotspots outside visible bounds are not queried; >250 polygons may be truncated until the user zooms in.
- Retention requires `CRON_SECRET` set on Vercel and the Vercel Cron schedule to run successfully; monitor it.
