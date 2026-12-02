create or replace function private.tiknation_create_event(
  p_title text, p_description text, p_category text, p_starts_at timestamptz,
  p_ends_at timestamptz, p_format text, p_location_label text,
  p_group_id uuid default null, p_visibility text default 'public',
  p_event_type text default 'community'
) returns uuid language plpgsql security definer set search_path=''
as $function$
declare v_user uuid:=auth.uid(); v_event uuid;
begin
  if v_user is null then raise exception 'Sign in to create an event.'; end if;
  if char_length(trim(coalesce(p_title,''))) not between 3 and 90 then raise exception 'Event titles must be 3 to 90 characters.'; end if;
  if char_length(coalesce(p_description,''))>1000 then raise exception 'Event description is too long.'; end if;
  if p_starts_at is null or p_starts_at<now()-interval '5 minutes' or p_starts_at>now()+interval '1 year' then raise exception 'Choose a start time within the next year.'; end if;
  if p_ends_at is not null and p_ends_at<=p_starts_at then raise exception 'The end time must be after the start time.'; end if;
  if coalesce(p_category,'general') not in ('general','art','music','ideas','gaming','technology') then raise exception 'Choose a valid event category.'; end if;
  if coalesce(p_format,'online') not in ('online','in_person') then raise exception 'Choose online or in-person.'; end if;
  if coalesce(p_visibility,'public') not in ('public','group') then raise exception 'Choose a valid event visibility.'; end if;
  if coalesce(p_event_type,'community') not in ('community','live') then raise exception 'Choose a valid event type.'; end if;
  if p_event_type='live' and coalesce(p_format,'online')<>'online' then raise exception 'Scheduled LIVE events must be online.'; end if;
  if p_event_type='live' and not exists(select 1 from public.live_creator_access a where a.creator_id=v_user and a.status='approved') then
    raise exception 'Scheduled LIVE is available to approved LIVE creators only.';
  end if;
  if p_event_type='live' and not exists(select 1 from public.tiknation_age_assurance a where a.user_id=v_user and a.date_of_birth <= (current_date - interval '18 years')::date) then
    raise exception 'Scheduled LIVE is available to creators aged 18 or older only.';
  end if;
  if p_group_id is not null and not private.tiknation_is_group_admin(p_group_id,v_user) then raise exception 'Only a group owner or admin can create a group event.'; end if;
  if p_visibility='group' and p_group_id is null then raise exception 'Choose a group for a group-only event.'; end if;
  insert into public.tiknation_community_events(host_id,group_id,title,description,category,starts_at,ends_at,format,location_label,visibility,event_type)
  values(v_user,p_group_id,trim(p_title),coalesce(p_description,''),coalesce(p_category,'general'),p_starts_at,p_ends_at,coalesce(p_format,'online'),coalesce(p_location_label,''),coalesce(p_visibility,'public'),coalesce(p_event_type,'community'))
  returning id into v_event;
  insert into public.tiknation_event_attendees(event_id,user_id,response) values(v_event,v_user,'going');
  return v_event;
end $function$;
