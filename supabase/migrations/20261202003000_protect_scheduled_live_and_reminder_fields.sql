revoke all on public.tiknation_seasonal_awards from public, anon, authenticated;
grant all on public.tiknation_seasonal_awards to service_role;

create or replace function private.tiknation_prevent_event_type_change()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
  if auth.uid() is not null and new.event_type is distinct from old.event_type then
    raise exception 'An event type cannot be changed after creation.';
  end if;
  return new;
end;
$function$;
revoke all on function private.tiknation_prevent_event_type_change() from public, anon, authenticated;
drop trigger if exists tiknation_prevent_event_type_change on public.tiknation_community_events;
create trigger tiknation_prevent_event_type_change
before update on public.tiknation_community_events
for each row execute function private.tiknation_prevent_event_type_change();

create or replace function private.tiknation_prevent_reminder_flag_change()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
  if auth.uid() is not null and new.reminder_sent_at is distinct from old.reminder_sent_at then
    raise exception 'Reminder delivery is managed by TikNation.';
  end if;
  return new;
end;
$function$;
revoke all on function private.tiknation_prevent_reminder_flag_change() from public, anon, authenticated;
drop trigger if exists tiknation_prevent_reminder_flag_change on public.tiknation_event_attendees;
create trigger tiknation_prevent_reminder_flag_change
before update on public.tiknation_event_attendees
for each row execute function private.tiknation_prevent_reminder_flag_change();
