# SafeZone — Phase 2 (Vercel + Supabase + Upstash)

**Target:** https://safezone.sukhad.online • **Status:** Authentication milestone only. NOT a live emergency response system.

This is a **full project replacement** for the Phase 1 code tree. It *extends* the existing Supabase database; it does not reset tables, reports or migrations. Keep `.git`, `.env.local` and the existing Vercel project. Do not commit secrets.

## Implemented in Phase 2

- Better Auth (Next.js Route Handlers; email/password + username login), Argon2id hashing, Zod input schemas.
- Resend email verification and password-reset links; unverified passwords cannot log in, reset revokes existing sessions.
- Secure host-only session cookies on HTTPS, database-stored sessions (no cookie cache), revoke individual sessions and sign out all devices.
- Server-side user/police/admin authorization, role fields not accepted in public registration, disabled-account checks.
- Optional Google OAuth configuration (off by default).
- Admin-only police department creation and single-use officer invitations (email-verified recipient + expiring hashed token); re-login after provisioning.
- Upstash atomic Redis rate limits for Better Auth requests, fail closed if Redis unavailable.
- Incremental `drizzle/0001_auth.sql` migration; auth tables RLS accessible only through the server database role.
- Tests: Vitest, Playwright public auth pages, SQL smoke checks, existing phase 1 tests.

**Not implemented yet:** SOS/police dispatch, reports/map, police dashboard, TOTP/2FA (planned before police access is used operationally), privacy export/deletion, moderation. Admin police provisioner in Phase 2 is not the Phase 6 admin analytics panel.

## Directory layout (new and changed paths)

```text
safezone/
├── drizzle/0000_foundation.sql               # UNCHANGED live Phase 1 migration
├── drizzle/0001_auth.sql                     # NEW Phase 2 migration
├── drizzle/meta/_journal.json                # New migration registered
├── src/lib/db/schema.ts                      # Existing + Better Auth tables/invites
├── src/lib/env.ts                            # Environment Zod schemas
├── src/lib/auth.ts                           # Better Auth server setup
├── src/lib/auth-client.ts                    # Browser-facing Better Auth client
├── src/lib/auth/{authorization,email,password,rate-limit,validation}.ts
├── src/app/api/auth/[...all]/route.ts        # Auth HTTP endpoints
├── src/app/{signup,login,check-email,forgot-password,reset-password}/page.tsx
├── src/app/account/page.tsx
├── src/app/admin/police/{page,actions}.tsx/ts
├── src/app/join-police/{page,actions}.tsx/ts
├── src/components/auth/{auth-form,account-controls,police-admin-forms}.tsx
├── scripts/bootstrap-admin.ts                # One-time verified-user bootstrap
├── tests/unit/auth-*.test.ts
├── tests/sql/auth-smoke.sql
├── tests/e2e/auth-pages.spec.ts
├── .github/workflows/ci.yml
└── .env.example
```

## Step 1 — Copy into existing GitHub Desktop clone (Windows)

1. Make a backup of `C:\Users\Dell\Documents\GitHub\safezone` (do not upload it).
2. Extract Phase 2 ZIP to a temporary location.
3. **Copy its contents** into `C:\Users\Dell\Documents\GitHub\safezone`, replacing matching files. **Never delete `.git` or your `.env.local`.** Do not copy an extracted parent directory as a nested `safezone-phase2` folder.
4. Phase 1 `src/app/api/inngest/route.ts` and `src/lib/inngest/client.ts` were removed earlier; leave them absent. Inngest returns when Phase 4 starts.
5. Keep your existing `package-lock.json` until the next step; `npm install` will update it. The ZIP intentionally omits a lockfile because the package registry was inaccessible in the generation environment. You must commit the freshly resolved lockfile.
6. In VS Code open the GitHub `safezone` folder and in **CMD** run:

```cmd
cd %USERPROFILE%\Documents\GitHub\safezone
npm install
```

