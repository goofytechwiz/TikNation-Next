-- Send invite decisions to the host who sent the invitation. The invited guest
-- is the actor on acceptance/decline; do not notify a user about their own action.

create or replace function private.tiknation_notify_live_and_community_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_recipient uuid;
  v_actor uuid;
  v_type text;
  v_message text;
  v_owner uuid;
  v_group_name text;
begin
  if tg_table_name = 'live_guest_requests' then
    if tg_op = 'INSERT' or (tg_op = 'UPDATE' and old.status <> 'pending' and new.status = 'pending') then
      if new.inviter_id is not null then
        v_recipient := new.requester_id;
        v_actor := new.inviter_id;
        v_type := 'live_guest_invite';
        v_message := 'You were invited to join a TikNation LIVE guest stage.';
      else
        select s.creator_id into v_recipient
        from public.live_sessions s
        where s.id = new.session_id and s.status = 'live';
        v_actor := new.requester_id;
        v_type := 'live_guest_request';
        v_message := 'Someone requested to join your TikNation LIVE guest stage.';
      end if;
    elsif tg_op = 'UPDATE' and old.status = 'pending'
      and new.status in ('approved', 'declined') then
      if new.inviter_id is not null then
        v_recipient := new.inviter_id;
        v_actor := new.requester_id;
        v_type := case when new.status = 'approved'
          then 'live_guest_invite_accepted' else 'live_guest_invite_declined' end;
        v_message := case when new.status = 'approved'
          then 'The invited guest accepted your TikNation LIVE invitation.'
          else 'The invited guest declined your TikNation LIVE invitation.' end;
      else
        v_recipient := new.requester_id;
        select s.creator_id into v_actor
        from public.live_sessions s
        where s.id = new.session_id;
        v_type := case when new.status = 'approved'
          then 'live_guest_request_approved' else 'live_guest_request_declined' end;
        v_message := case when new.status = 'approved'
          then 'Your request to join a TikNation LIVE was approved.'
          else 'Your request to join a TikNation LIVE was declined.' end;
      end if;
    end if;
  elsif tg_table_name = 'tiknation_group_members' then
    select g.owner_id, g.name into v_owner, v_group_name
    from public.tiknation_community_groups g
    where g.id = new.group_id;
    if (tg_op = 'INSERT' or (tg_op = 'UPDATE' and old.status <> 'pending' and new.status = 'pending'))
      and new.status = 'pending' then
      v_recipient := v_owner;
      v_actor := new.user_id;
      v_type := 'community_join_request';
      v_message := 'Someone requested to join your community: ' || coalesce(v_group_name, 'TikNation group') || '.';
    elsif tg_op = 'UPDATE' and old.status = 'pending'
      and new.status in ('active', 'removed') then
      v_recipient := new.user_id;
      v_actor := coalesce(auth.uid(), v_owner);
      if new.status = 'active' then
        v_type := 'community_join_approved';
        v_message := 'Your request to join ' || coalesce(v_group_name, 'a TikNation community') || ' was approved.';
      else
        v_type := 'community_join_declined';
        v_message := 'Your request to join ' || coalesce(v_group_name, 'a TikNation community') || ' was declined.';
      end if;
    end if;
  end if;

  if v_recipient is not null and v_actor is not null and v_recipient <> v_actor
     and v_message is not null
     and exists (
       select 1 from public.profiles p
       where p.id = v_recipient and p.deactivated_at is null
         and p.security_state = 'active'
     )
     and exists (
       select 1 from public.profiles p
       where p.id = v_actor and p.deactivated_at is null
         and p.security_state = 'active'
     )
     and not exists (
       select 1 from public.user_blocks b
       where (b.blocker_id = v_recipient and b.blocked_id = v_actor)
          or (b.blocker_id = v_actor and b.blocked_id = v_recipient)
     ) then
    insert into public.notifications (recipient_id, actor_id, type, message)
    values (v_recipient, v_actor, v_type, left(v_message, 300));
  end if;

  return new;
end;
$function$;
