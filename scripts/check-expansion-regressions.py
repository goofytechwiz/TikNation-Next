from pathlib import Path
import sys

checks = {
    "next-rebuild/profile-studio.html": ["profile_featured_posts", "Featured creations"],
    "supabase/functions/tiknation-hall-of-fame/index.ts": ["auth.getUser", "recipient_credited_at", "private_account", "security_state", "points", "recent", "seasonPoints", "seasonRecent", "seasonComments", "seasonalBoards", "Season MVP", "Community Champion", "awards_are_provisional", "tiknation_seasonal_awards", "previousRecent", "validEngagement", "seenLikes", "seenComments", "seenReposts", "engagement_account_age_days", "ignoreDuplicates"],
    "next/index.html": [
        "profile_featured_posts", "FEATURED CREATION", "creatorModalSeasonal", "id=\"tikAuthModal\"", "id=\"tikAuthContent\"", "#tikAuthModal .creator-modal-card", "overflow-y:auto", "rank?.awards", "locked seasonal trophy", "loadTikEventReminderPreference", "saveTikEventReminderPreference", "event_reminders", "getAuthenticatorAssuranceLevel",
        "mfa.challenge", "mfa.verify", "tikPendingMfaFactors", "cancelTikMfa", "SIGNED_OUT",
        "async function activateTikSession", "async function verifyTikMfaCode",
        "tikSupabase.auth.signUp", "beta_invite_code", "resetPasswordForEmail",
        "updateUser({password})", "PASSWORD_RECOVERY",
    ],
    "next-rebuild/sign-in.html": ["signInWithPassword", "location.replace"],
    "next-rebuild/security.html": ["mfa.enroll", "mfa.challenge", "mfa.verify", "signOut({scope:\"others\"})"],
    "next-rebuild/explore.html": ["data-sort", "popular"],
    "next-rebuild/short-videos.html": ["data-like", "data-save", "tiknation-media-access", "post_likes", "saved_creator_posts"],
    "next-rebuild/security.html": ["securitySummary"],
    "next-rebuild/creator-analytics.html": ["categoryBreakdown", "renderCategories"],
    "next-rebuild/community-activities.html": ["Upcoming", "Completed", "canJoin", "community_challenge_participants"],
    "next-rebuild/community-hub.html": ["eventType", "p_event_type", "event_type", "SCHEDULED LIVE", "Open LIVE Studio"],
    "supabase/migrations/20261202001000_add_scheduled_live_and_seasonal_award_history.sql": ["event_type", "tiknation_seasonal_awards", "row level security", "revoke all", "live_creator_access", "p_event_type"],
    "supabase/migrations/20261202002000_add_scheduled_event_reminders.sql": ["pg_cron", "tiknation_send_event_reminders", "event_reminder", "*/10 * * * *", "reminder_sent_at"],
    "supabase/migrations/20261202003000_protect_scheduled_live_and_reminder_fields.sql": ["tiknation_prevent_event_type_change", "tiknation_prevent_reminder_flag_change", "revoke all"],
    "supabase/migrations/20261202004000_add_event_reminder_preference.sql": ["event_reminders", "tiknation_send_event_reminders", "notification_preferences"],
    "supabase/migrations/20261202005000_automatically_lock_completed_seasonal_awards.sql": ["tiknation_lock_completed_seasonal_awards", "tiknation-seasonal-awards-lock", "*/15 * * * *", "on conflict (season_key,award_key) do nothing"],
    "supabase/migrations/20261202006000_optimize_seasonal_award_lock_job.sql": ["tiknation_seasonal_award_locks", "tiknation_run_seasonal_award_lock", "awards_saved", "tiknation-seasonal-awards-lock"],
    "supabase/migrations/20261202007000_require_adult_age_for_scheduled_live.sql": ["live_creator_access", "tiknation_age_assurance", "18 years", "approved LIVE creators"],
    "supabase/migrations/20261202008000_add_deny_client_policies_to_seasonal_tables.sql": ["tiknation_seasonal_awards_deny_client_access", "tiknation_seasonal_award_locks_deny_client_access", "using (false)", "to anon, authenticated"],
    "supabase/migrations/20261202009000_secure_scheduled_live_event_rpc.sql": ["security definer", "revoke all on function private.tiknation_create_event", "grant execute on function public.tiknation_create_event"],
    "supabase/migrations/20261202010000_keep_scheduled_live_rpc_invoker_scoped.sql": ["security invoker", "grant execute on function private.tiknation_create_event", "revoke all on function public.tiknation_create_event"],
    "next/notification-preferences.html": ["Event reminders", "data-key=\"event_reminders\""],
    "supabase/functions/tiknation-notification-preferences/index.ts": ["event_reminders", "defaults", "notification_preferences"],
    "next-rebuild/founder-command-center.html": ["platformSnapshot", "loadSnapshot"],
    "next-rebuild/hall-of-fame.html": ["Hall of Fame & Ranks", "MVP Creators", "Rising Stars", "Top Gift Supporters", "virtual test coins", "no payment processor is connected", "Seasonal Honors", "seasonMvp", "seasonRising", "seasonCommunity", "provisional leaders", "Past Season Champions", "renderHistory"],
    "next/live-worlds.html": ["live-seasonal-badge", "m.rank?.awards", "rank.awards", "locked seasonal trophy"],
    "supabase/migrations/20261201153000_add_profile_featured_posts.sql": [
        "enable row level security", "revoke all", "grant select, insert, update, delete on public.profile_featured_posts to authenticated",
        "profile_featured_posts_owner_insert", "profile_featured_posts_owner_update",
        "profile_featured_posts_owner_delete", "auth.uid()",
    ],
    "supabase/migrations/20261201160000_enforce_community_challenge_join_window.sql": [
        "community_challenge_participants_join", "starts_at <= now()", "ends_at > now()", "auth.uid()",
    ],
}
failed = []
for filename, markers in checks.items():
    path = Path(filename)
    if not path.is_file():
        failed.append(f"Missing required file: {filename}")
        continue
    content = path.read_text(encoding="utf-8")
    for marker in markers:
        if marker.casefold() not in content.casefold():
            failed.append(f"{filename}: missing required feature/security marker {marker!r}")
if failed:
    print("TikNation expansion regression checks failed:")
    print("\\n".join(f"- {item}" for item in failed))
    sys.exit(1)
print(f"Passed {sum(len(v) for v in checks.values())} feature/security assertions across {len(checks)} files.")
