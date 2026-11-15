# Phase 2 change log and verification gate

- Incremental migration: `drizzle/0001_auth.sql`; previous `0000_foundation.sql` is preserved byte-for-byte.
- Better Auth with Drizzle via restricted app role; Argon2id; username, email verification, reset, Google optional.
- Atomic Redis auth rate limits; email provider Resend.
- Server-side role authorization; one-time bootstrap; hashed admin police invitation token and acceptance.
- Sessions in database, no stale cookie session cache; password reset revokes sessions.
- Tests: registration validation, password hashing, browser auth forms, SQL RLS migration checks.
- CI updated to provide fake build-only auth variables and use ephemeral PostGIS in `extensions` schema.

## Release checklist

- [ ] `npm install` updates `package-lock.json` and it is committed.
- [ ] `.env.local` not committed. Auth secret generated separately for production.
- [ ] Resend DNS verified, send test email successful.
- [ ] `npm run db:migrate` applies only 0001, existing reports preserved.
- [ ] `npm run db:check` succeeds.
- [ ] `npm run check` (lint, typecheck, unit, build) succeeds locally.
- [ ] Browser e2e checks pass in configured dev environment.
- [ ] Vercel production auth/env variables set before push.
- [ ] GitHub Actions quality/database jobs both green after push.
- [ ] Signup, email verification, login, username login, reset, device logout tested.
- [ ] No public role escalation. Admin invite only after offline verification of police affiliation.
- [ ] Emergency/SOS features remain explicitly disabled.
