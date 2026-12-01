create or replace function moderator_private.review_community_member(
  p_group_id uuid,
  p_user_id uuid,
  p_approve boolean
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_is_group_admin boolean := false;
  v_assignment public.moderator_assignments%rowtype;
begin
  if v_actor is null then
    raise exception 'Sign in to review community membership requests.' using errcode = '42501';
  end if;

  select coalesce(private.tiknation_is_group_admin(p_group_id, v_actor), false)
    into v_is_group_admin;

  if not v_is_group_admin then
    select ma.* into v_assignment
      from public.moderator_assignments ma
     where ma.user_id = v_actor
       and ma.role in ('community_mod', 'senior_mod')
       and ma.scope_type = 'community'
       and ma.scope_id = p_group_id
       and ma.status = 'active'
       and ma.starts_at <= now()
       and (ma.ends_at is null or ma.ends_at > now())
     order by ma.created_at desc
     limit 1;

    if not found then
      raise exception 'Only this community''s owners, admins, or currently assigned community moderators can review requests.'
        using errcode = '42501';
    end if;

    if v_assignment.probation_until is not null and v_assignment.probation_until > now() then
      raise exception 'Community moderation remains read-only during the 30-day probation period.'
        using errcode = '42501';
    end if;
  end if;

  update public.tiknation_group_members
     set status = case when p_approve then 'active' else 'removed' end,
         updated_at = now()
   where group_id = p_group_id
     and user_id = p_user_id
     and status = 'pending';

  if not found then
    raise exception 'No pending request was found.';
  end if;

  insert into moderator_private.community_moderation_audit
    (group_id, actor_id, target_user_id, action)
  values (
    p_group_id,
    v_actor,
    p_user_id,
    case when p_approve then 'approve_join_request' else 'reject_join_request' end
  );
end;
$function$;
