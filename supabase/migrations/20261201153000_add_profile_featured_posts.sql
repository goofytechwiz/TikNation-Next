create table if not exists public.profile_featured_posts (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.creator_posts(id) on delete cascade,
  position smallint not null check (position between 1 and 3),
  created_at timestamptz not null default now(),
  primary key (user_id, position),
  unique (user_id, post_id)
);
alter table public.profile_featured_posts enable row level security;
revoke all on public.profile_featured_posts from anon, authenticated;
grant select, insert, update, delete on public.profile_featured_posts to authenticated;
drop policy if exists profile_featured_posts_read_visible on public.profile_featured_posts;
create policy profile_featured_posts_read_visible on public.profile_featured_posts
for select to authenticated
using (
  user_id = (select auth.uid())
  or (
    exists (
      select 1 from public.profiles p
      where p.id = profile_featured_posts.user_id and p.deactivated_at is null
        and (not private.tiknation_is_private_account(p.id)
          or exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.following_id = p.id))
    )
    and not private.is_blocked_with_user(user_id)
  )
);
drop policy if exists profile_featured_posts_owner_insert on public.profile_featured_posts;
create policy profile_featured_posts_owner_insert on public.profile_featured_posts
for insert to authenticated
with check (user_id = (select auth.uid()) and exists (
  select 1 from public.creator_posts p where p.id = post_id and p.user_id = (select auth.uid())
    and p.status = 'published' and coalesce(p.moderation_hidden,false) = false
));
drop policy if exists profile_featured_posts_owner_update on public.profile_featured_posts;
create policy profile_featured_posts_owner_update on public.profile_featured_posts
for update to authenticated using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()) and exists (
  select 1 from public.creator_posts p where p.id = post_id and p.user_id = (select auth.uid())
    and p.status = 'published' and coalesce(p.moderation_hidden,false) = false
));
drop policy if exists profile_featured_posts_owner_delete on public.profile_featured_posts;
create policy profile_featured_posts_owner_delete on public.profile_featured_posts
for delete to authenticated using (user_id = (select auth.uid()));
create index if not exists profile_featured_posts_post_idx on public.profile_featured_posts(post_id);
