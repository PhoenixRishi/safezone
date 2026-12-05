<div align="center">

# SafeZone

### Community-powered safety reporting, risk awareness, and consent-based SOS sharing

**Next.js · TypeScript · Supabase PostGIS · MapLibre · Better Auth · Upstash · Vercel**

[Live application](https://safezone.sukhad.online) · [Safety map](https://safezone.sukhad.online/map) · [Source code](https://github.com/officialsukhad/safezone)

![Project version](https://img.shields.io/badge/version-0.4.0-2563eb)
![Project status](https://img.shields.io/badge/status-active%20development-f59e0b)
![Next.js](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6)

</div>

> [!IMPORTANT]
> **SafeZone is a development-stage safety platform, not an emergency-response service.** Its SOS feature can record an alert and, when explicitly configured, send updates to consenting trusted contacts. **It does not notify or dispatch police.** Browser-based location updates are not guaranteed to continue after a device sleeps or a browser tab closes. In an emergency in India, call **112** or your local emergency number.

## About SafeZone

SafeZone is a privacy-aware community safety platform designed to help people identify potentially unsafe areas, report incidents, and share temporary SOS information with trusted contacts. It combines crowdsourced reports with geographic risk aggregation, while protecting individual reports and exact locations from public disclosure.

The application is being developed in incremental phases. **Phases 1–3 have been deployed; Phase 4 code passes local checks and its core interface has been tested, but external notification integrations and the Phase 4 production rollout are pending.** The separate offline presentation prototype is not this production application.

## Features

| Area | Capabilities | Status |
| --- | --- | --- |
| Foundation | Next.js App Router, Supabase PostgreSQL + PostGIS, Drizzle migrations, Upstash Redis, GitHub Actions, Vercel | Deployed |
| Accounts | Email/password signup, email verification, password reset, session management, admin and police-role onboarding | Deployed |
| Community reporting | Report unsafe places by category, severity, and day/night context; view your private report history | Deployed |
| Safety map | MapLibre map with MapTiler tiles, GPS/manual location selection, category/time filters, aggregated risk zones | Deployed |
| Public-zone privacy | Public geographic risk appears only after reports from **at least 3 distinct verified users** in the same zone | Deployed |
| SOS | Five-second cancel countdown, authenticated alert creation, status updates, stop-sharing/mark-safe flow | Locally tested |
| Trusted contacts | Add/remove up to 5 contacts, encrypted contact details, expiring invitation links, consent and phone-verification flow | Implemented; external verification pending |
| Live location | Temporary access links for consenting contacts, owner-controlled termination, limited location retention | Implemented; end-to-end testing pending |
| External notifications | Signed QStash jobs, Twilio SMS / optional approved WhatsApp, optional browser Web Push | Implemented as opt-in integrations; **disabled by default** |
| Police dispatch | Verified departmental delivery, acknowledgment and operational workflows | **Not implemented** (Phase 5) |

### Risk-map privacy

A submitted report is **not immediately painted onto the public map**. SafeZone aggregates reports into geohash-based areas and requires at least three **different verified reporters** to corroborate the same zone before displaying its public risk layer. Individual report coordinates, private notes, and private SOS records are not exposed by the public zone API.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16 App Router, React 19, TypeScript, Tailwind CSS, accessible UI components |
| Authentication | Better Auth, Argon2id password hashing, email verification and recovery through Resend |
| Database | PostgreSQL, PostGIS, Drizzle ORM, schema migrations and restricted application role |
| Geographic UI | MapLibre GL JS and MapTiler vector maps |
| Validation and security | Zod, role checks, rate limiting, row-level security, secure headers |
| Caching and limits | Upstash Redis |
| Optional notification jobs | Upstash QStash with signed callbacks |
| Optional messaging | Twilio Verify, Twilio SMS, approved WhatsApp templates |
| Optional browser notifications | Web Push / VAPID |
| Testing | ESLint, TypeScript, Vitest, Playwright, SQL smoke tests |
| Deployment | Vercel and GitHub Actions CI |

## Architecture

```mermaid
flowchart TD
    U[Citizen web app] --> N[Next.js App Router / API]
    P[Admin and police-role access] --> N
    N --> A[Better Auth]
    N --> D[(Supabase PostgreSQL + PostGIS)]
    N --> R[(Upstash Redis)]
    U --> M[MapLibre / MapTiler]
    N -. optional; disabled by default .-> Q[Upstash QStash]
    Q -. signed callback .-> W[SOS notification worker]
    W -. consenting and verified recipients .-> T[Twilio SMS / approved WhatsApp]
    W -. optional .-> B[Web Push]
```

**There is no operational police-dispatch connection in the current architecture.** Roles and admin onboarding do not imply an active integration with an emergency control room.

## Getting started

### Prerequisites

- **Node.js 22.14+** and npm
- A Supabase project with PostgreSQL/PostGIS
- An Upstash Redis REST database
- A Resend account and verified sending domain for account emails
- A MapTiler browser key (restrict allowed origins to your domains)

Twilio, QStash and VAPID credentials are **not required** for local SOS recording when delivery is disabled.

### 1. Clone and install

```bash
git clone https://github.com/officialsukhad/safezone.git
cd safezone
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local`. On Windows CMD:

```cmd
copy .env.example .env.local
```

Fill in the real credentials locally. The essential groups are:

| Environment variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Restricted PostgreSQL connection used by the application |
| `DATABASE_MIGRATION_URL` | Privileged migration connection; **local/trusted CI only, never Vercel** |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Redis and rate limiting |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Sessions and authentication |
| `RESEND_API_KEY`, `EMAIL_FROM` | Verification and password reset email |
| `NEXT_PUBLIC_APP_URL` | Public base URL of the application |
| `NEXT_PUBLIC_MAPTILER_KEY` | Public browser map key |
| `SOS_ENCRYPTION_KEY` | Private 32-byte Base64 key for SOS/contact encryption |
| `SOS_CONTACT_DELIVERY_ENABLED` | Set to **`false`** until supervised message-delivery testing succeeds |
| `SOS_PHONE_VERIFY_ENABLED` | Set to **`false`** until Twilio Verify is configured |

Generate an SOS encryption key:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

**Never commit `.env.local` or paste real keys into issues or chat logs.** Keep an encrypted backup of the SOS key; rotating it without migrating existing encrypted records prevents them from being decrypted.

### 3. Apply migrations and check database access

```bash
npm run db:migrate
npm run db:check
```

Migrations are versioned in `drizzle/`:

- `0000_foundation.sql` — infrastructure and geographic foundation
- `0001_auth.sql` — authentication and roles
- `0002_reporting.sql` — private incident reports and aggregated risk zones
- `0003_sos.sql` — trusted contacts, SOS, temporary shares and delivery records

Do not reapply individual migration files manually after the migration command succeeds.

### 4. Start local development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Useful routes:

| Route | Function |
| --- | --- |
| `/map` | Community risk map and reporting |
| `/my-reports` | Private report history |
| `/sos` | SOS dashboard |
| `/contacts` | Trusted-contact management |
| `/account` | Account settings |
| `/admin/police` | Admin police-role management (not police dispatch) |
| `/api/health` | Database and Redis availability |

## Testing and quality checks

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run check
npm audit --omit=dev
```

For browser end-to-end tests (after installing the required browser):

```bash
npx playwright install chromium
npm run test:e2e
```

**Last locally verified Phase 4 results:** 28/28 Vitest unit tests passed, ESLint clean, TypeScript clean, Next.js production build successful, and `npm audit --omit=dev` reported zero vulnerabilities. These results are **not** a security certification and do not establish that Twilio/QStash delivery works in production.

## Phase 4 — SOS and notification setup

Contact delivery is intentionally **off by default**. The intended activation order is:

1. Verify core SOS flows with delivery disabled and synthetic data in a **separate development database**.
2. Configure **Twilio Verify** and confirm the recipient controls their phone number and explicitly consents.
3. Configure a compliant **Twilio Messaging Service**, including appropriate sender and opt-out support.
4. Configure **Upstash QStash** token, current signing key, next signing key and `SOS_JOB_BASE_URL` for HTTPS callbacks.
5. Optionally configure VAPID keys and Web Push for a supported browser.
6. Deploy to Vercel **with `SOS_CONTACT_DELIVERY_ENABLED=false`**, verify CI, then run a supervised end-to-end test with consenting participants before considering delivery activation.

Additional optional variables are documented in [`.env.example`](.env.example): `TWILIO_*`, `QSTASH_*`, `SOS_JOB_BASE_URL`, `VAPID_*`, and `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.

> **Location-sharing limitations:** Browser location updates need an active, permitted browser session. Tracking links are sensitive, expire, and are revoked when sharing ends. A queued message or a provider-accepted SMS is **not proof of receipt**. Official police dispatch is not enabled.

## Project roadmap

| Phase | Focus | Current state |
| --- | --- | --- |
| **1** | Foundation, geospatial database, Redis, CI/CD, deployment | ✅ Deployed |
| **2** | Authentication, verification, sessions, authorization | ✅ Deployed |
| **3** | Community safety reporting and privacy-preserving risk map | ✅ Deployed |
| **4** | SOS, consent-based trusted contacts, temporary tracking, notifications | 🟡 Local implementation verified; production integrations pending |
| **5** | Verified police integration, scoped access, signed webhooks and acknowledgment tracking | Planned |
| **6** | Report moderation, abuse resistance, reputation and admin analytics | Planned |
| **7** | Safer routing, walk-with-me, internationalization and installable PWA | Planned |
| **8** | Full security/privacy assessment, accessibility, resilience and release hardening | Planned |

## Project structure

```text
safezone/
├── src/
│   ├── app/                 # Pages, authenticated API routes and route handlers
│   ├── components/          # Auth, map, SOS and shared UI components
│   └── lib/                 # Authentication, DB, safety rules, SOS and infrastructure
├── drizzle/                 # Versioned Postgres/PostGIS migrations
├── public/                  # Static assets and optional push service worker
├── scripts/                 # Database checks, migrations helpers, worker asset copy
├── tests/                   # Unit, SQL smoke and browser tests
├── .github/workflows/       # GitHub Actions CI
├── .env.example             # Configuration template (no real secrets)
└── package.json
```

## Deployment and privacy notes

- Vercel hosts the application; Supabase stores its relational/geospatial data.
- The application uses restricted database credentials; migrations use a separately privileged connection.
- Public risk data is aggregated. Exact incident locations, private notes, contact phone numbers and SOS locations must not appear on public endpoints.
- Contact phone numbers and temporary share capabilities are encrypted; ownership/consent checks and session-based authorization protect private operations.
- Cleanup jobs handle expiry of sensitive data. Confirm the authenticated retention cron is actually scheduled in each deployment.
- Do not use synthetic danger reports or fake emergency alerts in a shared production database.
- Before public emergency-related use, complete independent security testing, delivery/acknowledgment validation, operational monitoring, and emergency-service coordination.

## Project links

- **Web application:** https://safezone.sukhad.online
- **GitHub:** https://github.com/officialsukhad/safezone
- **Issues:** https://github.com/officialsukhad/safezone/issues

---

<div align="center">
  <sub>SafeZone is an actively developed community-safety project. It does not replace local emergency services.</sub>
</div>
