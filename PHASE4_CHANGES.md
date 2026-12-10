# SafeZone Phase 4 change log

Upgrade from the deployed Phase 3 app. All existing migrations (0000, 0001, 0002), authentication records, map data, police members and roles remain unchanged.

## Added

- New additive migration: `drizzle/0003_sos.sql` with consent links, one active alert/user, short-lived location shares, delivery attempts and retention.
- Encrypted contact phones, phone fingerprints and short-lived location-share capabilities (`src/lib/sos/crypto.ts`).
- Up to five trusted contacts; manual recipient-consent URL + Twilio Verify SMS OTP; the recipient must prove control of the number and explicitly accept before being eligible for alerts.
- Five-second cancellable SOS countdown, authenticated/idempotent SOS creation, location updates and resolution (`/sos`).
- Owner-scoped SSE status stream (`/api/v1/sos/events`); recipient tracking uses a capability in the URL fragment and periodically POSTs it (no exact location in the URL query or public risk API).
- Optional QStash-signed worker + Twilio SMS; optional *approved* WhatsApp template for separately consenting recipients; per-delivery statuses.
- Optional VAPID Web Push for own browser devices; service worker `/safezone-sw.js`.
- Extend daily authenticated retention job to remove stale precise SOS movement data.
- SQL and unit tests for new schema, validation, cryptography, and project CI update.

## Boundaries and known limitations

- **NO verified police integration/dispatch exists** in this phase. SOS persists internally and explicitly indicates police were **not** notified. Call emergency services directly. Police control-room API/webhooks are Phase 5.
- **Contact delivery OFF by default**, and additionally disabled on `next dev`. Deliberate: never accidentally send paid/emergency-looking messages from a developer instance.
- Consent link alone is insufficient. Twilio Verify SMS OTP is required before a contact is eligible for alerts; `SOS_PHONE_VERIFY_ENABLED` is off by default. A robust self-service opt-out flow and production messaging compliance review remain required.
- Twilio `sent` here means provider accepted the SMS, **not handset delivery or human acknowledgment**; provider callbacks/acknowledgments are future work.
- QStash retries are at-least-once. A crash between Twilio acceptance and DB confirmation can cause a duplicate text. Leases and idempotent rows reduce but cannot eliminate that ambiguity without provider-level reconciliation.
- The browser must remain online/open for location updates. Background location on locked iOS/Android is not reliably supported by the web platform.
- Shares end when marked safe and otherwise expire after three hours. Exact location-update history is purged daily after 24 hours; resolved latest-point data is wiped after 24 hours.
- Web Push support varies by browser; iOS commonly requires installation as a home-screen web app (PWA work in Phase 7).
- SMS/WhatsApp requires recipient consent, an appropriate Twilio sender/messaging-service configuration, compliance with local rules, approved WhatsApp templates if used, and real-world testing.
- Public map still only shows zone polygons after three distinct verified reporters. SOS never appears there.

## Required configuration

See `.env.example` and `README.md` for Vercel secrets, Upstash QStash token/signing keys, Twilio credentials, VAPID keys, and deployment/rollback.
