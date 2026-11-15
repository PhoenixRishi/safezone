-- Run ONCE in Supabase SQL Editor, before migrations, in a dedicated SafeZone project.
-- Replace the placeholder below with a UNIQUE randomly generated 32+ character password.
-- Never commit the edited file or paste the password into chat.
DO $$
DECLARE
  app_password text := 'REPLACE_WITH_UNIQUE_RANDOM_PASSWORD';
BEGIN
  IF app_password LIKE 'REPLACE_%' OR length(app_password) < 32 THEN
    RAISE EXCEPTION 'Generate a unique password of at least 32 characters before executing this script';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'safezone_app') THEN
    RAISE EXCEPTION 'safezone_app already exists; rotate credentials deliberately instead';
  END IF;
  EXECUTE format('CREATE ROLE safezone_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD %L', app_password);
END $$;
-- The migration will grant this role only the permissions it needs.
ALTER ROLE safezone_app SET search_path TO public, extensions;
