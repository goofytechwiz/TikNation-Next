-- TikNation expansion: reposts, community polls, group conversations and earned creator milestones.
create table if not exists public.creator_post_reposts (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.creator_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id,user_id)
);
create index if not exists creator_post_reposts_user_created_idx on public.creator_post_reposts(user_id,created_at desc);
create index if not exists creator_post_reposts_post_idx on public.creator_post_reposts(post_id);
alter table public.creator_post_reposts enable row level security;
revoke all on public.creator_post_reposts from public,anon,authenticated;
grant select,insert,delete on public.creator_post_reposts to authenticated;
grant all on public.creator_post_reposts to service_role;
create policy creator_post_reposts_read_visible on public.creator_post_reposts for select to authenticated using (exists(select 1 from public.creator_posts p where p.id=post_id and p.status='published' and not p.moderation_hidden));
create policy creator_post_reposts_insert_self on public.creator_post_reposts for insert to authenticated with check (user_id=(select auth.uid()) and exists(select 1 from public.creator_posts p where p.id=post_id and p.status='published' and not p.moderation_hidden and p.user_id<>(select auth.uid())));
create policy creator_post_reposts_delete_self on public.creator_post_reposts for delete to authenticated using (user_id=(select auth.uid()));

create table if not exists public.community_polls (
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.tiknation_community_groups(id) on delete cascade,
 created_by uuid not null references auth.users(id) on delete cascade, question text not null check(char_length(trim(question)) between 5 and 240),
 closes_at timestamptz, created_at timestamptz not null default now()
);
create index if not exists community_polls_group_created_idx on public.community_polls(group_id,created_at desc);
create table if not exists public.community_poll_options (
 id uuid primary key default gen_random_uuid(), poll_id uuid not null references public.community_polls(id) on delete cascade,
 option_text text not null check(char_length(trim(option_text)) between 1 and 100), position smallint not null check(position between 1 and 6),
 unique(poll_id,position), unique(poll_id,option_text)
);
create table if not exists public.community_poll_votes (
 poll_id uuid not null references public.community_polls(id) on delete cascade, option_id uuid not null references public.community_poll_options(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now(), primary key(poll_id,user_id)
);
create index if not exists community_poll_votes_option_idx on public.community_poll_votes(option_id);
alter table public.community_polls enable row level security;
alter table public.community_poll_options enable row level security;
alter table public.community_poll_votes enable row level security;
revoke all on public.community_polls,public.community_poll_options,public.community_poll_votes from public,anon,authenticated;
grant select,insert on public.community_polls to authenticated; grant select,insert on public.community_poll_options to authenticated;
grant select,insert on public.community_poll_votes to authenticated;
grant all on public.community_polls,public.community_poll_options,public.community_poll_votes to service_role;
create policy community_polls_read_members on public.community_polls for select to authenticated using(private.tiknation_is_group_member(group_id,(select auth.uid())) or exists(select 1 from public.tiknation_community_groups g where g.id=group_id and g.owner_id=(select auth.uid())));
create policy community_polls_create_admins on public.community_polls for insert to authenticated with check(created_by=(select auth.uid()) and private.tiknation_is_group_admin(group_id,(select auth.uid())));
create policy community_poll_options_read_members on public.community_poll_options for select to authenticated using(exists(select 1 from public.community_polls p where p.id=poll_id and (private.tiknation_is_group_member(p.group_id,(select auth.uid())) or exists(select 1 from public.tiknation_community_groups g where g.id=p.group_id and g.owner_id=(select auth.uid())))));
create policy community_poll_options_create_admins on public.community_poll_options for insert to authenticated with check(exists(select 1 from public.community_polls p where p.id=poll_id and p.created_by=(select auth.uid()) and private.tiknation_is_group_admin(p.group_id,(select auth.uid()))));
create policy community_poll_votes_read_members on public.community_poll_votes for select to authenticated using(exists(select 1 from public.community_polls p where p.id=poll_id and (private.tiknation_is_group_member(p.group_id,(select auth.uid())) or exists(select 1 from public.tiknation_community_groups g where g.id=p.group_id and g.owner_id=(select auth.uid())))));
create policy community_poll_votes_insert_self on public.community_poll_votes for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.community_polls p join public.community_poll_options o on o.poll_id=p.id where p.id=poll_id and o.id=option_id and (p.closes_at is null or p.closes_at>now()) and (private.tiknation_is_group_member(p.group_id,(select auth.uid())) or exists(select 1 from public.tiknation_community_groups g where g.id=p.group_id and g.owner_id=(select auth.uid())))));

