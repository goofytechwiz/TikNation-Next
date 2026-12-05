-- Enable authenticated, RLS-scoped realtime delivery for private conversations.
-- Realtime Postgres Changes still evaluates each subscriber's SELECT policies.
alter publication supabase_realtime add table public.direct_messages;
alter publication supabase_realtime add table public.group_conversation_messages;
