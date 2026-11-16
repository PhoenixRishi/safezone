# SafeZone — Final implementation and platform work plan

**End state:** Vercel + Supabase PostGIS + Upstash Redis + Inngest, with GitHub CI and managed third-party notifications. The existing Phase 1 is a foundation, not the completed platform.

## Which platforms do I actually work on?

1. **Windows + VS Code + Git**: edit, test and commit source code. Docker not required.
2. **GitHub**: private repository, issues, pull requests and CI. Commit the lockfile; never credentials.
3. **Supabase**: Mumbai PostgreSQL and PostGIS; configure restricted role, run migrations with a trusted admin connection, monitor backups and RLS.
4. **Upstash**: REST Redis for throttling/rate limits and short-lived counters.
5. **Vercel**: Next.js application hosting, environment variables, domains and preview deployments in Mumbai.
6. **Inngest**: durable queued functions, retries, scheduling and delivery observability (starts Phase 4).
7. **Resend**: email verification/password reset (Phase 2).
8. **MapTiler / Protomaps**: map tile provider and key/domain policy (Phase 3).
9. **Twilio + approved police endpoints**: contact messaging and official integrations, not an automatic police connection (Phase 4–5).
10. **Sentry**: monitoring, sanitized errors and alerting (Phase 8).

The AWS 1GB VPS isn't necessary; retain it as an optional separate sandbox or health-check host. It should **not** be the sole server handling real emergency events.

## Phase-by-phase release gates

| Phase | Code deliverables | External setup | Completion gate |
|---|---|---|---|
| **1. Foundation** | Next 16, Tailwind, accessible theme, Drizzle/PostGIS 16-table schema, RLS, Upstash REST, Inngest placeholder, secure headers, CI, tests | Supabase, Upstash, GitHub, Vercel | Preview builds; /api/health and db:check pass; no live alert claims |
| **2. Auth** | Better Auth, Argon2, email/password/username, verification/reset, Google option, secure cookie, RBAC, admin police invitation, revoke all sessions | Resend, OAuth credentials optional | Guest can't see protected data; police role unforgeable; auth test suites |
| **3. Map & Reports** | MapLibre + hosted vector tiles, privacy-filtered geohash polygons, reports APIs with Zod, day/night filters, time-decay scores, spatial queries | MapTiler/Protomaps | Only coarse zones appear publicly; low-count suppression tests |
| **4. SOS & Contacts** | Safe 5-second cancel, trusted contacts, update stream, push and SMS/WhatsApp, idempotent Inngest delivery, fail-state UX | Inngest, Twilio, VAPID, contact consent | Every failure is visible; no unverified police-delivery message; emergency fallback always shown |
| **5. Police** | Authorized private dashboard, department-scoped queues, patrols, hashed API keys, signed webhooks, audited acknowledgments | Verified police departments and documented onboarding | No public signup or cross-department access; end-to-end acknowledgment drills |
| **6. Abuse & Admin** | Device/IP/user limits via Upstash, reputation/moderation, anomaly detection, admin analytics/CSV | Moderation policy | Rate-limit/permission bypass negative tests and appeals workflow |
| **7. Extra Safety / PWA** | Safe-route ranking, walk-with-me timers, i18n EN/HI/KN, offline-safe PWA, optional fake-call and shake detection | Map routing provider as needed | Timer alerts tested under browser close/network loss; accessibility on mobile |
| **8. Harden & Launch** | Audit, threat modeling, pen test, OWASP, privacy export/deletion, redaction, retention, security headers, Sentry, backups, runbooks | Domain, legal review, provider billing + support, operational ownership | WCAG AA, incident response drills, load tests, privacy/legal sign-off; no public SOS launch before verification |

## Security and availability rules

- Never use Supabase admin DB credentials or service role in browser or Vercel runtime.
- Enforce permissions at endpoint and SQL levels; app role is not RLS-bypassing.
- Treat mobile GPS as sensitive; use short retention and account deletion/export workflows.
- Use a provider-supported live channel with private auth for police; do not run your own WebSocket server inside Vercel Functions.
- Keep phone details encrypted with key rotation and limit link validity; avoid storing raw tracking location in Inngest event payloads or notification logs.
- Ensure outgoing police webhooks are HMAC-signed, retryable and observable; delivery != acknowledgment.
- Provider availability/free tiers are not a substitute for emergency-grade reliability, agreed police procedures or consent.

## When to move between phases

Implement and verify **one phase at a time**. The user says **next** to start Phase 2; don't conflate a working Phase 1 deployment with functional SOS or police services.


## Phase 3 implementation (2026-11)

See `PHASE3_CHANGES.md` and `README.md`: MapLibre client, MapTiler vector tiles, PostGIS geohash-6, private incident reports, 14-day decay, category and day/night filtering, corroborated public zones, 90-day cron retention, and tests. Phases 4–8 remain pending.
