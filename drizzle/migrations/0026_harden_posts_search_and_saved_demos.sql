-- 1. Restrict private posts in feed_posts
CREATE OR REPLACE FUNCTION public.feed_posts(only_user text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, user_id uuid, body text, media_path text, media_type text, created_at timestamp with time zone, username text, display_name text, avatar_url text, likes bigint, i_liked boolean, verified boolean, reposts bigint, i_reposted boolean, reposted_by text, reposted_by_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT po.id, po.user_id, po.body, po.media_path, po.media_type, e.at,
    pr.username, pr.display_name, pr.avatar_url,
    (SELECT count(*) FROM post_likes l WHERE l.post_id = po.id),
    EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = po.id AND l.user_id = auth.uid()),
    public.is_profile_verified(po.user_id),
    (SELECT count(*) FROM post_reposts r WHERE r.post_id = po.id),
    EXISTS (SELECT 1 FROM post_reposts r WHERE r.post_id = po.id AND r.user_id = auth.uid()),
    rp.username, rp.display_name
  FROM (
    SELECT po0.id AS post_id, po0.created_at AS at, NULL::uuid AS rep_by
    FROM posts po0
    WHERE (po0.is_public = true OR po0.user_id = auth.uid())
      AND ((only_user IS NULL AND NOT EXISTS (SELECT 1 FROM post_reposts r WHERE r.post_id = po0.id))
       OR (only_user IS NOT NULL AND lower((SELECT username FROM profiles WHERE id = po0.user_id)) = lower(only_user)))
    UNION ALL
    SELECT r.post_id, r.created_at, r.user_id
    FROM post_reposts r JOIN posts po1 ON po1.id = r.post_id
    WHERE only_user IS NULL
      AND (po1.is_public = true OR po1.user_id = auth.uid())
      AND (r.post_id, r.created_at, r.user_id) = (
        SELECT r2.post_id, r2.created_at, r2.user_id FROM post_reposts r2
        WHERE r2.post_id = r.post_id ORDER BY r2.created_at DESC, r2.user_id LIMIT 1)
    UNION ALL
    SELECT r.post_id, r.created_at, r.user_id
    FROM post_reposts r JOIN posts po2 ON po2.id = r.post_id
    WHERE only_user IS NOT NULL
      AND (po2.is_public = true OR po2.user_id = auth.uid())
      AND lower((SELECT username FROM profiles WHERE id = r.user_id)) = lower(only_user)
      AND lower((SELECT username FROM profiles WHERE id = po2.user_id)) <> lower(only_user)
  ) e
  JOIN posts po ON po.id = e.post_id
  LEFT JOIN profiles pr ON pr.id = po.user_id
  LEFT JOIN profiles rp ON rp.id = e.rep_by
  WHERE auth.uid() IS NOT NULL
    AND (po.is_public = true OR po.user_id = auth.uid())
  ORDER BY e.at DESC
  LIMIT 100
$function$;

-- 2. Restrict private posts in get_post
CREATE OR REPLACE FUNCTION public.get_post(pid uuid)
 RETURNS TABLE(id uuid, user_id uuid, body text, media_path text, media_type text, created_at timestamp with time zone, username text, display_name text, avatar_url text, likes bigint, i_liked boolean, verified boolean, reposts bigint, i_reposted boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT po.id, po.user_id, po.body, po.media_path, po.media_type, po.created_at,
    pr.username, pr.display_name, pr.avatar_url,
    (SELECT count(*) FROM post_likes l WHERE l.post_id = po.id),
    EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = po.id AND l.user_id = auth.uid()),
    public.is_profile_verified(po.user_id),
    (SELECT count(*) FROM post_reposts r WHERE r.post_id = po.id),
    EXISTS (SELECT 1 FROM post_reposts r WHERE r.post_id = po.id AND r.user_id = auth.uid())
  FROM posts po LEFT JOIN profiles pr ON pr.id = po.user_id
  WHERE auth.uid() IS NOT NULL
    AND po.id = pid
    AND (po.is_public = true OR po.user_id = auth.uid())
  LIMIT 1
$function$;