Do not push until installation, compilation, and tests have passed on your machine.

## Step 2 — Set up Resend email

1. Open https://resend.com/domains and add a sending domain such as `mail.sukhad.online`.
2. Add the **exact** SPF/DKIM/MX/TXT records requested by Resend to the DNS host that serves `sukhad.online`. Do **not** alter the existing `@`, `www`, or `safezone` CNAME/A records; your main portfolio and SafeZone website must remain online.
3. Wait for the domain to become **Verified** in Resend.
4. Create a restricted sending API key in https://resend.com/api-keys and choose a from-address under the verified domain, e.g. `SafeZone <no-reply@mail.sukhad.online>`.
5. Resend quota, transactional sending limits and account verification are provider-managed. If verification is pending, signup/verification emails will fail safely.

## Step 3 — Update `.env.local` (only on your computer)

Keep the original Phase 1 keys (`DATABASE_URL`, `DATABASE_MIGRATION_URL`, Upstash URL/token). Add:

```dotenv
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=YOUR_DIFFERENT_RANDOM_32_PLUS_BYTE_SECRET
RESEND_API_KEY=re_REAL_API_KEY
EMAIL_FROM=SafeZone <no-reply@mail.sukhad.online>
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED=false
```

Generate a high-entropy random secret, **do not use the placeholder**:

```cmd
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

For production Vercel use a **separate random secret**, and set `BETTER_AUTH_URL` + `NEXT_PUBLIC_APP_URL` to `https://safezone.sukhad.online`. A dedicated Supabase development database is recommended before real users are enrolled.

**Never** add `DATABASE_MIGRATION_URL` to Vercel. No Supabase service-role secret is needed. Only the server uses `DATABASE_URL`/Upstash credentials.

## Step 4 — Apply the new migration from your Windows laptop

```cmd
npm run db:migrate
npm run db:check
```

This runs only the unapplied `0001_auth.sql` migration, using the privileged `DATABASE_MIGRATION_URL` already on your laptop. Do **not** paste the migration manually into SQL Editor if you ran this command; do **not** edit `0000_foundation.sql` or reset the Supabase project.

Check the **public** schema in Supabase: new tables `session`, `account`, `verification`, `police_invites` should appear alongside the existing `users` and Phase 1 tables. Better Auth is *not* Supabase Auth; it uses the database through Drizzle. Supabase Data API remains disabled.

## Step 5 — Test the local app

```cmd
npm run lint
npm run typecheck
npm test
npm run build
npm run dev
```

Open http://localhost:3000/signup and create a **regular** account. Your verification email link will point to localhost when signup is performed locally. Check inbox/spam, verify, then log in at `/login`. Test username login, password reset at `/forgot-password`, `/account` and signing out. Test production separately after deployment.

For browser tests (requires local env and a running DB):

```cmd
npx playwright install chromium
npm run test:e2e
```

The app requires correctly configured Resend to send real emails. If it fails, confirm domain verification and `EMAIL_FROM`, not just the DNS used for the website.

## Step 6 — Add production variables in Vercel BEFORE pushing

Visit https://vercel.com/dashboard → SafeZone project → Settings → Environment Variables. **Keep the existing** `DATABASE_URL`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `LOG_LEVEL`. Set/add:

| Variable | Vercel production value |
| --- | --- |
| `BETTER_AUTH_URL` | `https://safezone.sukhad.online` |
| `BETTER_AUTH_SECRET` | NEW 48-byte random base64url secret |
| `RESEND_API_KEY` | Your Resend API key |
| `EMAIL_FROM` | `SafeZone <no-reply@mail.sukhad.online>` (verify first) |
| `NEXT_PUBLIC_APP_URL` | `https://safezone.sukhad.online` |
| `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED` | `false` until Google OAuth configured |

No `DATABASE_MIGRATION_URL` or admin database password in Vercel. Vercel should build using the normal `npm run build` (not migrations). Do not enable previews with live auth for untrusted contributors.

