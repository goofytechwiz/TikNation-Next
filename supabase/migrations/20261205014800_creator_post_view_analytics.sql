-- Privacy-safe creator post analytics.
-- Counts one signed-in viewer per published post per UTC day.
-- Viewer identities stay in the private schema; creators only receive aggregates.

create table if not exists private.creator_post_daily_views (
  post_id uuid not null references public.creator_posts(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  view_day date not null,
  recorded_at timestamptz not null default now(),
  constraint creator_post_daily_views_pkey primary key (post_id, viewer_id, view_day)
);
create index if not exists creator_post_daily_views_post_day_idx
  on private.creator_post_daily_views (post_id, view_day);
alter table private.creator_post_daily_views enable row level security;
revoke all on table private.creator_post_daily_views from public, anon, authenticated;

create or replace function public.tiknation_record_creator_post_view(p_post_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_viewer uuid := auth.uid();
  v_creator uuid;
  v_inserted integer := 0;
begin
  if v_viewer is null then
    raise exception 'Sign in to record a creator post view.';
  end if;
  if p_post_id is null then
    return false;
  end if;
  select p.user_id into v_creator
  from public.creator_posts p
  where p.id = p_post_id
    and p.status = 'published'
    and coalesce(p.moderation_hidden, false) = false
    and not exists (
      select 1 from public.profiles profile
      where profile.id = p.user_id and profile.deactivated_at is not null
    )
    and not private.is_blocked_with_user(p.user_id)
    and (
      not private.tiknation_is_private_account(p.user_id)
      or exists (
        select 1 from public.follows f
        where f.follower_id = v_viewer and f.following_id = p.user_id
      )
    );
  if not found or v_creator is null or v_creator = v_viewer then
    return false;
  end if;
  insert into private.creator_post_daily_views(post_id, viewer_id, view_day)
  values (p_post_id, v_viewer, (now() at time zone 'UTC')::date)
  on conflict (post_id, viewer_id, view_day) do nothing;
  get diagnostics v_inserted = row_count;
  return v_inserted = 1;
end;
$function$;
revoke all on function public.tiknation_record_creator_post_view(uuid) from public, anon;
grant execute on function public.tiknation_record_creator_post_view(uuid) to authenticated;

drop function if exists public.tiknation_creator_post_view_analytics(date, date);
create function public.tiknation_creator_post_view_analytics(
  p_from date default null,
  p_to date default current_date
)
returns table (
  post_id uuid,
  view_day date,
  daily_views bigint,
  post_unique_viewers bigint,
  audience_unique_viewers bigint
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_creator uuid := auth.uid();
begin
  if v_creator is null then
    raise exception 'Sign in to view creator analytics.';
  end if;
  if p_from is not null and p_to is not null and p_to < p_from then
    raise exception 'The analytics end date must not be before the start date.';
  end if;
  return query
  with scoped as (
    select e.post_id, e.viewer_id, e.view_day
    from private.creator_post_daily_views e
    join public.creator_posts p on p.id = e.post_id
    where p.user_id = v_creator
      and p.status = 'published'
      and coalesce(p.moderation_hidden, false) = false
      and (p_from is null or e.view_day >= p_from)
      and (p_to is null or e.view_day <= p_to)
  ),
  daily as (
    select s.post_id, s.view_day, count(*)::bigint as daily_views
    from scoped s
    group by s.post_id, s.view_day
  ),
  post_reach as (
    select s.post_id, count(distinct s.viewer_id)::bigint as post_unique_viewers
    from scoped s
    group by s.post_id
  ),
  audience as (
    select count(distinct s.viewer_id)::bigint as audience_unique_viewers
    from scoped s
  )
  select d.post_id, d.view_day, d.daily_views,
         r.post_unique_viewers, a.audience_unique_viewers
  from daily d
  join post_reach r on r.post_id = d.post_id
  cross join audience a
  order by d.view_day asc, d.post_id;
end;
$function$;

revoke all on function public.tiknation_creator_post_view_analytics(date, date) from public, anon;
grant execute on function public.tiknation_creator_post_view_analytics(date, date) to authenticated;
