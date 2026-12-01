drop policy if exists community_challenge_participants_join on public.community_challenge_participants;
create policy community_challenge_participants_join
on public.community_challenge_participants
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.community_challenges c
    join public.tiknation_group_members gm on gm.group_id = c.group_id
    where c.id = community_challenge_participants.challenge_id
      and c.status = 'active'
      and c.starts_at <= now()
      and c.ends_at > now()
      and gm.user_id = (select auth.uid())
      and gm.status = 'active'
  )
);
