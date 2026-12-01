create or replace function public.tiknation_my_saved_live()
returns table(session_id uuid,title text,status text,started_at timestamptz,ended_at timestamptz,creator_id uuid,creator_username text)
language plpgsql
security definer
set search_path=''
as $function$
declare v_user uuid:=auth.uid();
begin
 if v_user is null then raise exception 'Sign in to view saved LIVE broadcasts.' using errcode='42501'; end if;
 return query
 select s.id,s.title,s.status,s.started_at,s.ended_at,s.creator_id,coalesce(pr.username,'Creator')
 from public.live_bookmarks b
 join public.live_sessions s on s.id=b.session_id
 left join public.profiles pr on pr.id=s.creator_id
 where b.user_id=v_user
 order by b.created_at desc
 limit 100;
end;
$function$;
revoke all on function public.tiknation_my_saved_live() from public,anon;
grant execute on function public.tiknation_my_saved_live() to authenticated;