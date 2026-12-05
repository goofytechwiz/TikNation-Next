-- Enable RLS-scoped realtime delivery for LIVE chat.
-- Authenticated subscribers still pass the table's session and restrictive viewer-privacy policies.
alter publication supabase_realtime add table public.live_chat_messages;
