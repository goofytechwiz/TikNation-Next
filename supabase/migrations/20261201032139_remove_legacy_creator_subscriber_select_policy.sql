-- Remove the superseded, less restrictive creator subscriber SELECT policy.
-- PostgreSQL truncates identifiers to 63 bytes; this is the stored policy name.
drop policy if exists "Subscribers can view their records and creators can view active"
on public.creator_subscriptions;
