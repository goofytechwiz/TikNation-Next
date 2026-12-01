
-- Private cloud drafts for creator membership tier design.
-- Drafts are not public offers and cannot initiate charges.
create table public.creator_membership_tier_drafts (
  creator_id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 32),
  monthly_price_cents integer not null check (monthly_price_cents between 99 and 9999),
  benefits text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint creator_membership_tier_drafts_benefits_limit check (cardinality(benefits) <= 8)
);

alter table public.creator_membership_tier_drafts enable row level security;

create policy "Creators can view their private tier draft"
on public.creator_membership_tier_drafts
for select
to authenticated
using (creator_id = (select auth.uid()));

create policy "Creators can create their private tier draft"
on public.creator_membership_tier_drafts
for insert
to authenticated
with check (creator_id = (select auth.uid()));

create policy "Creators can update their private tier draft"
on public.creator_membership_tier_drafts
for update
to authenticated
using (creator_id = (select auth.uid()))
with check (creator_id = (select auth.uid()));

revoke all on table public.creator_membership_tier_drafts from public, anon, authenticated;
grant select on table public.creator_membership_tier_drafts to authenticated;
grant insert (creator_id, name, monthly_price_cents, benefits)
  on public.creator_membership_tier_drafts to authenticated;
grant update (name, monthly_price_cents, benefits)
  on public.creator_membership_tier_drafts to authenticated;
grant all on table public.creator_membership_tier_drafts to service_role;

create or replace function private.tiknation_set_membership_tier_draft_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.updated_at := now();
  return new;
end;
$function$;

revoke all on function private.tiknation_set_membership_tier_draft_updated_at() from public, anon, authenticated;

create trigger tiknation_membership_tier_draft_updated_at
before update on public.creator_membership_tier_drafts
for each row
execute function private.tiknation_set_membership_tier_draft_updated_at();
