drop policy if exists community_poll_options_create_admins on public.community_poll_options;
create policy community_poll_options_create_admins on public.community_poll_options for insert to authenticated
with check(exists(
 select 1 from public.community_polls p
 where p.id=poll_id and p.created_by=(select auth.uid())
 and (p.closes_at is null or p.closes_at>now())
 and not exists(select 1 from public.community_poll_votes v where v.poll_id=p.id)
 and private.tiknation_is_group_admin(p.group_id,(select auth.uid()))
));