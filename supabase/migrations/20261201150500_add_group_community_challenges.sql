create table if not exists public.community_challenges(
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.tiknation_community_groups(id) on delete cascade,
 created_by uuid not null references auth.users(id) on delete cascade,
 title text not null check(char_length(trim(title)) between 3 and 100),
 description text not null default '' check(char_length(description)<=2000),
 starts_at timestamptz not null default now(),
 ends_at timestamptz not null,
 status text not null default 'active' check(status in ('active','cancelled','completed')),
 created_at timestamptz not null default now(),
 constraint community_challenges_dates check(ends_at>starts_at)
);
create index if not exists community_challenges_group_dates_idx on public.community_challenges(group_id,starts_at desc);
alter table public.community_challenges enable row level security;
revoke all on public.community_challenges from public,anon,authenticated;
grant select,insert,update on public.community_challenges to authenticated;
create policy community_challenges_member_read on public.community_challenges for select to authenticated using(
 exists(select 1 from public.tiknation_group_members gm where gm.group_id=community_challenges.group_id and gm.user_id=(select auth.uid()) and gm.status='active')
 or private.tiknation_is_group_admin(community_challenges.group_id,(select auth.uid()))
);
create policy community_challenges_admin_create on public.community_challenges for insert to authenticated with check(
 created_by=(select auth.uid()) and private.tiknation_is_group_admin(group_id,(select auth.uid()))
);
create policy community_challenges_admin_update on public.community_challenges for update to authenticated using(
 private.tiknation_is_group_admin(group_id,(select auth.uid()))
) with check(private.tiknation_is_group_admin(group_id,(select auth.uid())));
create table if not exists public.community_challenge_participants(
 challenge_id uuid not null references public.community_challenges(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 joined_at timestamptz not null default now(),
 primary key(challenge_id,user_id)
);
create index if not exists community_challenge_participants_user_idx on public.community_challenge_participants(user_id);
alter table public.community_challenge_participants enable row level security;
revoke all on public.community_challenge_participants from public,anon,authenticated;
grant select,insert,delete on public.community_challenge_participants to authenticated;
create policy community_challenge_participants_member_read on public.community_challenge_participants for select to authenticated using(
 exists(select 1 from public.community_challenges c join public.tiknation_group_members gm on gm.group_id=c.group_id where c.id=challenge_id and gm.user_id=(select auth.uid()) and gm.status='active')
 or user_id=(select auth.uid())
);
create policy community_challenge_participants_join on public.community_challenge_participants for insert to authenticated with check(
 user_id=(select auth.uid()) and exists(
 select 1 from public.community_challenges c join public.tiknation_group_members gm on gm.group_id=c.group_id
 where c.id=challenge_id and c.status='active' and c.ends_at>now() and gm.user_id=(select auth.uid()) and gm.status='active'
 )
);
create policy community_challenge_participants_leave on public.community_challenge_participants for delete to authenticated using(user_id=(select auth.uid()));