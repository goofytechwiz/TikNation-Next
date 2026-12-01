create index if not exists community_poll_votes_user_idx on public.community_poll_votes(user_id);
create index if not exists community_polls_created_by_idx on public.community_polls(created_by);
create index if not exists creator_achievement_awards_code_idx on public.creator_achievement_awards(achievement_code);
create index if not exists group_conversation_messages_sender_idx on public.group_conversation_messages(sender_id);
create index if not exists group_conversation_participants_user_idx on public.group_conversation_participants(user_id);
create index if not exists group_conversations_created_by_idx on public.group_conversations(created_by);