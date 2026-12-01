
-- Creator-side subscriber dashboard and automatic free-subscription update alerts.
-- All subscriber identity is filtered through account privacy and block relationships.

create or replace function public.tiknation_creator_free_subscribers()
returns table (
  subscriber_id uuid,
  display_name text,
  username text,
  avatar_url text,
  subscribed_at timestamptz,
  is_private boolean
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_creator_id uuid := auth.uid();
begin
  if v_creator_id is null then
    raise exception 'Authentication required';
  end if;

  return query
  select
    s.subscriber_id,
    case
      when private.tiknation_is_private_account(s.subscriber_id) then 'Private subscriber'
      else coalesce(nullif(btrim(p.display_name), ''), nullif(btrim(p.username), ''), 'TikNation member')
    end as display_name,
    case when private.tiknation_is_private_account(s.subscriber_id) then null else p.username end as username,
    case when private.tiknation_is_private_account(s.subscriber_id) then null else p.avatar_url end as avatar_url,
    s.created_at as subscribed_at,
    private.tiknation_is_private_account(s.subscriber_id) as is_private
  from public.creator_subscriptions s
  left join public.profiles p on p.id = s.subscriber_id
  where s.creator_id = v_creator_id
    and s.is_active = true
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = v_creator_id and b.blocked_id = s.subscriber_id)
         or (b.blocker_id = s.subscriber_id and b.blocked_id = v_creator_id)
    )
  order by s.created_at desc
  limit 200;
end;
$function$;

revoke all on function public.tiknation_creator_free_subscribers() from public, anon;
grant execute on function public.tiknation_creator_free_subscribers() to authenticated;

create or replace function private.tiknation_notify_free_creator_subscribers()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_title text;
begin
  if new.status is distinct from 'published' or coalesce(new.moderation_hidden, false) then
    return new;
  end if;

  if tg_op = 'UPDATE'
     and old.status = 'published'
     and not coalesce(old.moderation_hidden, false) then
    return new;
  end if;

  if new.user_id is null then
    return new;
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = new.user_id
      and p.deactivated_at is null
      and p.security_state = 'active'
  ) or private.tiknation_is_private_account(new.user_id) then
    return new;
  end if;

  v_title := left(coalesce(nullif(btrim(new.title), ''), 'a new post'), 180);

  insert into public.notifications (recipient_id, actor_id, type, message)
  select
    s.subscriber_id,
    new.user_id,
    'creator_update',
    'A creator you subscribe to shared ' || v_title || '.'
  from public.creator_subscriptions s
  join public.profiles subscriber_profile
    on subscriber_profile.id = s.subscriber_id
  left join public.creator_subscription_preferences pref
    on pref.subscriber_id = s.subscriber_id
   and pref.creator_id = s.creator_id
  where s.creator_id = new.user_id
    and s.is_active = true
    and coalesce(pref.notify_creator_updates, true) = true
    and subscriber_profile.deactivated_at is null
    and subscriber_profile.security_state = 'active'
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = new.user_id and b.blocked_id = s.subscriber_id)
         or (b.blocker_id = s.subscriber_id and b.blocked_id = new.user_id)
    );

  return new;
end;
$function$;

revoke all on function private.tiknation_notify_free_creator_subscribers() from public, anon, authenticated;

drop trigger if exists tiknation_notify_free_creator_subscribers on public.creator_posts;
create trigger tiknation_notify_free_creator_subscribers
after insert or update of status, moderation_hidden
on public.creator_posts
for each row
execute function private.tiknation_notify_free_creator_subscribers();
