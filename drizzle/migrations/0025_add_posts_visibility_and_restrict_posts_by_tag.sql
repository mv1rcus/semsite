-- 1. Add explicit visibility column to posts (additive, default true for existing community posts)
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT true;

-- 2. Align RLS SELECT policy with explicit visibility so private posts stay strictly owner-only
DROP POLICY IF EXISTS "own posts read" ON public.posts;
CREATE POLICY "own or public posts read"
  ON public.posts
  FOR SELECT
  TO authenticated
  USING (is_public = true OR (SELECT auth.uid()) = user_id);

-- 3. Restrict posts_by_tag to public posts or the caller's own posts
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
    AND (po.is_public = true OR po.user_id = auth.uid())
    AND trim(both '#' from coalesce(p_tag, '')) ~ '^[0-9a-zA-Z_]{2,30}$'
    AND po.body ~* ('#' || trim(both '#' from p_tag) || '\y')
  ORDER BY po.created_at DESC
  LIMIT 60
$$;
