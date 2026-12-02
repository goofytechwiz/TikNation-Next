create extension if not exists pg_cron with schema pg_catalog;

alter table public.tiknation_event_attendees
  add column if not exists reminder_sent_at timestamptz;

create index if not exists tiknation_event_attendees_reminder_idx
  on public.tiknation_event_attendees(event_id, response, reminder_sent_at);

create or replace function private.tiknation_send_event_reminders()
returns integer
language plpgsql
security definer
set search_path=''
as $function$
declare v_count integer := 0;
begin
  with due as (
    update public.tiknation_event_attendees a
       set reminder_sent_at = now()
      from public.tiknation_community_events e
     where a.event_id = e.id
       and e.status = 'scheduled'
       and e.starts_at > now() + interval '23 hours 50 minutes'
       and e.starts_at <= now() + interval '24 hours'
       and a.response in ('going','interested')
       and a.user_id <> e.host_id
       and a.reminder_sent_at is null
     returning a.user_id, e.title, e.starts_at
  ), delivered as (
    insert into public.notifications(recipient_id,actor_id,type,message)
    select user_id, null, 'event_reminder',
      'Reminder: "' || left(title, 90) || '" starts in about 24 hours (' ||
      to_char(starts_at at time zone 'UTC','Mon DD, YYYY HH24:MI') || ' UTC).'
    from due
    returning id
  )
  select count(*) into v_count from delivered;
  return v_count;
end;
$function$;

revoke all on function private.tiknation_send_event_reminders() from public, anon, authenticated;

do $schedule$
declare v_job bigint;
begin
  select jobid into v_job from cron.job where jobname='tiknation-event-reminders' limit 1;
  if v_job is not null then perform cron.unschedule(v_job); end if;
  perform cron.schedule('tiknation-event-reminders','*/10 * * * *','select private.tiknation_send_event_reminders();');
end;
$schedule$;
