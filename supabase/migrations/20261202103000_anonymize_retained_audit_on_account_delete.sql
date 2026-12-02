-- Keep moderation/support history while removing account identifiers on deletion.
ALTER TABLE public.account_recovery_requests DROP CONSTRAINT account_recovery_requests_reviewed_by_fkey;
ALTER TABLE public.account_recovery_requests ADD CONSTRAINT account_recovery_requests_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.battle_matches DROP CONSTRAINT battle_matches_current_turn_fkey;
ALTER TABLE public.battle_matches ADD CONSTRAINT battle_matches_current_turn_fkey FOREIGN KEY (current_turn) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.battle_matches DROP CONSTRAINT battle_matches_winner_id_fkey;
ALTER TABLE public.battle_matches ADD CONSTRAINT battle_matches_winner_id_fkey FOREIGN KEY (winner_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.beta_invites ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.beta_invites DROP CONSTRAINT beta_invites_created_by_fkey;
ALTER TABLE public.beta_invites ADD CONSTRAINT beta_invites_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.child_safety_advocate_applications DROP CONSTRAINT child_safety_advocate_applications_reviewed_by_fkey;
ALTER TABLE public.child_safety_advocate_applications ADD CONSTRAINT child_safety_advocate_applications_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.child_safety_image_consents DROP CONSTRAINT child_safety_image_consents_approved_by_fkey;
ALTER TABLE public.child_safety_image_consents ADD CONSTRAINT child_safety_image_consents_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.child_safety_volunteer_applications DROP CONSTRAINT child_safety_volunteer_applications_reviewed_by_fkey;
ALTER TABLE public.child_safety_volunteer_applications ADD CONSTRAINT child_safety_volunteer_applications_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.moderator_applications DROP CONSTRAINT moderator_applications_reviewed_by_fkey;
ALTER TABLE public.moderator_applications ADD CONSTRAINT moderator_applications_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.verification_applications DROP CONSTRAINT verification_applications_reviewed_by_fkey;
ALTER TABLE public.verification_applications ADD CONSTRAINT verification_applications_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.moderator_assignments ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.moderator_assignments DROP CONSTRAINT moderator_assignments_created_by_fkey;
ALTER TABLE public.moderator_assignments ADD CONSTRAINT moderator_assignments_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.moderator_assignments DROP CONSTRAINT moderator_assignments_user_id_fkey;
ALTER TABLE public.moderator_assignments ADD CONSTRAINT moderator_assignments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE moderator_private.content_moderation_actions ALTER COLUMN actor_id DROP NOT NULL;
ALTER TABLE moderator_private.content_moderation_actions DROP CONSTRAINT content_moderation_actions_actor_id_fkey;
ALTER TABLE moderator_private.content_moderation_actions ADD CONSTRAINT content_moderation_actions_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE moderator_private.content_moderation_actions DROP CONSTRAINT content_moderation_actions_reversed_by_fkey;
ALTER TABLE moderator_private.content_moderation_actions ADD CONSTRAINT content_moderation_actions_reversed_by_fkey FOREIGN KEY (reversed_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE moderator_private.content_moderation_actions DROP CONSTRAINT content_moderation_actions_target_user_id_fkey;
ALTER TABLE moderator_private.content_moderation_actions ADD CONSTRAINT content_moderation_actions_target_user_id_fkey FOREIGN KEY (target_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE moderator_private.content_moderation_appeals ALTER COLUMN appellant_id DROP NOT NULL;
ALTER TABLE moderator_private.content_moderation_appeals DROP CONSTRAINT content_moderation_appeals_appellant_id_fkey;
ALTER TABLE moderator_private.content_moderation_appeals ADD CONSTRAINT content_moderation_appeals_appellant_id_fkey FOREIGN KEY (appellant_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE moderator_private.content_moderation_appeals DROP CONSTRAINT content_moderation_appeals_reviewer_id_fkey;
ALTER TABLE moderator_private.content_moderation_appeals ADD CONSTRAINT content_moderation_appeals_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE moderator_private.content_report_review_audit ALTER COLUMN actor_id DROP NOT NULL;
ALTER TABLE moderator_private.content_report_review_audit DROP CONSTRAINT content_report_review_audit_actor_id_fkey;
ALTER TABLE moderator_private.content_report_review_audit ADD CONSTRAINT content_report_review_audit_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.support_messages ALTER COLUMN sender_id DROP NOT NULL;
ALTER TABLE public.support_messages DROP CONSTRAINT support_messages_sender_id_fkey;
ALTER TABLE public.support_messages ADD CONSTRAINT support_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES auth.users(id) ON DELETE SET NULL;
