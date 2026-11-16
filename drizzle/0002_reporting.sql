-- Phase 3: Extend existing Phase 2 database without modifying applied migrations.
-- SafeZone stores exact incident locations privately; public queries can retrieve only
-- geohash polygons and a coarsened risk category after 3 distinct reporters.

-- App role can create a zone boundary only through authenticated server code.
CREATE POLICY zones_app_insert ON public.zones FOR INSERT TO safezone_app WITH CHECK (true);
--> statement-breakpoint

-- SECURITY DEFINER: base reports SELECT policies never grant public disclosure.
-- Function owned by migration role, with a pinned search_path and fixed output shape.
CREATE FUNCTION public.safezone_public_risk(
    p_west double precision,
    p_south double precision,
    p_east double precision,
    p_north double precision,
    p_period text DEFAULT NULL,
    p_category text DEFAULT NULL
)
RETURNS TABLE(zone_id text, polygon jsonb, longitude double precision, latitude double precision, level text)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
BEGIN
  IF p_west IS NULL OR p_east IS NULL OR p_south IS NULL OR p_north IS NULL
    OR p_west < -180 OR p_east > 180 OR p_south < -90 OR p_north > 90
    OR p_west >= p_east OR p_south >= p_north
    OR p_east - p_west > 5 OR p_north - p_south > 5
    OR (p_period IS NOT NULL AND p_period NOT IN ('day', 'night'))
    OR (p_category IS NOT NULL AND p_category NOT IN
       ('harassment','stalking','assault','poor_lighting','isolated_area','other'))
  THEN
    RAISE EXCEPTION 'Invalid public risk filters' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  WITH aggregated AS (
    SELECT r.zone_id,
           count(DISTINCT r.user_id) AS independent_reporters,
           sum(
             CASE r.severity
               WHEN 'uneasy' THEN 1.0
               WHEN 'threatened' THEN 3.0
               WHEN 'dangerous' THEN 6.0
             END * power(0.5::double precision,
               greatest(0.0, extract(epoch FROM (now() - r.created_at))::double precision) / 1209600.0)
           ) AS score
    FROM public.reports r
    JOIN public.zones z ON z.id = r.zone_id
    WHERE r.status = 'published'
      AND r.created_at >= now() - interval '90 days'
      AND (p_period IS NULL OR r.period::text = p_period)
      AND (p_category IS NULL OR r.category::text = p_category)
      AND z.boundary && extensions.ST_MakeEnvelope(p_west,p_south,p_east,p_north,4326)
    GROUP BY r.zone_id
    HAVING count(DISTINCT r.user_id) >= 3
  )
  SELECT z.id::text,
         extensions.ST_AsGeoJSON(z.boundary)::jsonb,
         extensions.ST_X(extensions.ST_Centroid(z.boundary))::double precision,
         extensions.ST_Y(extensions.ST_Centroid(z.boundary))::double precision,
         CASE WHEN a.score < 4 THEN 'low'
              WHEN a.score < 9 THEN 'medium'
              WHEN a.score < 18 THEN 'high'
              ELSE 'critical' END::text
  FROM aggregated a
  JOIN public.zones z ON z.id = a.zone_id
  ORDER BY z.id
  LIMIT 250;
END $$;
--> statement-breakpoint

-- Restrict direct calls to the server-side database role.
REVOKE ALL ON FUNCTION public.safezone_public_risk(double precision,double precision,double precision,double precision,text,text) FROM PUBLIC;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
    REVOKE ALL ON FUNCTION public.safezone_public_risk(double precision,double precision,double precision,double precision,text,text) FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
    REVOKE ALL ON FUNCTION public.safezone_public_risk(double precision,double precision,double precision,double precision,text,text) FROM authenticated;
  END IF;
END $$;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.safezone_public_risk(double precision,double precision,double precision,double precision,text,text) TO safezone_app;
--> statement-breakpoint

-- Daily retention: physically delete incident reports after 90 days.
-- Invoked from a secret-authenticated Vercel Cron, never from the browser.
CREATE FUNCTION public.safezone_purge_old_reports() RETURNS integer
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE rows_deleted integer;
BEGIN
  DELETE FROM public.reports WHERE created_at < now() - interval '90 days'
    OR (expires_at IS NOT NULL AND expires_at < now());
  GET DIAGNOSTICS rows_deleted = ROW_COUNT;
  RETURN rows_deleted;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.safezone_purge_old_reports() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.safezone_purge_old_reports() TO safezone_app;