create table if not exists public.group_conversations (
 id uuid primary key default gen_random_uuid(), created_by uuid not null references auth.users(id) on delete cascade,
 title text not null check(char_length(trim(title)) between 2 and 80), created_at timestamptz not null default now()
);
create table if not exists public.group_conversation_participants (
 conversation_id uuid not null references public.group_conversations(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade,
 joined_at timestamptz not null default now(), primary key(conversation_id,user_id)
);
create table if not exists public.group_conversation_messages (
 id uuid primary key default gen_random_uuid(), conversation_id uuid not null references public.group_conversations(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade, body text not null check(char_length(trim(body)) between 1 and 4000),
 created_at timestamptz not null default now()
);
create index if not exists group_conversation_messages_timeline_idx on public.group_conversation_messages(conversation_id,created_at desc);
alter table public.group_conversations enable row level security; alter table public.group_conversation_participants enable row level security; alter table public.group_conversation_messages enable row level security;
revoke all on public.group_conversations,public.group_conversation_participants,public.group_conversation_messages from public,anon,authenticated;
grant select on public.group_conversations,public.group_conversation_participants,public.group_conversation_messages to authenticated;
grant insert on public.group_conversation_messages to authenticated; grant all on public.group_conversations,public.group_conversation_participants,public.group_conversation_messages to service_role;
create or replace function private.is_group_conversation_participant(p_conversation_id uuid) returns boolean language sql stable security definer set search_path='' as $function$ select exists(select 1 from public.group_conversation_participants p where p.conversation_id=p_conversation_id and p.user_id=auth.uid()); $function$;
revoke all on function private.is_group_conversation_participant(uuid) from public,anon; grant execute on function private.is_group_conversation_participant(uuid) to authenticated;
create policy group_conversations_read_participants on public.group_conversations for select to authenticated using(private.is_group_conversation_participant(id));
create policy group_conversation_participants_read_self on public.group_conversation_participants for select to authenticated using(private.is_group_conversation_participant(conversation_id));
create policy group_conversation_messages_read_participants on public.group_conversation_messages for select to authenticated using(private.is_group_conversation_participant(conversation_id));
create policy group_conversation_messages_insert_participants on public.group_conversation_messages for insert to authenticated with check(sender_id=(select auth.uid()) and private.is_group_conversation_participant(conversation_id) and not exists(select 1 from public.group_conversation_participants p where p.conversation_id=conversation_id and p.user_id<>(select auth.uid()) and private.is_blocked_with_user(p.user_id)));
create or replace function public.tiknation_create_group_conversation(p_title text,p_participant_ids uuid[]) returns uuid language plpgsql security definer set search_path='' as $function$
declare v_actor uuid:=auth.uid(); v_id uuid; v_ids uuid[]; v_target uuid;
begin
 if v_actor is null then raise exception 'Sign in first.' using errcode='42501'; end if;
 if char_length(trim(coalesce(p_title,''))) not between 2 and 80 then raise exception 'Enter a group name between 2 and 80 characters.'; end if;
 if coalesce(array_length(p_participant_ids,1),0)>24 then raise exception 'Group conversations support up to 25 people including you.'; end if;
 select array_agg(distinct x) into v_ids from unnest(coalesce(p_participant_ids,'{}'::uuid[])||array[v_actor]) x;
 foreach v_target in array v_ids loop
  if v_target<>v_actor and (private.is_blocked_with_user(v_target) or not private.tiknation_can_receive_message(v_target)) then raise exception 'One of the selected people cannot currently receive a group invitation.' using errcode='42501'; end if;
 end loop;
 insert into public.group_conversations(created_by,title) values(v_actor,trim(p_title)) returning id into v_id;
 insert into public.group_conversation_participants(conversation_id,user_id) select v_id,x from unnest(v_ids) x;
 return v_id;
end; $function$;
revoke all on function public.tiknation_create_group_conversation(text,uuid[]) from public,anon; grant execute on function public.tiknation_create_group_conversation(text,uuid[]) to authenticated;

create table if not exists public.creator_achievement_definitions (
 code text primary key,title text not null,description text not null,icon text not null,threshold integer not null check(threshold>0),created_at timestamptz not null default now()
);
insert into public.creator_achievement_definitions(code,title,description,icon,threshold) values
('first_creation','First Creation','Published your first creation.','✦',1),('five_creations','Creative Spark','Published five creations.','🎨',5),
('twenty_five_creations','Creator Momentum','Published twenty-five creations.','🚀',25),('hundred_creations','Community Builder','Published one hundred creations.','🏆',100)
on conflict(code) do nothing;
create table if not exists public.creator_achievement_awards (
 user_id uuid not null references auth.users(id) on delete cascade,achievement_code text not null references public.creator_achievement_definitions(code) on delete restrict,
 earned_at timestamptz not null default now(),primary key(user_id,achievement_code)
);
alter table public.creator_achievement_definitions enable row level security; alter table public.creator_achievement_awards enable row level security;
revoke all on public.creator_achievement_definitions,public.creator_achievement_awards from public,anon,authenticated;
grant select on public.creator_achievement_definitions,public.creator_achievement_awards to authenticated; grant all on public.creator_achievement_definitions,public.creator_achievement_awards to service_role;
create policy creator_achievement_definitions_read on public.creator_achievement_definitions for select to authenticated using(true);
create policy creator_achievement_awards_read_self on public.creator_achievement_awards for select to authenticated using(user_id=(select auth.uid()));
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