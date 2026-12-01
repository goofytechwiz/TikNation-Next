create or replace function public.tiknation_create_group_conversation(p_title text,p_participant_ids uuid[])
returns uuid language plpgsql security definer set search_path=''
as $function$
declare v_actor uuid:=auth.uid(); v_id uuid; v_ids uuid[]; v_target uuid;
begin
 if v_actor is null then raise exception 'Sign in first.' using errcode='42501'; end if;
 if char_length(trim(coalesce(p_title,''))) not between 2 and 80 then raise exception 'Enter a group name between 2 and 80 characters.'; end if;
 if coalesce(array_length(p_participant_ids,1),0)<1 then raise exception 'Invite at least one other person to start a group conversation.'; end if;
 if array_length(p_participant_ids,1)>24 then raise exception 'Group conversations support up to 25 people including you.'; end if;
 select array_agg(distinct x) into v_ids from unnest(p_participant_ids||array[v_actor]) x;
 if cardinality(v_ids)<2 then raise exception 'Invite at least one other person to start a group conversation.'; end if;
 foreach v_target in array v_ids loop
  if v_target<>v_actor and (private.is_blocked_with_user(v_target) or not private.tiknation_can_receive_message(v_target)) then
   raise exception 'One of the selected people cannot currently receive a group invitation.' using errcode='42501';
  end if;
 end loop;
 insert into public.group_conversations(created_by,title) values(v_actor,trim(p_title)) returning id into v_id;
 insert into public.group_conversation_participants(conversation_id,user_id) select v_id,x from unnest(v_ids) x;
 return v_id;
end;
$function$;
revoke all on function public.tiknation_create_group_conversation(text,uuid[]) from public,anon;
grant execute on function public.tiknation_create_group_conversation(text,uuid[]) to authenticated;