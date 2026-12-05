-- 1. Central helper that validates both expires_at and active subscription period
CREATE OR REPLACE FUNCTION public.is_profile_verified(p_profile uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.verified_profiles v
    WHERE v.profile_id = p_profile
      AND (v.expires_at IS NULL OR v.expires_at > now())
      AND (
        v.source <> 'subscription'
        OR EXISTS (
          SELECT 1
          FROM public.subscriptions s
          WHERE s.user_id = p_profile
            AND s.status IN ('active', 'trialing')
            AND (s.current_period_end IS NULL OR s.current_period_end > now())
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.is_profile_verified(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_profile_verified(uuid) TO authenticated, service_role;

-- 2. Update am_i_verified and verified_status to use is_profile_verified
CREATE OR REPLACE FUNCTION public.am_i_verified()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_profile_verified(auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.verified_status()
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT jsonb_build_object('verified', true, 'source', v.source, 'expires_at', v.expires_at)
       FROM public.verified_profiles v
      WHERE v.profile_id = auth.uid()
        AND public.is_profile_verified(v.profile_id)),
    jsonb_build_object('verified', false)
  );
$$;

-- 3. Update all social & profile RPCs to check expiry via is_profile_verified
CREATE OR REPLACE FUNCTION public.dm_threads()
RETURNS TABLE(other_id uuid, username text, display_name text, avatar_url text, verified boolean, last_body text, last_at timestamp with time zone, last_from_me boolean, unread bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH m AS (
    SELECT d.*, CASE WHEN d.sender_id = auth.uid() THEN d.recipient_id ELSE d.sender_id END AS other
    FROM direct_messages d WHERE auth.uid() IN (d.sender_id, d.recipient_id)
  ), last AS (SELECT DISTINCT ON (other) * FROM m ORDER BY other, created_at DESC)
  SELECT l.other, p.username, p.display_name, p.avatar_url, public.is_profile_verified(l.other),
    l.body, l.created_at, l.sender_id = auth.uid(),
    (SELECT count(*) FROM m WHERE m.other = l.other AND m.recipient_id = auth.uid() AND m.read_at IS NULL)
  FROM last l JOIN profiles p ON p.id = l.other ORDER BY l.created_at DESC
$$;

CREATE OR REPLACE FUNCTION public.feed_posts(only_user text DEFAULT NULL::text)
RETURNS TABLE(id uuid, user_id uuid, body text, media_path text, media_type text, created_at timestamp with time zone, username text, display_name text, avatar_url text, likes bigint, i_liked boolean, verified boolean, reposts bigint, i_reposted boolean, reposted_by text, reposted_by_name text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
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
    WHERE (only_user IS NULL AND NOT EXISTS (SELECT 1 FROM post_reposts r WHERE r.post_id = po0.id))
       OR (only_user IS NOT NULL AND lower((SELECT username FROM profiles WHERE id = po0.user_id)) = lower(only_user))
    UNION ALL
    SELECT r.post_id, r.created_at, r.user_id
    FROM post_reposts r JOIN posts po1 ON po1.id = r.post_id
    WHERE only_user IS NULL
      AND (r.post_id, r.created_at, r.user_id) = (
        SELECT r2.post_id, r2.created_at, r2.user_id FROM post_reposts r2
        WHERE r2.post_id = r.post_id ORDER BY r2.created_at DESC, r2.user_id LIMIT 1)
    UNION ALL
    SELECT r.post_id, r.created_at, r.user_id
    FROM post_reposts r JOIN posts po2 ON po2.id = r.post_id
    WHERE only_user IS NOT NULL
      AND lower((SELECT username FROM profiles WHERE id = r.user_id)) = lower(only_user)
      AND lower((SELECT username FROM profiles WHERE id = po2.user_id)) <> lower(only_user)
  ) e
  JOIN posts po ON po.id = e.post_id
  LEFT JOIN profiles pr ON pr.id = po.user_id
  LEFT JOIN profiles rp ON rp.id = e.rep_by
  WHERE auth.uid() IS NOT NULL
  ORDER BY e.at DESC
  LIMIT 100
$$;

CREATE OR REPLACE FUNCTION public.follow_list(uname text, kind text)
RETURNS TABLE(username text, display_name text, avatar_url text, bio text, verified boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH t AS (SELECT id FROM profiles WHERE lower(username) = lower(trim(both '@ ' from uname)) LIMIT 1)
  SELECT p.username, p.display_name, p.avatar_url, p.bio, public.is_profile_verified(p.id)
  FROM follows f JOIN t ON (CASE WHEN kind = 'following' THEN f.follower_id ELSE f.following_id END) = t.id
  JOIN profiles p ON p.id = (CASE WHEN kind = 'following' THEN f.following_id ELSE f.follower_id END)
  WHERE auth.uid() IS NOT NULL AND p.username IS NOT NULL
  ORDER BY f.created_at DESC LIMIT 500
$$;

CREATE OR REPLACE FUNCTION public.get_post(pid uuid)
RETURNS TABLE(id uuid, user_id uuid, body text, media_path text, media_type text, created_at timestamp with time zone, username text, display_name text, avatar_url text, likes bigint, i_liked boolean, verified boolean, reposts bigint, i_reposted boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT po.id, po.user_id, po.body, po.media_path, po.media_type, po.created_at,
    pr.username, pr.display_name, pr.avatar_url,
    (SELECT count(*) FROM post_likes l WHERE l.post_id = po.id),
    EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = po.id AND l.user_id = auth.uid()),
    public.is_profile_verified(po.user_id),
    (SELECT count(*) FROM post_reposts r WHERE r.post_id = po.id),
    EXISTS (SELECT 1 FROM post_reposts r WHERE r.post_id = po.id AND r.user_id = auth.uid())
  FROM posts po LEFT JOIN profiles pr ON pr.id = po.user_id
  WHERE auth.uid() IS NOT NULL AND po.id = pid LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.get_public_profile(uname text)
RETURNS TABLE(id uuid, username text, display_name text, city text, bio text, avatar_url text, banner_url text, link_url text, followers bigint, following bigint, likes bigint, i_follow boolean, i_liked boolean, verified boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.username, p.display_name, p.city, p.bio, p.avatar_url, p.banner_url, p.link_url,
    (SELECT count(*) FROM follows f WHERE f.following_id = p.id),
    (SELECT count(*) FROM follows f WHERE f.follower_id = p.id),
    (SELECT count(*) FROM profile_likes l WHERE l.profile_id = p.id),
    EXISTS (SELECT 1 FROM follows f WHERE f.following_id = p.id AND f.follower_id = auth.uid()),
    EXISTS (SELECT 1 FROM profile_likes l WHERE l.profile_id = p.id AND l.liker_id = auth.uid()),
    public.is_profile_verified(p.id)
  FROM profiles p WHERE auth.uid() IS NOT NULL AND lower(p.username) = lower(trim(both '@ ' from uname)) LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.my_notifications()
RETURNS TABLE(kind text, created_at timestamp with time zone, username text, display_name text, avatar_url text, verified boolean, post_id uuid, snippet text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM (
    SELECT 'follow'::text, f.created_at, p.username, p.display_name, p.avatar_url, public.is_profile_verified(p.id), NULL::uuid, NULL::text
      FROM follows f JOIN profiles p ON p.id = f.follower_id WHERE f.following_id = auth.uid()
    UNION ALL
    SELECT 'profile_like', l.created_at, p.username, p.display_name, p.avatar_url, public.is_profile_verified(p.id), NULL, NULL
      FROM profile_likes l JOIN profiles p ON p.id = l.liker_id WHERE l.profile_id = auth.uid()
    UNION ALL
    SELECT 'post_like', l.created_at, p.username, p.display_name, p.avatar_url, public.is_profile_verified(p.id), po.id, left(po.body, 80)
      FROM post_likes l JOIN posts po ON po.id = l.post_id JOIN profiles p ON p.id = l.user_id WHERE po.user_id = auth.uid() AND l.user_id <> auth.uid()
    UNION ALL
    SELECT 'comment', c.created_at, p.username, p.display_name, p.avatar_url, public.is_profile_verified(p.id), po.id, left(c.body, 120)
      FROM post_comments c JOIN posts po ON po.id = c.post_id JOIN profiles p ON p.id = c.user_id WHERE po.user_id = auth.uid() AND c.user_id <> auth.uid()
  ) n ORDER BY 2 DESC LIMIT 100
$$;

CREATE OR REPLACE FUNCTION public.post_comments_list(pid uuid)
RETURNS TABLE(id uuid, user_id uuid, body text, created_at timestamp with time zone, parent_id uuid, reply_to_username text, username text, display_name text, avatar_url text, verified boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.user_id, c.body, c.created_at, c.parent_id,
    prp.username, pr.username, pr.display_name, pr.avatar_url,
    public.is_profile_verified(c.user_id)
  FROM post_comments c
  LEFT JOIN profiles pr ON pr.id = c.user_id
  LEFT JOIN post_comments cp ON cp.id = c.parent_id
  LEFT JOIN profiles prp ON prp.id = cp.user_id
  WHERE auth.uid() IS NOT NULL AND c.post_id = pid ORDER BY c.created_at LIMIT 500
$$;

CREATE OR REPLACE FUNCTION public.posts_by_tag(p_tag text)
RETURNS TABLE(id uuid, user_id uuid, body text, media_path text, media_type text, created_at timestamp with time zone, username text, display_name text, avatar_url text, likes bigint, i_liked boolean, verified boolean, reposts bigint, i_reposted boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT po.id, po.user_id, po.body, po.media_path, po.media_type, po.created_at,
    pr.username, pr.display_name, pr.avatar_url,
    (SELECT count(*) FROM post_likes l WHERE l.post_id = po.id),
    EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = po.id AND l.user_id = auth.uid()),
    public.is_profile_verified(po.user_id),
    (SELECT count(*) FROM post_reposts r WHERE r.post_id = po.id),
    EXISTS (SELECT 1 FROM post_reposts r WHERE r.post_id = po.id AND r.user_id = auth.uid())
  FROM posts po LEFT JOIN profiles pr ON pr.id = po.user_id
  WHERE auth.uid() IS NOT NULL
    AND trim(both '#' from coalesce(p_tag, '')) ~ '^[0-9a-zA-Z_]{2,30}$'
    AND po.body ~* ('#' || trim(both '#' from p_tag) || '\y')
  ORDER BY po.created_at DESC
  LIMIT 60
$$;

CREATE OR REPLACE FUNCTION public.search_profiles(q text)
RETURNS TABLE(username text, display_name text, city text, bio text, avatar_url text, verified boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.username, p.display_name, p.city, p.bio, p.avatar_url, public.is_profile_verified(p.id)
  FROM public.profiles p
  WHERE auth.uid() IS NOT NULL AND p.username IS NOT NULL AND length(trim(q)) >= 1
    AND (p.username ILIKE '%' || replace(replace(lower(trim(both '@ ' from q)),'%',''),'_','\_') || '%'
      OR p.display_name ILIKE '%' || replace(trim(both '@ ' from q),'%','') || '%')
  ORDER BY (lower(p.username) = lower(trim(both '@ ' from q))) DESC, p.username LIMIT 20
$$;

CREATE OR REPLACE FUNCTION public.who_to_follow()
RETURNS TABLE(id uuid, username text, display_name text, city text, bio text, avatar_url text, verified boolean, followers bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.username, p.display_name, p.city, p.bio, p.avatar_url,
    public.is_profile_verified(p.id),
    (SELECT count(*) FROM follows f WHERE f.following_id = p.id)
  FROM profiles p
  WHERE auth.uid() IS NOT NULL AND p.username IS NOT NULL AND p.id <> auth.uid()
    AND NOT EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = auth.uid() AND f.following_id = p.id)
  ORDER BY (SELECT count(*) FROM follows f WHERE f.following_id = p.id) DESC, random()
  LIMIT 5
$$;

-- 4. Restrict osm_search_cache to server/service_role only
DROP POLICY IF EXISTS "osm_search_cache_select_authenticated" ON public.osm_search_cache;
REVOKE SELECT ON public.osm_search_cache FROM authenticated;

-- 5. Return only aggregated badge milestones in get_public_achievements (no raw activity arrays)
CREATE OR REPLACE FUNCTION public.get_public_achievements(_user_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH ordered_sales AS (
    SELECT closed_at, row_number() OVER (ORDER BY closed_at ASC) AS rn
    FROM public.closed_sales
    WHERE user_id = _user_id
  ),
  activity_days AS (
    SELECT DISTINCT d FROM (
      SELECT ((closed_at AT TIME ZONE 'UTC') - interval '3 hours')::date AS d FROM public.closed_sales WHERE user_id = _user_id
      UNION
      SELECT ((created_at AT TIME ZONE 'UTC') - interval '3 hours')::date AS d FROM public.site_demonstrations WHERE owner_id = _user_id
      UNION
      SELECT day AS d FROM public.search_usage WHERE user_id = _user_id
      UNION
      SELECT ((created_at AT TIME ZONE 'UTC') - interval '3 hours')::date AS d FROM public.contacted_leads WHERE user_id = _user_id
    ) raw_days
    WHERE d IS NOT NULL
  ),
  today_br AS (
    SELECT ((now() AT TIME ZONE 'UTC') - interval '3 hours')::date AS d
  ),
  streak_anchor AS (
    SELECT CASE
      WHEN EXISTS (SELECT 1 FROM activity_days a, today_br t WHERE a.d = t.d) THEN (SELECT d FROM today_br)
      WHEN EXISTS (SELECT 1 FROM activity_days a, today_br t WHERE a.d = t.d - 1) THEN (SELECT d - 1 FROM today_br)
      ELSE NULL::date
    END AS end_day
  ),
  streak_run AS (
    SELECT a.d,
      (a.d + (row_number() OVER (ORDER BY a.d DESC) - 1)::int) AS grp
    FROM activity_days a, streak_anchor sa
    WHERE sa.end_day IS NOT NULL AND a.d <= sa.end_day
  ),
  streak_stats AS (
    SELECT
      COALESCE((SELECT count(*)::int FROM streak_run r, streak_anchor sa WHERE r.grp = sa.end_day), 0) AS streak_count,
      (SELECT min(r.d)::text FROM streak_run r, streak_anchor sa WHERE r.grp = sa.end_day) AS streak_start
  )
  SELECT CASE
    WHEN auth.uid() IS NULL THEN NULL::jsonb
    ELSE jsonb_build_object(
      'first_search_day', (SELECT min(day)::text FROM public.search_usage WHERE user_id = _user_id),
      'first_demo_at', (SELECT min(created_at) FROM public.site_demonstrations WHERE owner_id = _user_id),
      'first_contact_at', (SELECT min(created_at) FROM public.contacted_leads WHERE user_id = _user_id),
      'first_lead_reply_at', (
        SELECT min(ev->>'date')
        FROM public.user_store us,
        LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(us.data->'events') = 'array' THEN us.data->'events' ELSE '[]'::jsonb END) ev
        WHERE us.user_id = _user_id AND us.kind = 'client' AND ev->>'stage' = 'demo_sent'
      ),
      'sales_count', LEAST((SELECT count(*)::int FROM ordered_sales), 50),
      'sales_milestones', jsonb_build_object(
        '1', (SELECT closed_at FROM ordered_sales WHERE rn = 1),
        '5', (SELECT closed_at FROM ordered_sales WHERE rn = 5),
        '10', (SELECT closed_at FROM ordered_sales WHERE rn = 10),
        '25', (SELECT closed_at FROM ordered_sales WHERE rn = 25),
        '50', (SELECT closed_at FROM ordered_sales WHERE rn = 50)
      ),
      'streak_count', (SELECT streak_count FROM streak_stats),
      'streak_start', (SELECT streak_start FROM streak_stats)
    )
  END;
$$;
