-- Keep profile state and moderation metadata server-managed.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.profiles FROM anon, authenticated;
GRANT INSERT (id, username, display_name, bio, avatar_url, banner_url)
ON TABLE public.profiles TO authenticated;
GRANT UPDATE (username, display_name, bio, avatar_url, banner_url)
ON TABLE public.profiles TO authenticated;
