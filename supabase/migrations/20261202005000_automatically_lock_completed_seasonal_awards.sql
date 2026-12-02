create or replace function private.tiknation_lock_completed_seasonal_awards()
returns integer
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_end timestamptz := date_trunc('quarter', now());
  v_start timestamptz := date_trunc('quarter', now()) - interval '3 months';
  v_rising_start timestamptz := date_trunc('quarter', now()) - interval '30 days';
  v_season_key text := 'Q' || extract(quarter from (date_trunc('quarter', now()) - interval '3 months'))::integer ||
                       ' ' || extract(year from (date_trunc('quarter', now()) - interval '3 months'))::integer;
  v_count integer := 0;
begin
  with active_profiles as (
    select p.id, p.created_at from public.profiles p
     where p.deactivated_at is null and p.security_state='active'
  ),
  public_profiles as (
    select p.id,p.username,p.display_name,p.avatar_url
      from public.profiles p
      left join public.tiknation_privacy_settings s on s.user_id=p.id
     where p.deactivated_at is null and p.security_state='active'
       and coalesce(s.private_account,false)=false and coalesce(s.activity_visible,true)=true
  ),
  posts as (
    select p.user_id creator_id,count(*)::integer posts,
           count(*) filter(where p.created_at>=v_rising_start)::integer recent_posts
      from public.creator_posts p join public_profiles pp on pp.id=p.user_id
     where p.status='published' and p.moderation_hidden=false
       and p.created_at>=v_start and p.created_at<v_end
     group by p.user_id
  ),
  likes as (
    select p.user_id creator_id,count(*)::integer likes,
           count(*) filter(where l.created_at>=v_rising_start)::integer recent_likes
      from (
        select distinct on (x.post_id,x.user_id) x.post_id,x.user_id,x.created_at
          from public.post_likes x
          join active_profiles ap on ap.id=x.user_id and ap.created_at<=x.created_at-interval '7 days'
         where x.created_at>=v_start and x.created_at<v_end
         order by x.post_id,x.user_id,x.created_at
      ) l
      join public.creator_posts p on p.id=l.post_id join public_profiles pp on pp.id=p.user_id
     where p.status='published' and p.moderation_hidden=false and l.user_id<>p.user_id
       and not exists (select 1 from public.user_blocks b
        where (b.blocker_id=p.user_id and b.blocked_id=l.user_id) or (b.blocker_id=l.user_id and b.blocked_id=p.user_id))
     group by p.user_id
  ),
  comments as (
    select p.user_id creator_id,count(*)::integer comments,
           count(*) filter(where c.created_at>=v_rising_start)::integer recent_comments
      from (
        select distinct on (x.post_id,x.user_id) x.post_id,x.user_id,x.created_at
          from public.post_comments x
          join active_profiles ap on ap.id=x.user_id and ap.created_at<=x.created_at-interval '7 days'
         where x.moderation_hidden=false and x.created_at>=v_start and x.created_at<v_end
         order by x.post_id,x.user_id,x.created_at
      ) c
      join public.creator_posts p on p.id=c.post_id join public_profiles pp on pp.id=p.user_id
     where p.status='published' and p.moderation_hidden=false and c.user_id<>p.user_id
       and not exists (select 1 from public.user_blocks b
        where (b.blocker_id=p.user_id and b.blocked_id=c.user_id) or (b.blocker_id=c.user_id and b.blocked_id=p.user_id))
     group by p.user_id
  ),
  reposts as (
    select p.user_id creator_id,count(*)::integer reposts,
           count(*) filter(where r.created_at>=v_rising_start)::integer recent_reposts
      from (
        select distinct on (x.post_id,x.user_id) x.post_id,x.user_id,x.created_at
          from public.creator_post_reposts x
          join active_profiles ap on ap.id=x.user_id and ap.created_at<=x.created_at-interval '7 days'
         where x.created_at>=v_start and x.created_at<v_end
         order by x.post_id,x.user_id,x.created_at
      ) r
      join public.creator_posts p on p.id=r.post_id join public_profiles pp on pp.id=p.user_id
     where p.status='published' and p.moderation_hidden=false and r.user_id<>p.user_id
       and not exists (select 1 from public.user_blocks b
        where (b.blocker_id=p.user_id and b.blocked_id=r.user_id) or (b.blocker_id=r.user_id and b.blocked_id=p.user_id))
     group by p.user_id
  ),
  scores as (
    select pp.id,pp.username,pp.display_name,pp.avatar_url,
      coalesce(po.posts,0) posts,coalesce(l.likes,0) likes,
      coalesce(c.comments,0) comments,coalesce(r.reposts,0) reposts,
      coalesce(po.recent_posts,0) recent_posts,coalesce(l.recent_likes,0) recent_likes,
      coalesce(c.recent_comments,0) recent_comments,coalesce(r.recent_reposts,0) recent_reposts,
      coalesce(po.posts,0)*10+coalesce(l.likes,0)*2+coalesce(c.comments,0)*3+coalesce(r.reposts,0)*4 mvp_score,
      coalesce(po.recent_posts,0)*10+coalesce(l.recent_likes,0)*2+coalesce(c.recent_comments,0)*3+coalesce(r.recent_reposts,0)*4 rising_score,
      coalesce(c.comments,0) community_score
    from public_profiles pp left join posts po on po.creator_id=pp.id
      left join likes l on l.creator_id=pp.id left join comments c on c.creator_id=pp.id
      left join reposts r on r.creator_id=pp.id
  ),
  winners as (
    (select 'season-mvp'::text award_key,id winner_user_id,coalesce(username,'creator') winner_username,
      coalesce(display_name,username,'TikNation creator') winner_display_name,avatar_url winner_avatar_url,
      mvp_score score,jsonb_build_object('posts',posts,'likes',likes,'comments',comments,'reposts',reposts) metrics
      from scores where mvp_score>0 order by mvp_score desc,id asc limit 1)
    union all
    (select 'rising-star'::text award_key,id winner_user_id,coalesce(username,'creator') winner_username,
      coalesce(display_name,username,'TikNation creator') winner_display_name,avatar_url winner_avatar_url,
      rising_score score,jsonb_build_object('posts',recent_posts,'likes',recent_likes,'comments',recent_comments,'reposts',recent_reposts) metrics
      from scores where rising_score>0 order by rising_score desc,id asc limit 1)
    union all
    (select 'community-champion'::text award_key,id winner_user_id,coalesce(username,'creator') winner_username,
      coalesce(display_name,username,'TikNation creator') winner_display_name,avatar_url winner_avatar_url,
      community_score score,jsonb_build_object('comments',comments) metrics
      from scores where community_score>0 order by community_score desc,id asc limit 1)
  ),
  inserted as (
    insert into public.tiknation_seasonal_awards(
      season_key,award_key,winner_user_id,winner_username,winner_display_name,winner_avatar_url,score,metrics
    )
    select v_season_key,award_key,winner_user_id,winner_username,winner_display_name,winner_avatar_url,score,metrics from winners
    on conflict (season_key,award_key) do nothing returning id
  )
  select count(*) into v_count from inserted;
  return v_count;
end;
$function$;
revoke all on function private.tiknation_lock_completed_seasonal_awards() from public, anon, authenticated;

do $schedule$
declare v_job bigint;
begin
  select jobid into v_job from cron.job where jobname='tiknation-seasonal-awards-lock' limit 1;
  if v_job is not null then perform cron.unschedule(v_job); end if;
  perform cron.schedule('tiknation-seasonal-awards-lock','*/15 * * * *','select private.tiknation_lock_completed_seasonal_awards();');
end;
$schedule$;