-- 3. Restrict comments on private posts in post_comments_list
CREATE OR REPLACE FUNCTION public.post_comments_list(pid uuid)
 RETURNS TABLE(id uuid, user_id uuid, body text, created_at timestamp with time zone, parent_id uuid, reply_to_username text, username text, display_name text, avatar_url text, verified boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT c.id, c.user_id, c.body, c.created_at, c.parent_id,
    prp.username, pr.username, pr.display_name, pr.avatar_url,
    public.is_profile_verified(c.user_id)
  FROM post_comments c
  JOIN posts po ON po.id = c.post_id
  LEFT JOIN profiles pr ON pr.id = c.user_id
  LEFT JOIN post_comments cp ON cp.id = c.parent_id
  LEFT JOIN profiles prp ON prp.id = cp.user_id
  WHERE auth.uid() IS NOT NULL
    AND c.post_id = pid
    AND (po.is_public = true OR po.user_id = auth.uid())
  ORDER BY c.created_at LIMIT 500
$function$;

-- 4. Use is_profile_verified in searches_left_today and consume_search, and restrict consume_search to service_role via consume_search_for_user
CREATE OR REPLACE FUNCTION public.searches_left_today()
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT CASE WHEN public.is_profile_verified(auth.uid()) THEN -1
    ELSE GREATEST(0, 5 - COALESCE((SELECT count FROM search_usage WHERE user_id = auth.uid() AND day = (now() AT TIME ZONE 'America/Sao_Paulo')::date), 0)) END;
$function$;

CREATE OR REPLACE FUNCTION public.consume_search()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid uuid := auth.uid(); d date := (now() AT TIME ZONE 'America/Sao_Paulo')::date; c int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF public.is_profile_verified(uid) THEN RETURN -1; END IF;
  INSERT INTO search_usage(user_id, day, count) VALUES (uid, d, 0) ON CONFLICT DO NOTHING;
  SELECT count INTO c FROM search_usage WHERE user_id = uid AND day = d FOR UPDATE;
  IF c >= 5 THEN RAISE EXCEPTION 'search_limit_reached'; END IF;
  UPDATE search_usage SET count = c + 1 WHERE user_id = uid AND day = d;
  RETURN 5 - (c + 1);
END $function$;

REVOKE EXECUTE ON FUNCTION public.consume_search() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_search() TO service_role;

CREATE OR REPLACE FUNCTION public.consume_search_for_user(p_user_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE d date := (now() AT TIME ZONE 'America/Sao_Paulo')::date; c int;
BEGIN
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF public.is_profile_verified(p_user_id) THEN RETURN -1; END IF;
  INSERT INTO search_usage(user_id, day, count) VALUES (p_user_id, d, 0) ON CONFLICT DO NOTHING;
  SELECT count INTO c FROM search_usage WHERE user_id = p_user_id AND day = d FOR UPDATE;
  IF c >= 5 THEN RAISE EXCEPTION 'search_limit_reached'; END IF;
  UPDATE search_usage SET count = c + 1 WHERE user_id = p_user_id AND day = d;
  RETURN 5 - (c + 1);
END $function$;

REVOKE EXECUTE ON FUNCTION public.consume_search_for_user(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_search_for_user(uuid) TO service_role;

-- 5. Require active verification to read or write saved_demo rows in user_store
DROP POLICY IF EXISTS "own store select" ON public.user_store;
CREATE POLICY "own store select"
  ON public.user_store
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id AND (kind <> 'saved_demo' OR public.is_profile_verified(auth.uid())));

DROP POLICY IF EXISTS "own store insert" ON public.user_store;
CREATE POLICY "own store insert"
  ON public.user_store
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND (kind <> 'saved_demo' OR public.is_profile_verified(auth.uid())));

DROP POLICY IF EXISTS "own store update" ON public.user_store;
CREATE POLICY "own store update"
  ON public.user_store
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND (kind <> 'saved_demo' OR public.is_profile_verified(auth.uid())))
  WITH CHECK (auth.uid() = user_id AND (kind <> 'saved_demo' OR public.is_profile_verified(auth.uid())));