SET search_path TO public, extensions;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis') THEN
    RAISE EXCEPTION 'PostGIS extension missing';
  END IF;
  IF to_regclass('public.reports') IS NULL OR to_regclass('public.zones') IS NULL THEN
    RAISE EXCEPTION 'Foundation tables missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = 'public.reports'::regclass AND relrowsecurity) THEN
    RAISE EXCEPTION 'Reports RLS missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = 'public.sos_alerts'::regclass AND relrowsecurity) THEN
    RAISE EXCEPTION 'SOS RLS missing';
  END IF;
END $$;
SELECT PostGIS_Version() AS postgis_version, (SELECT count(*) FROM drizzle.__drizzle_migrations) AS applied_migrations;

-- Validate that a real row exists but disappears under an unauthenticated app role.
BEGIN;
INSERT INTO users (id, name, email) VALUES ('test-user-rls', 'Test user', 'test-rls@example.invalid');
INSERT INTO zones (id, boundary) VALUES ('tdr1v9', ST_SetSRID(ST_GeomFromGeoHash('tdr1v9'), 4326));
INSERT INTO reports (user_id, zone_id, exact_location, category, severity, period)
VALUES ('test-user-rls', 'tdr1v9', ST_SetSRID(ST_MakePoint(77.5946, 12.9716), 4326), 'other', 'uneasy', 'day');
SET LOCAL ROLE safezone_app;
DO $$
BEGIN
  IF (SELECT count(*) FROM reports) <> 0 THEN
    RAISE EXCEPTION 'Unauthenticated application role can see private reports';
  END IF;
  IF (SELECT count(*) FROM zones) <> 1 THEN
    RAISE EXCEPTION 'Application role cannot read zone geometry';
  END IF;
END $$;
ROLLBACK;
