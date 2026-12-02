create table if not exists public.tiknation_seasonal_award_locks (
  season_key text primary key,
  locked_at timestamptz not null default now(),
  awards_saved integer not null default 0 check (awards_saved >= 0)
);
alter table public.tiknation_seasonal_award_locks enable row level security;
revoke all on public.tiknation_seasonal_award_locks from public, anon, authenticated;
grant all on public.tiknation_seasonal_award_locks to service_role;

create or replace function private.tiknation_run_seasonal_award_lock()
returns integer language plpgsql security definer set search_path=''
as $function$
declare
  v_season_key text := 'Q' || extract(quarter from (date_trunc('quarter', now()) - interval '3 months'))::integer ||
                       ' ' || extract(year from (date_trunc('quarter', now()) - interval '3 months'))::integer;
  v_count integer := 0;
begin
  if exists(select 1 from public.tiknation_seasonal_award_locks where season_key=v_season_key) then
    return 0;
  end if;
  perform private.tiknation_lock_completed_seasonal_awards();
  select count(*)::integer into v_count from public.tiknation_seasonal_awards where season_key=v_season_key;
  insert into public.tiknation_seasonal_award_locks(season_key,awards_saved)
  values(v_season_key,v_count)
  on conflict(season_key) do nothing;
  return v_count;
end;
$function$;
revoke all on function private.tiknation_run_seasonal_award_lock() from public, anon, authenticated;

do $schedule$
declare v_job bigint;
begin
  select jobid into v_job from cron.job where jobname='tiknation-seasonal-awards-lock' limit 1;
  if v_job is not null then perform cron.unschedule(v_job); end if;
  perform cron.schedule('tiknation-seasonal-awards-lock','*/15 * * * *','select private.tiknation_run_seasonal_award_lock();');
end;
$schedule$;
