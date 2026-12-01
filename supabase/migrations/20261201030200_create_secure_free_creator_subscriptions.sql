-- Free creator subscriptions are independent from social follows and paid memberships.
-- A subscriber can read their own rows; a creator can see only active subscribers.
-- No client-side DELETE or mutation of identity/creation fields is permitted.

create table public.creator_subscriptions (
  subscriber_id uuid not null references auth.users(id) on delete cascade,
  creator_id uuid not null references auth.users(id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint creator_subscriptions_pkey primary key (subscriber_id, creator_id),
  constraint creator_subscriptions_no_self_check check (subscriber_id <> creator_id)
);

create index creator_subscriptions_creator_active_idx
  on public.creator_subscriptions (creator_id, created_at desc)
  where is_active = true;

create table public.creator_subscription_preferences (
  subscriber_id uuid not null,
  creator_id uuid not null,
  notify_creator_updates boolean not null default true,
  notify_live boolean not null default false,
  created_at timestamptz not null default now(),
  constraint creator_subscription_preferences_pkey primary key (subscriber_id, creator_id),
  constraint creator_subscription_preferences_subscription_fkey
    foreign key (subscriber_id, creator_id)
    references public.creator_subscriptions (subscriber_id, creator_id)
    on delete cascade
);

alter table public.creator_subscriptions enable row level security;
alter table public.creator_subscription_preferences enable row level security;

create policy "Subscribers can view their own records and creators can view active subscribers"
on public.creator_subscriptions
for select
to authenticated
using (
  subscriber_id = (select auth.uid())
  or (
    creator_id = (select auth.uid())
    and is_active = true
    and not private.is_blocked_with_user(subscriber_id)
  )
);

create policy "Users can subscribe to eligible public creators"
on public.creator_subscriptions
for insert
to authenticated
with check (
  subscriber_id = (select auth.uid())
  and creator_id <> (select auth.uid())
  and exists (
    select 1
    from public.profiles subscriber_profile
    where subscriber_profile.id = (select auth.uid())
      and subscriber_profile.deactivated_at is null
      and subscriber_profile.security_state = 'active'
  )
  and exists (
    select 1
    from public.profiles creator_profile
    where creator_profile.id = creator_id
      and creator_profile.deactivated_at is null
      and creator_profile.security_state = 'active'
  )
  and not private.tiknation_is_private_account(creator_id)
  and not private.is_blocked_with_user(creator_id)
  and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
);

create policy "Subscribers can change their own subscription status"
on public.creator_subscriptions
for update
to authenticated
using (subscriber_id = (select auth.uid()))
with check (
  subscriber_id = (select auth.uid())
  and (
    is_active = false
    or (
      exists (
        select 1
        from public.profiles creator_profile
        where creator_profile.id = creator_id
          and creator_profile.deactivated_at is null
          and creator_profile.security_state = 'active'
      )
      and not private.tiknation_is_private_account(creator_id)
      and not private.is_blocked_with_user(creator_id)
    )
  )
);

create policy "Subscribers can view their own notification preferences"
on public.creator_subscription_preferences
for select
to authenticated
using (subscriber_id = (select auth.uid()));

create policy "Subscribers can create preferences for active subscriptions"
on public.creator_subscription_preferences
for insert
to authenticated
with check (
  subscriber_id = (select auth.uid())
  and exists (
    select 1
    from public.creator_subscriptions s
    where s.subscriber_id = (select auth.uid())
      and s.creator_id = creator_subscription_preferences.creator_id
      and s.is_active = true
  )
);

create policy "Subscribers can update their own active subscription preferences"
on public.creator_subscription_preferences
for update
to authenticated
using (
  subscriber_id = (select auth.uid())
  and exists (
    select 1
    from public.creator_subscriptions s
    where s.subscriber_id = (select auth.uid())
      and s.creator_id = creator_subscription_preferences.creator_id
      and s.is_active = true
  )
)
with check (
  subscriber_id = (select auth.uid())
  and exists (
    select 1
    from public.creator_subscriptions s
    where s.subscriber_id = (select auth.uid())
      and s.creator_id = creator_subscription_preferences.creator_id
      and s.is_active = true
  )
);

revoke all on table public.creator_subscriptions from public, anon, authenticated;
revoke all on table public.creator_subscription_preferences from public, anon, authenticated;

grant select on table public.creator_subscriptions to authenticated;
grant insert (subscriber_id, creator_id) on table public.creator_subscriptions to authenticated;
grant update (is_active) on table public.creator_subscriptions to authenticated;

grant select on table public.creator_subscription_preferences to authenticated;
grant insert (subscriber_id, creator_id, notify_creator_updates, notify_live)
  on table public.creator_subscription_preferences to authenticated;
grant update (notify_creator_updates, notify_live)
  on table public.creator_subscription_preferences to authenticated;

grant all on table public.creator_subscriptions to service_role;
grant all on table public.creator_subscription_preferences to service_role;