## Step 7 — Commit and push using GitHub Desktop

1. Check GitHub Desktop **Changes** contains source changes and updated `package-lock.json`, but **does not** contain `.env.local`, `.next`, `node_modules`, API tokens, or real database passwords in SQL templates.
2. Commit summary: `SafeZone Phase 2 - authentication and roles`.
3. **Push origin**. GitHub CI runs the quality and disposable PostGIS database jobs.
4. Vercel redeploys automatically. Confirm no build errors and visit:
   - https://safezone.sukhad.online
   - https://safezone.sukhad.online/signup
   - https://safezone.sukhad.online/login
   - https://safezone.sukhad.online/api/health

A successful health check only covers DB and Redis connectivity, **not** mail. Test an actual signup/verification email before marking Phase 2 complete.

## Step 8 — One-time first admin bootstrap (optional until police provisioning)

1. Register *your own* normal account at the production SafeZone domain, click the verification link, and ensure you can log in.
2. On your trusted Windows development machine, with `DATABASE_MIGRATION_URL` in **local `.env.local`**, run:

```cmd
npm run auth:bootstrap-admin -- your-verified-email@example.com
```

This command works **once**, only when no admin exists. It requires a **verified** standard user and records a bootstrap audit row. It never accepts a password from CLI or exposes an admin registration route. Never run this from Vercel.

3. Sign out and log in again. Visit `/admin/police`.
4. Create a department, refresh, and invite a verified officer's email. The invite lasts 48 hours, is stored hashed, and can be used once. After they verify their email and sign in, they can accept it at `/join-police?token=...`; their existing sessions are revoked and they log in again. **Verify their real police affiliation offline before inviting**. Public signup cannot choose the `police` or `admin` roles.

## Optional Google OAuth (off by default)

Use Google Cloud OAuth console to configure an OAuth web client. Add the authorized redirect URI `https://safezone.sukhad.online/api/auth/callback/google` and only after that add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` in local/Vercel server environments and set `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED=true`. Google provider email verification is enabled. Don't put the Google client secret in any `NEXT_PUBLIC_` variable.

## Security and rollout notes

- Public endpoints only reach the server, not Postgres. The `safezone_app` database credential is **server-only**. Better Auth's user/session/account tables use a server-trusted service policy because authentication needs cross-user lookups; **public direct SQL roles remain revoked**. Existing exact report and SOS location RLS remains unchanged. Server Actions recheck roles against the database on every call.
- CSRF checks are handled by Better Auth's origin/cookie protections and Next.js Server Actions' origin checks, and a strict CSP is provided by `proxy.ts`. Never proxy these endpoints from arbitrary third-party origins.
- Upstash Lua rate limiting runs atomically. Auth fails closed if Redis is down. Password reset revokes all sessions and database transactions protect its consistency.
- Police membership is provisioned via admin-issued, emailed, short-lived, one-use tokens. No shared police signup codes. This is a development verification flow; operational police access also needs 2FA, identity validation, and incident-handling authorization testing before release.
- **No real emergency calls, dispatch, location tracking, or alerts are functional** in this phase. In India call **112** for real emergencies.
- Database exports/deletions, retention enforcement and 2FA are outstanding security requirements in later phases. Do not enroll live at-risk users until those are implemented and independently reviewed.

## Validation status of this archive

Generated files, JSON and SQL structure, YAML syntax, and TypeScript syntax have been statically checked. **A clean `npm install`, full Next.js build, or live database migration could not be run in the generation environment due to blocked npm network access**. Run Step 5 on Windows, and resolve any dependency/API mismatch before pushing. The source ZIP excludes `package-lock.json` intentionally; your Windows `npm install` will refresh it. Nothing has been deployed or migrated on your behalf.

**Next after Phase 2:** Phase 3 — incident reporting, MapLibre zone map, geohash scoring, filtered heatmap, and safe public aggregation.
