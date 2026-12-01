create or replace function private.notify_creator_achievement_award()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare v_title text;
begin
 select title into v_title from public.creator_achievement_definitions where code=new.achievement_code;
 insert into public.notifications(recipient_id,actor_id,type,message)
 values(new.user_id,null,'creator_achievement','You earned the “'||coalesce(v_title,'Creator achievement')||'” milestone.');
 return new;
end;
$function$;
drop trigger if exists creator_achievement_award_notification on public.creator_achievement_awards;
create trigger creator_achievement_award_notification after insert on public.creator_achievement_awards
for each row execute function private.notify_creator_achievement_award();

create or replace function private.notify_group_conversation_message()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare v_title text;
begin
 select title into v_title from public.group_conversations where id=new.conversation_id;
 insert into public.notifications(recipient_id,actor_id,type,message)
 select p.user_id,new.sender_id,'group_message','New message in “'||coalesce(v_title,'group conversation')||'”.'
 from public.group_conversation_participants p
 where p.conversation_id=new.conversation_id and p.user_id<>new.sender_id;
 return new;
end;
$function$;
drop trigger if exists group_conversation_message_notifications on public.group_conversation_messages;
create trigger group_conversation_message_notifications after insert on public.group_conversation_messages
for each row execute function private.notify_group_conversation_message();