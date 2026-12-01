
-- Optional LIVE alerts for free subscribers who explicitly enabled them.
create or replace function private.tiknation_notify_free_subscribers_live()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_title text;
begin
  if new.status is distinct from 'live' then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.status = 'live' then
    return new;
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = new.creator_id
      and p.deactivated_at is null
      and p.security_state = 'active'
  ) or private.tiknation_is_private_account(new.creator_id) then
    return new;
  end if;

  v_title := left(coalesce(nullif(btrim(new.title), ''), 'a LIVE broadcast'), 160);

  insert into public.notifications (recipient_id, actor_id, type, message)
  select
    s.subscriber_id,
    new.creator_id,
    'creator_live',
    'A creator you subscribe to is LIVE: ' || v_title || '.'
  from public.creator_subscriptions s
  join public.creator_subscription_preferences pref
    on pref.subscriber_id = s.subscriber_id
   and pref.creator_id = s.creator_id
  join public.profiles subscriber_profile
    on subscriber_profile.id = s.subscriber_id
  where s.creator_id = new.creator_id
    and s.is_active = true
    and pref.notify_live = true
    and subscriber_profile.deactivated_at is null
    and subscriber_profile.security_state = 'active'
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = new.creator_id and b.blocked_id = s.subscriber_id)
         or (b.blocker_id = s.subscriber_id and b.blocked_id = new.creator_id)
    );

  return new;
end;
$function$;

revoke all on function private.tiknation_notify_free_subscribers_live() from public, anon, authenticated;

drop trigger if exists tiknation_notify_free_subscribers_live on public.live_sessions;
create trigger tiknation_notify_free_subscribers_live
after insert or update of status
on public.live_sessions
for each row
execute function private.tiknation_notify_free_subscribers_live();
