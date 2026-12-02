REVOKE SELECT ON TABLE public.profiles FROM anon, authenticated;
GRANT SELECT (id, created_at, username, display_name, bio, avatar_url, banner_url, deactivated_at, security_state)
ON TABLE public.profiles TO anon, authenticated;
