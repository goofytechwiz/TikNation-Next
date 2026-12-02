drop policy if exists tiknation_seasonal_awards_deny_client_access on public.tiknation_seasonal_awards;
create policy tiknation_seasonal_awards_deny_client_access
on public.tiknation_seasonal_awards
for all to anon, authenticated
using (false) with check (false);

drop policy if exists tiknation_seasonal_award_locks_deny_client_access on public.tiknation_seasonal_award_locks;
create policy tiknation_seasonal_award_locks_deny_client_access
on public.tiknation_seasonal_award_locks
for all to anon, authenticated
using (false) with check (false);
