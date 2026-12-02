create or replace function public.tiknation_create_event(
  p_title text, p_description text, p_category text, p_starts_at timestamptz,
  p_ends_at timestamptz, p_format text, p_location_label text,
  p_group_id uuid default null, p_visibility text default 'public',
  p_event_type text default 'community'
) returns uuid
language sql
security definer
set search_path=''
as $function$
  select private.tiknation_create_event(p_title,p_description,p_category,p_starts_at,p_ends_at,p_format,p_location_label,p_group_id,p_visibility,p_event_type);
$function$;

revoke all on function private.tiknation_create_event(text,text,text,timestamptz,timestamptz,text,text,uuid,text,text) from public, anon, authenticated;
revoke all on function private.tiknation_create_event(text,text,text,timestamptz,timestamptz,text,text,uuid,text) from public, anon, authenticated;
revoke all on function public.tiknation_create_event(text,text,text,timestamptz,timestamptz,text,text,uuid,text,text) from public, anon;
grant execute on function public.tiknation_create_event(text,text,text,timestamptz,timestamptz,text,text,uuid,text,text) to authenticated;
