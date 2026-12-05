-- Private direct-message read receipts.
-- Only the recipient may update read_at; authenticated clients cannot edit message content.
alter table public.direct_messages
  add column if not exists read_at timestamptz;

drop policy if exists "Recipients mark messages as read" on public.direct_messages;
create policy "Recipients mark messages as read"
  on public.direct_messages
  for update
  to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

-- Narrow client writes to the fields needed to send a message or mark it read.
revoke update on public.direct_messages from authenticated;
grant update (read_at) on public.direct_messages to authenticated;

revoke insert on public.direct_messages from authenticated;
grant insert (sender_id, recipient_id, body) on public.direct_messages to authenticated;
