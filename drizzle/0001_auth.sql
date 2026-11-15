-- Phase 2 incremental migration: do not modify 0000_foundation.sql on live databases.
CREATE TABLE "session" (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX session_user_id_idx ON "session" (user_id);
--> statement-breakpoint
CREATE TABLE "account" (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id text NOT NULL,
  provider_id text NOT NULL,
  access_token text,
  refresh_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  id_token text,
  password text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX account_user_id_idx ON "account" (user_id);
--> statement-breakpoint
CREATE UNIQUE INDEX account_provider_identity_idx ON "account" (provider_id, account_id);
--> statement-breakpoint
CREATE TABLE "verification" (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX verification_identifier_idx ON "verification" (identifier);
--> statement-breakpoint
CREATE TABLE police_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES police_departments(id),
  email text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  accepted_by text REFERENCES users(id),
  invited_by text NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX police_invites_email_idx ON police_invites (email);
--> statement-breakpoint
-- The public browser NEVER connects to PostgreSQL. Better Auth is server-only,
-- using the restricted safezone_app role. Access to identity rows is enforced by
-- Better Auth on the web tier; geolocation tables retain their existing RLS.
CREATE POLICY users_auth_server ON users FOR ALL TO safezone_app USING (true) WITH CHECK (true);
--> statement-breakpoint
ALTER TABLE "session" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "account" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "verification" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE police_invites ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY session_auth_server ON "session" FOR ALL TO safezone_app USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY account_auth_server ON "account" FOR ALL TO safezone_app USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY verification_auth_server ON "verification" FOR ALL TO safezone_app USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY police_invites_auth_server ON police_invites FOR ALL TO safezone_app USING (true) WITH CHECK (true);
--> statement-breakpoint
-- Only server-side, admin-checked actions create departments or memberships.
CREATE POLICY departments_server ON police_departments FOR ALL TO safezone_app USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY membership_service_insert ON police_memberships FOR INSERT TO safezone_app WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY audit_service_insert ON audit_logs FOR INSERT TO safezone_app WITH CHECK (true);
--> statement-breakpoint
REVOKE ALL ON "session", "account", "verification", police_invites FROM PUBLIC;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "session", "account", "verification", police_invites FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON "session", "account", "verification", police_invites FROM authenticated;
  END IF;
END $$;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "session", "account", "verification", police_invites TO safezone_app;
