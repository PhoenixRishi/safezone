DO $$
BEGIN
  IF to_regclass('public.session') IS NULL OR to_regclass('public.account') IS NULL OR
     to_regclass('public.verification') IS NULL OR to_regclass('public.police_invites') IS NULL THEN
    RAISE EXCEPTION 'Phase 2 tables missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = 'public.session'::regclass AND relrowsecurity) THEN
    RAISE EXCEPTION 'Session table RLS missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'users' AND policyname = 'users_auth_server') THEN
    RAISE EXCEPTION 'Missing server-only user policy';
  END IF;
END $$;
-- RLS isolation for direct unauthenticated SQL remains intact on private incident tables.
BEGIN;
SET LOCAL ROLE safezone_app;
DO $$
BEGIN
  IF (SELECT count(*) FROM reports) != 0 THEN
    RAISE EXCEPTION 'Private report rows exposed';
  END IF;
END $$;
ROLLBACK;
