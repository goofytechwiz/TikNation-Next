-- Keep a creator's subscriber directory limited to current active subscribers.
-- Subscribers retain access to their own inactive row so they can reactivate or manage it.

drop policy "Subscribers and creators can view active subscription records"
on public.creator_subscriptions;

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
