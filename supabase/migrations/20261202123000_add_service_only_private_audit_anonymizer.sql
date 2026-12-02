CREATE OR REPLACE FUNCTION public.tiknation_anonymize_private_moderation_actor(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;

  UPDATE moderator_private.community_moderation_audit
    SET actor_id = NULL WHERE actor_id = p_user_id;
  UPDATE moderator_private.community_moderation_audit
    SET target_user_id = NULL WHERE target_user_id = p_user_id;
  UPDATE moderator_private.moderator_assignment_audit
    SET actor_id = NULL WHERE actor_id = p_user_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.tiknation_anonymize_private_moderation_actor(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tiknation_anonymize_private_moderation_actor(uuid) TO service_role;
