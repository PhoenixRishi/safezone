-- Runs ONLY on GitHub's disposable database; never seed these test users in Supabase.
BEGIN;
SET search_path = public, extensions;
INSERT INTO users (id, name, email, email_verified) VALUES
 ('ci-report-a','A','ci-report-a@example.invalid',true),
 ('ci-report-b','B','ci-report-b@example.invalid',true),
 ('ci-report-c','C','ci-report-c@example.invalid',true);
SET LOCAL ROLE safezone_app;
SELECT set_config('safezone.user_id','ci-report-a',true);
INSERT INTO zones (id, boundary) VALUES
 ('tdr1v9', extensions.ST_SetSRID(extensions.ST_GeomFromGeoHash('tdr1v9'),4326));
INSERT INTO reports (user_id, zone_id, exact_location, category, severity, period, status)
VALUES ('ci-report-a', 'tdr1v9', extensions.ST_SetSRID(extensions.ST_MakePoint(77.59,12.97),4326),'other','uneasy','day','published');
-- A single report must never produce public data.
DO $$ BEGIN
  IF (SELECT count(*) FROM safezone_public_risk(77,12,79,14,NULL,NULL)) <> 0 THEN
    RAISE EXCEPTION 'Single-user zone leaked to public';
  END IF;
END $$;
SELECT set_config('safezone.user_id','ci-report-b',true);
INSERT INTO reports (user_id, zone_id, exact_location, category, severity, period, status)
VALUES ('ci-report-b', 'tdr1v9', extensions.ST_SetSRID(extensions.ST_MakePoint(77.59,12.97),4326),'other','uneasy','day','published');
SELECT set_config('safezone.user_id','ci-report-c',true);
INSERT INTO reports (user_id, zone_id, exact_location, category, severity, period, status)
VALUES ('ci-report-c', 'tdr1v9', extensions.ST_SetSRID(extensions.ST_MakePoint(77.59,12.97),4326),'other','uneasy','day','published');
DO $$ BEGIN
  IF (SELECT count(*) FROM safezone_public_risk(77,12,79,14,NULL,NULL)) <> 1 THEN
    RAISE EXCEPTION 'Corroborated zone missing';
  END IF;
  IF (SELECT count(*) FROM safezone_public_risk(77,12,79,14,'night',NULL)) <> 0 THEN
    RAISE EXCEPTION 'Day/night filter leaked data';
  END IF;
  IF (SELECT count(*) FROM safezone_public_risk(77,12,79,14,NULL,'stalking')) <> 0 THEN
    RAISE EXCEPTION 'Category filter leaked data';
  END IF;
  IF (SELECT count(*) FROM safezone_public_risk(77,12,79,14,NULL,NULL) r
      WHERE to_jsonb(r) ? 'exact_location' OR to_jsonb(r) ? 'user_id'
        OR to_jsonb(r) ? 'note' OR to_jsonb(r) ? 'score') <> 0 THEN
    RAISE EXCEPTION 'Risk function exposed sensitive columns';
  END IF;
END $$;
SELECT set_config('safezone.user_id','',true);
DO $$ BEGIN
  IF (SELECT count(*) FROM reports) <> 0 THEN
    RAISE EXCEPTION 'Unauthenticated role can read private reports';
  END IF;
  IF (SELECT count(*) FROM safezone_public_risk(77,12,79,14,NULL,NULL)) <> 1 THEN
    RAISE EXCEPTION 'Public aggregate should work without personal identity';
  END IF;
END $$;
ROLLBACK;
