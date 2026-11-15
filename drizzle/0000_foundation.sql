CREATE SCHEMA IF NOT EXISTS extensions;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;
--> statement-breakpoint
SET search_path TO public, extensions;
--> statement-breakpoint
CREATE TYPE user_role AS ENUM ('user', 'police', 'admin');
--> statement-breakpoint
CREATE TYPE risk_level AS ENUM ('low', 'medium', 'high', 'critical');
--> statement-breakpoint
CREATE TYPE report_category AS ENUM ('harassment', 'stalking', 'assault', 'poor_lighting', 'isolated_area', 'other');
--> statement-breakpoint
CREATE TYPE report_severity AS ENUM ('uneasy', 'threatened', 'dangerous');
--> statement-breakpoint
CREATE TYPE time_of_day AS ENUM ('day', 'night');
--> statement-breakpoint
CREATE TYPE report_status AS ENUM ('pending', 'published', 'rejected');
--> statement-breakpoint
CREATE TYPE sos_status AS ENUM ('active', 'acknowledged', 'resolved', 'cancelled');
--> statement-breakpoint
CREATE TYPE patrol_status AS ENUM ('planned', 'assigned', 'completed', 'cancelled');
--> statement-breakpoint
CREATE TYPE delivery_status AS ENUM ('pending', 'sent', 'failed');
--> statement-breakpoint
CREATE TYPE privacy_request_kind AS ENUM ('export', 'delete');
--> statement-breakpoint
CREATE TYPE privacy_request_status AS ENUM ('pending', 'processing', 'complete', 'failed');
--> statement-breakpoint
CREATE TABLE users (
  id text PRIMARY KEY,
  name text NOT NULL,
  username varchar(32),
  email text NOT NULL,
  email_verified boolean NOT NULL DEFAULT false,
  image text,
  role user_role NOT NULL DEFAULT 'user',
  phone_ciphertext text,
  phone_nonce text,
  reputation integer NOT NULL DEFAULT 100 CONSTRAINT users_reputation_range CHECK (reputation BETWEEN 0 AND 1000),
  disabled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX users_email_unique ON users (lower(email));
--> statement-breakpoint
CREATE UNIQUE INDEX users_username_unique ON users (lower(username));
--> statement-breakpoint
CREATE TABLE police_departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(160) NOT NULL,
  coverage extensions.geometry(MultiPolygon,4326),
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE police_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES police_departments(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX police_memberships_user_department_unique ON police_memberships (user_id, department_id);
--> statement-breakpoint
CREATE TABLE zones (
  id varchar(6) PRIMARY KEY CONSTRAINT zones_valid_geohash CHECK (id ~ '^[0123456789bcdefghjkmnpqrstuvwxyz]{6}$'),
  boundary extensions.geometry(Polygon,4326) NOT NULL,
  risk_score numeric(12,4) NOT NULL DEFAULT 0,
  level risk_level NOT NULL DEFAULT 'low',
  last_calculated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX zones_risk_score_idx ON zones (risk_score);
--> statement-breakpoint
CREATE INDEX zones_boundary_gist_idx ON zones USING gist (boundary);
--> statement-breakpoint
CREATE TABLE reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  zone_id varchar(6) NOT NULL REFERENCES zones(id),
  exact_location extensions.geometry(Point,4326) NOT NULL,
  category report_category NOT NULL,
  severity report_severity NOT NULL,
  period time_of_day NOT NULL,
  note varchar(1000),
  is_anonymous boolean NOT NULL DEFAULT false,
  status report_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz
);
--> statement-breakpoint
CREATE INDEX reports_zone_time_idx ON reports (zone_id, created_at);
--> statement-breakpoint
CREATE INDEX reports_user_time_idx ON reports (user_id, created_at);
--> statement-breakpoint
CREATE INDEX reports_status_time_idx ON reports (status, created_at);
--> statement-breakpoint
CREATE INDEX reports_exact_location_gist_idx ON reports USING gist (exact_location);
--> statement-breakpoint
CREATE TABLE report_confirmations (
  report_id uuid NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX report_confirmations_unique ON report_confirmations (report_id, user_id);
--> statement-breakpoint
CREATE TABLE trusted_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name varchar(120) NOT NULL,
  phone_ciphertext text NOT NULL,
  phone_nonce text NOT NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX trusted_contacts_user_idx ON trusted_contacts (user_id);
--> statement-breakpoint
CREATE TABLE sos_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_request_id uuid NOT NULL UNIQUE,
  user_id text NOT NULL REFERENCES users(id),
  department_id uuid REFERENCES police_departments(id),
  current_location extensions.geometry(Point,4326) NOT NULL,
  status sos_status NOT NULL DEFAULT 'active',
  started_at timestamptz NOT NULL DEFAULT now(),
  last_location_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
--> statement-breakpoint
CREATE INDEX sos_status_started_idx ON sos_alerts (status, started_at);
--> statement-breakpoint
CREATE INDEX sos_department_status_idx ON sos_alerts (department_id, status);
--> statement-breakpoint
CREATE INDEX sos_location_gist_idx ON sos_alerts USING gist (current_location);
--> statement-breakpoint
CREATE TABLE sos_location_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sos_id uuid NOT NULL REFERENCES sos_alerts(id) ON DELETE CASCADE,
  location extensions.geometry(Point,4326) NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX sos_location_time_idx ON sos_location_updates (sos_id, recorded_at);
--> statement-breakpoint
CREATE TABLE police_api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES police_departments(id),
  name varchar(100) NOT NULL,
  key_prefix varchar(16) NOT NULL,
  key_hash text NOT NULL UNIQUE,
  created_by text NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
--> statement-breakpoint
CREATE TABLE webhook_endpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES police_departments(id),
  url text NOT NULL,
  secret_ciphertext text NOT NULL,
  secret_nonce text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint_id uuid NOT NULL REFERENCES webhook_endpoints(id),
  sos_id uuid NOT NULL REFERENCES sos_alerts(id),
  status delivery_status NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  last_error_code varchar(80),
  created_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz
);
--> statement-breakpoint
CREATE INDEX webhook_deliveries_status_idx ON webhook_deliveries (status, created_at);
--> statement-breakpoint
CREATE TABLE patrols (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES police_departments(id),
  zone_id varchar(6) NOT NULL REFERENCES zones(id),
  assigned_to text REFERENCES users(id),
  status patrol_status NOT NULL DEFAULT 'planned',
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
--> statement-breakpoint
CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id text REFERENCES users(id),
  department_id uuid REFERENCES police_departments(id),
  action varchar(120) NOT NULL,
  resource_type varchar(80) NOT NULL,
  resource_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX audit_logs_department_time_idx ON audit_logs (department_id, created_at);
--> statement-breakpoint
CREATE TABLE push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth_secret text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE privacy_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind privacy_request_kind NOT NULL,
  status privacy_request_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
--> statement-breakpoint
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE police_departments ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE police_memberships ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE zones ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE report_confirmations ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE trusted_contacts ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE sos_alerts ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE sos_location_updates ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE police_api_keys ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE webhook_endpoints ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE webhook_deliveries ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE patrols ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE privacy_requests ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY zones_public_read ON zones FOR SELECT USING (true);
--> statement-breakpoint
CREATE POLICY own_membership_read ON police_memberships FOR SELECT USING (user_id = nullif(current_setting('safezone.user_id', true), ''));
--> statement-breakpoint
CREATE POLICY reports_own_read ON reports FOR SELECT USING (user_id = nullif(current_setting('safezone.user_id', true), ''));
--> statement-breakpoint
CREATE POLICY reports_own_insert ON reports FOR INSERT WITH CHECK (user_id = nullif(current_setting('safezone.user_id', true), ''));
--> statement-breakpoint
CREATE POLICY trusted_contacts_own_read ON trusted_contacts FOR SELECT USING (user_id = nullif(current_setting('safezone.user_id', true), ''));
--> statement-breakpoint
CREATE POLICY trusted_contacts_own_insert ON trusted_contacts FOR INSERT WITH CHECK (user_id = nullif(current_setting('safezone.user_id', true), ''));
--> statement-breakpoint
CREATE POLICY sos_alerts_own_read ON sos_alerts FOR SELECT USING (user_id = nullif(current_setting('safezone.user_id', true), ''));
--> statement-breakpoint
CREATE POLICY sos_alerts_own_insert ON sos_alerts FOR INSERT WITH CHECK (user_id = nullif(current_setting('safezone.user_id', true), ''));
--> statement-breakpoint
CREATE POLICY report_confirmations_own_read ON report_confirmations FOR SELECT USING (user_id = nullif(current_setting('safezone.user_id', true), ''));
--> statement-breakpoint
CREATE POLICY report_confirmations_own_insert ON report_confirmations FOR INSERT WITH CHECK (user_id = nullif(current_setting('safezone.user_id', true), ''));
--> statement-breakpoint
CREATE POLICY push_subscriptions_own_read ON push_subscriptions FOR SELECT USING (user_id = nullif(current_setting('safezone.user_id', true), ''));
--> statement-breakpoint
CREATE POLICY push_subscriptions_own_insert ON push_subscriptions FOR INSERT WITH CHECK (user_id = nullif(current_setting('safezone.user_id', true), ''));
--> statement-breakpoint
CREATE POLICY privacy_requests_own_read ON privacy_requests FOR SELECT USING (user_id = nullif(current_setting('safezone.user_id', true), ''));
--> statement-breakpoint
CREATE POLICY privacy_requests_own_insert ON privacy_requests FOR INSERT WITH CHECK (user_id = nullif(current_setting('safezone.user_id', true), ''));
--> statement-breakpoint
CREATE POLICY sos_location_own_read ON sos_location_updates FOR SELECT USING (EXISTS (SELECT 1 FROM sos_alerts s WHERE s.id = sos_id AND s.user_id = nullif(current_setting('safezone.user_id', true), '')));
--> statement-breakpoint
CREATE POLICY sos_location_own_insert ON sos_location_updates FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM sos_alerts s WHERE s.id = sos_id AND s.user_id = nullif(current_setting('safezone.user_id', true), '')));
--> statement-breakpoint
-- Only change access for SafeZone tables; never revoke or grant on unrelated Supabase tables.
DO $$
DECLARE
  table_name text;
BEGIN
  FOR table_name IN SELECT unnest(ARRAY[
    'users','police_departments','police_memberships','zones','reports',
    'report_confirmations','trusted_contacts','sos_alerts','sos_location_updates',
    'police_api_keys','webhook_endpoints','webhook_deliveries','patrols',
    'audit_logs','push_subscriptions','privacy_requests'
  ]) LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', table_name);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', table_name);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM authenticated', table_name);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'safezone_app') THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO safezone_app', table_name);
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'safezone_app') THEN
    EXECUTE format('GRANT CONNECT ON DATABASE %I TO safezone_app', current_database());
    GRANT USAGE ON SCHEMA public, extensions TO safezone_app;
  END IF;
END $$;
