-- Preserve moderation audit rows while detaching deleted account identities.
ALTER TABLE moderator_private.community_moderation_audit
  ALTER COLUMN actor_id DROP NOT NULL,
  ALTER COLUMN target_user_id DROP NOT NULL;
