create or replace function private.is_group_conversation_participant(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path=''
as $function$ select exists(select 1 from public.group_conversation_participants p where p.conversation_id=p_conversation_id and p.user_id=auth.uid()); $function$;
revoke all on function private.is_group_conversation_participant(uuid) from public,anon;
grant execute on function private.is_group_conversation_participant(uuid) to authenticated;
drop policy if exists group_conversations_read_participants on public.group_conversations;
create policy group_conversations_read_participants on public.group_conversations for select to authenticated using(private.is_group_conversation_participant(id));
drop policy if exists group_conversation_participants_read_self on public.group_conversation_participants;
create policy group_conversation_participants_read_self on public.group_conversation_participants for select to authenticated using(private.is_group_conversation_participant(conversation_id));
drop policy if exists group_conversation_messages_read_participants on public.group_conversation_messages;
create policy group_conversation_messages_read_participants on public.group_conversation_messages for select to authenticated using(private.is_group_conversation_participant(conversation_id));
drop policy if exists group_conversation_messages_insert_participants on public.group_conversation_messages;
create policy group_conversation_messages_insert_participants on public.group_conversation_messages for insert to authenticated with check(sender_id=(select auth.uid()) and private.is_group_conversation_participant(conversation_id) and not exists(select 1 from public.group_conversation_participants p where p.conversation_id=conversation_id and p.user_id<>(select auth.uid()) and private.is_blocked_with_user(p.user_id)));
create or replace function private.award_creator_post_milestones() returns trigger language plpgsql security definer set search_path='' as $function$
declare v_user uuid; v_count integer;
begin
 v_user:=case when tg_op='DELETE' then old.user_id else new.user_id end;
 if v_user is not null then
  select count(*) into v_count from public.creator_posts p where p.user_id=v_user and p.status='published' and not p.moderation_hidden;
  insert into public.creator_achievement_awards(user_id,achievement_code) select v_user,d.code from public.creator_achievement_definitions d where d.threshold<=v_count on conflict(user_id,achievement_code) do nothing;
 end if;
 if tg_op='DELETE' then return old; else return new; end if;
end; $function$;
drop trigger if exists creator_posts_award_milestones on public.creator_posts;
drop trigger if exists creator_posts_award_milestones_insert on public.creator_posts;
drop trigger if exists creator_posts_award_milestones_update on public.creator_posts;
drop trigger if exists creator_posts_award_milestones_delete on public.creator_posts;
create trigger creator_posts_award_milestones_insert after insert on public.creator_posts for each row execute function private.award_creator_post_milestones();
create trigger creator_posts_award_milestones_update after update of status,moderation_hidden on public.creator_posts for each row execute function private.award_creator_post_milestones();
create trigger creator_posts_award_milestones_delete after delete on public.creator_posts for each row execute function private.award_creator_post_milestones();