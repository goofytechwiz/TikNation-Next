-- Preserve stale duplicate invite rows as cancelled audit history, then prevent
-- multiple pending invitations for the same LIVE session and participant pair.
UPDATE public.live_battle_invites
SET status = 'cancelled',
    decided_at = COALESCE(decided_at, now())
WHERE status = 'pending'
  AND session_id = 'd3b4beab-42a8-44b6-9654-a84932a20fb2'
  AND host_id = '510293b7-a578-401a-b0f2-5d9756091533'
  AND opponent_id = 'ea608057-12e5-4fcf-ac94-9aba3724ab9c'
  AND created_at < now() - interval '24 hours';

CREATE UNIQUE INDEX IF NOT EXISTS live_battle_invites_one_pending_pair
ON public.live_battle_invites (session_id, host_id, opponent_id)
WHERE status = 'pending';
