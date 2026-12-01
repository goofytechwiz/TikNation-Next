drop policy if exists group_conversation_messages_insert_participants on public.group_conversation_messages;
create policy group_conversation_messages_insert_participants on public.group_conversation_messages for insert to authenticated
with check(sender_id=(select auth.uid()) and private.is_group_conversation_participant(group_conversation_messages.conversation_id)
and not exists(select 1 from public.group_conversation_participants p where p.conversation_id=group_conversation_messages.conversation_id and p.user_id<>(select auth.uid()) and private.is_blocked_with_user(p.user_id)));
insert into public.creator_achievement_awards(user_id,achievement_code)
select p.user_id,d.code
from public.creator_posts p
join public.creator_achievement_definitions d on d.threshold <= (
 select count(*) from public.creator_posts p2 where p2.user_id=p.user_id and p2.status='published' and not p2.moderation_hidden
)
where p.status='published' and not p.moderation_hidden
group by p.user_id,d.code
on conflict(user_id,achievement_code) do nothing;