create table public.saved_creator_posts (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.creator_posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create index saved_creator_posts_user_created_idx
  on public.saved_creator_posts (user_id, created_at desc);

alter table public.saved_creator_posts enable row level security;

revoke all on table public.saved_creator_posts from public, anon, authenticated;
grant select, insert, delete on table public.saved_creator_posts to authenticated;
grant all on table public.saved_creator_posts to service_role;

create policy "Users read their own saved creator posts"
  on public.saved_creator_posts
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users save visible published creator posts"
  on public.saved_creator_posts
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
        from public.creator_posts p
       where p.id = post_id
         and p.status = 'published'
         and coalesce(p.moderation_hidden, false) = false
    )
  );

create policy "Users remove their own saved creator posts"
  on public.saved_creator_posts
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
