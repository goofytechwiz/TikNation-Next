
create or replace function private.tiknation_creator_free_subscribers()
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
    end,
    case when private.tiknation_is_private_account(s.subscriber_id) then null else p.username end,
    case when private.tiknation_is_private_account(s.subscriber_id) then null else p.avatar_url end,
    s.created_at,
    private.tiknation_is_private_account(s.subscriber_id)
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

revoke all on function private.tiknation_creator_free_subscribers() from public, anon;
grant execute on function private.tiknation_creator_free_subscribers() to authenticated;

create or replace function public.tiknation_creator_free_subscribers()
returns table (
  subscriber_id uuid,
  display_name text,
  username text,
  avatar_url text,
  subscribed_at timestamptz,
  is_private boolean
)
language sql
stable
security invoker
set search_path = ''
as $function$
  select * from private.tiknation_creator_free_subscribers();
$function$;

revoke all on function public.tiknation_creator_free_subscribers() from public, anon;
grant execute on function public.tiknation_creator_free_subscribers() to authenticated;
