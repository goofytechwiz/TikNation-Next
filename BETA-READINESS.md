# TikNation Next — Beta Readiness Audit

Audit date: 2026-11-29  
Repository: `goofytechwiz/TikNation-Next`  
Active app entry: `next/index.html`  
Public app: https://goofytechwiz.github.io/TikNation-Next/next/

This is a source/configuration and connected-backend audit. It is **not** a full browser, two-account, or physical-device test. A feature is not marked verified merely because its page, database table, or Edge Function exists.

## Current platform snapshot

- GitHub Pages is enabled. The latest observed Pages deployment completed successfully for code commit `d37414cd93a8ad6b3faac2707d849ae81811920d` (workflow run 46318086954).
- The active TikNation Supabase project `mekzfezaefcimxncklfj` reports `ACTIVE_HEALTHY`.
- The connected database contains the platform's social, messaging, notification, moderation, LIVE, creator, gifts, community, privacy, account-safety, and beta-feedback tables. RLS is enabled on the public tables returned by the current schema listing.
- The connected project currently lists 25 deployed Edge Functions, all reporting `ACTIVE`.
- The app uses a Supabase publishable key in the public browser client. No service-role key was found in the inspected active app snippets.
- The app includes account creation and sign-in in its active `next/index.html` auth modal.

## Critical beta blockers

### B1 — Invitation enforcement is now deployed; founder operation still needs verification

Implemented on 2026-11-29:
- A database trigger rejects every new Auth user unless a valid, unused, unexpired invitation matches the signup email.
- Invitation codes are generated with cryptographic randomness, stored only as SHA-256 hashes, tied to one email, expire after 1–30 days, and are single-use.
- The raw invitation code is removed from Auth user metadata during signup.
- The active signup form now requires the invite code and date of birth. The existing server-side 13+ age validation remains in force.
- A founder-only Edge Function manages create/list/revoke actions. It requires the Founder email and an authenticator MFA session at AAL2.
- A founder invitation manager page is available at `next/beta-invitations.html`.

The database migration is applied and the Edge Function is ACTIVE. GitHub Pages deployments for the signup update and invitation manager both succeeded. However, a real founder-session test and an invited tester's email-confirmation/signup test are still required before external invitations. No invitation codes have been generated or sent.

### B2 — Authenticated beta feedback workflow is now deployed

Implemented on 2026-11-29:
- Added `next/beta-feedback.html` and links from the active app's desktop navigation and Settings & Control Center.
- Added the `tiknation-beta-feedback` Edge Function. It verifies the signed-in user, requires confirmed email, validates category and message length, limits submissions to five per user per 15 minutes, and derives `user_id` from the verified session.
- The Founder inbox is server-gated to the Founder email plus AAL2 authenticator verification. Ordinary users cannot list other users' feedback.
- Revoked direct `anon` and `authenticated` table privileges; feedback writes and reads run through the server function using the service role.

The Edge Function is ACTIVE and the GitHub files have been committed. A real user submission and Founder inbox session still need an authenticated browser test.

### B3 — Security review completed; two configuration hardening items remain

- Security Advisor reports RLS-enabled/no-policy on `beta_invites` and four child-safety workflow tables. Grant inspection confirms these tables are restricted to `service_role` and the database owner; `anon` and `authenticated` have no table privileges. This is an intentional server-only access design, not a reason to add broad policies.
- Reviewed all seven authenticated-callable SECURITY DEFINER RPCs flagged by the advisor. Each checks `auth.uid()` and relevant ownership or group-admin membership before changing data or returning follow state. Their search paths are pinned. They remain intentionally callable by signed-in users for the app's follow-request and community workflows; keep them under review when modified.
- `pg_net` remains installed in the `public` schema. It was not moved blindly because dependent functions may use schema-qualified `net.*` references; a planned migration must update and test those dependencies together.
- Supabase Auth leaked-password protection is still disabled. Enable it in Supabase Auth password-security settings before inviting external testers; this project connector does not expose that Auth configuration control.

Remediation references: [RLS policy linter](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [pg_net schema linter](https://supabase.com/docs/guides/database/database-linter?lint=0014_extension_in_public), [SECURITY DEFINER linter](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable), and [leaked-password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

### B4 — Automated source checks passed

Added `.github/workflows/quality-gates.yml` and `scripts/check-inline-js.py`. The workflow checks inline JavaScript syntax across HTML files, validates the standalone profile-gift and shared gift scripts with Node, and scans tracked source for common secret formats without printing matching values. The quality-gates workflow passed for code commit `d37414cd93a8ad6b3faac2707d849ae81811920d` (run 46318086964). It checked inline JavaScript in the active `next/` app and selected core safety/settings pages, checked the standalone profile-gift and shared gift scripts with Node syntax validation, and scanned tracked source for common secret formats. Pre-existing syntax defects in selected safety/privacy pages were corrected during this pass.

### B5 — Profile gifts and gift abuse controls added

Implemented on 2026-11-29:
- Added a gift catalog to the active creator profile modal, reusing the existing TikNation gift catalog and cinematic gift engine.
- Added a recipient-side Realtime listener in the active app so a signed-in creator can receive a gift celebration while TikNation is open.
- Added a server-created notification for every committed gift so the recipient can still see the event in their notification list later.
- Hardened the database gift transaction: sends are serialized per sender, limited to 20 successful gifts per rolling minute, blocked between accounts that have blocked one another, and rejected for suspended, banned, or deactivated accounts.
- Preserved idempotent request handling and server-side coin balance updates. Test coins remain free, have no cash value, and cannot be paid out.
- Updated the `tiknation-gifts` Edge Function to return clear messages for rate limits and restricted accounts. Function version 37 is ACTIVE.

The profile gift interface, database migration, and Edge Function are deployed, but no real two-account send/receive/notification test has been performed yet. The gift workflow remains a manual verification gate.

### B7 — Direct-message anti-spam protection added

Implemented on 2026-11-29:
- Added a database trigger that validates the signed-in sender, rejects suspended, banned, or deactivated accounts, and rejects messages to unavailable accounts.
- Added a server-enforced limit of 30 messages per sender per rolling minute. The trigger serializes sends and overwrites client-supplied timestamps so clients cannot backdate messages to bypass the limit.
- Existing recipient message preferences and two-way block checks remain enforced by the existing RLS policies.
- Added readable in-app messages for rate-limited or restricted direct-message attempts.

The database trigger is deployed. Two-account message tests and rate-limit boundary tests remain outstanding.

### B6 — Beta video production brief prepared

Added `BETA-VIDEO-PRODUCTION.md` with a 35–40 second voice-over script, scene-by-scene storyboard, audio direction, format guidance, and publication guardrails. It preserves the existing beta poster as the main promotion and treats the new launch-announcement artwork as a separate campaign asset. The end-card QR must be generated from the real TikNation URL and scan-tested; AI-drawn QR codes are not acceptable. No final video has been generated or approved yet.

## Manual verification gates

These require real browser/device and separate test accounts; repository inspection cannot certify them.

- Sign-up, email confirmation, sign-in, sign-out, recovery, and MFA.
- Founder invitation/approval and role boundaries.
- Two-account profiles, public/private follow requests, likes, comments, and feed visibility.
- Direct-message send/receive, block and recipient-preference enforcement, account-state checks, and the 30-per-minute anti-spam limit.
- Creator image/video upload, playback, limits, deletion, and storage permissions.
- Notifications in-app and actual background push on a physical device.
- LIVE broadcast/viewing, chat, moderation, guest stage, battles, reconnect, and report flows across separate networks.
- Gifts: profile and LIVE send/receive, atomic balance updates, realtime celebration, notification delivery, rate-limit enforcement, and clear test-coin-only labeling.
- Mobile layout, keyboard/accessibility, reduced motion, and installed-PWA behavior.
- Account suspension, appeal, reporting, and founder-only administrative access.

## Beta policy to preserve

- Invite-only beta with founder approval.
- Viewers: 13+.
- Broadcasters: 18+.
- Broadcasters also require verified email, username, profile picture, good standing, and at least 7 days of account age.
- No follower minimum.
- Test coins only; no cash value.
- Founder-only Child Safety Command Center and administrative controls.

These rules must be enforced by trusted backend logic, not just text or hidden buttons.

## Recommended execution order

1. Complete a Founder AAL2 session test in the invitation manager and issue one controlled test invitation.
2. Complete an invited tester signup, email confirmation, sign-in, and single-use/replay test.
3. Enable Supabase Auth leaked-password protection; retain the reviewed service-role-only tables and ownership-checked RPCs, and plan a safe `pg_net` schema migration separately.
4. Complete a real beta feedback submission and Founder AAL2 inbox test.
5. Run the two-account and physical-device test matrix above; fix failures.
6. Invite a small first cohort only after the critical blockers and essential tests pass.

## Release decision

**NOT READY for external beta invitations yet.** Server-enforced invite-only signup, the founder invitation manager, and the authenticated beta feedback workflow are deployed. Automated source checks and the GitHub Pages deployment passed for the audited release commit. The Founder AAL2 flow, real invited-user signup/confirmation cycle, Auth leaked-password protection setting, and end-to-end two-account/device testing remain release gates.


## Additional security hardening review — 2026-11-29

A deeper read-only review was performed against the live database, Storage policies, active app source, and selected deployed Edge Functions.

### Confirmed safeguards

- All public application tables returned by the schema inventory have RLS enabled.
- The five RLS-enabled/no-policy tables flagged by the advisor (beta_invites and four child-safety workflow tables) have no direct anon or authenticated table privileges. They are intentionally server-only; do not add broad client policies to silence the linter.
- The seven authenticated-callable SECURITY DEFINER community/follow RPCs were re-read. They reject unauthenticated calls and enforce request ownership, group-admin membership, or group membership as appropriate. The advisor finding is not automatically a vulnerability; keep these callable only by the signed-in role and re-review whenever their bodies change.
- Public schema CREATE is not granted to anon or authenticated, reducing the risk of object-shadowing through the public search path.
- Storage upload policies constrain creator media and private drafts to the authenticated owner's first folder segment. The private creator-drafts bucket has a 50 MB limit; profile pictures have a 5 MB limit and image MIME allow-list.
- The two deployed Edge Functions configured with gateway JWT verification disabled are deliberate public-entry workflows: username/email sign-in and username recovery. The username login endpoint applies identifier, identifier-plus-network, and network rate limits and uses the Supabase Auth password verifier; username recovery returns a generic response and applies email/network rate limits. Other reviewed sensitive workflows independently validate the bearer token with Supabase Auth; Founder actions additionally require the verified Founder email and AAL2 claims.
- LIVE's server function reads the server-held date-of-birth record, enforces 13+ viewing, 18+ participation, and the seven-day account-age requirement for broadcasters/guest stages/battles. It does not rely only on browser controls.

### B8 — Private-account media revocation gap: resolve before claiming privacy is complete

The active app uploads creator posts to the creator-media Storage bucket and saves a getPublicUrl() URL. The bucket is currently configured as public. The database's creator_posts SELECT policy correctly checks private-account follow status and blocks, but public-bucket downloads do not re-run that database policy. Therefore, someone who already has a media URL may continue to fetch that media after a creator makes their account private, removes a follower, or otherwise expects access to be revoked.

This is a real privacy limitation, not proof that every private post is currently exposed to every visitor. It should be resolved before the platform promises that private-account media links are access-controlled. The safe fix is coordinated: make creator media private, issue short-lived signed URLs only after checking the viewer's current post visibility/follow/block status, and update every active media-rendering path. Do not flip the bucket to private until the signed-URL path and client migration are deployed and tested, because doing so prematurely would break existing media playback.

Profile pictures are in a separate public bucket; that is consistent with public profile imagery only if the product clearly tells users profile pictures are public. The creator-drafts bucket is private.

### B9 — Leaked-password protection and current Supabase plan

The connected Supabase organization is on the Free plan. Supabase's current documentation says leaked-password protection using HaveIBeenPwned is available on Pro and above. This is therefore not a dashboard switch that can be enabled on the current plan. If the project remains Free, configure the strongest available password minimum/character requirements and keep MFA recommended/required for Founder actions; enabling the leaked-password check itself requires upgrading the Supabase plan. Do not mark this warning fixed unless the plan is upgraded and the Auth setting is actually enabled.

### Remaining verification boundaries

Read-only inspection cannot substitute for live two-account tests. No passwords were changed, no account sessions were impersonated, no invitation was generated, and no user data was modified during this review. Recovery, email confirmation, account deletion, reporting/appeals, gifts, messaging, private-account visibility, LIVE guest/battle flows, and mobile behavior still require real test accounts and devices.

Release decision remains NOT READY for external beta invitations until the private-media access gap is resolved or the product's privacy promise is narrowed and made explicit, and the manual verification gates above pass.


### Signup password UX hardening — deployed in code

The active signup form now asks for at least 12 characters containing uppercase and lowercase letters, a number, and a symbol. This is client-side friction only; it is not a substitute for configuring the Supabase Auth password policy, because a caller can bypass browser validation and call Auth directly. Existing users' sign-in behavior is unchanged. The backend Auth password-strength settings still need to be configured in the Supabase dashboard.


### Private-media mitigation staged — 2026-11-29

A coordinated first stage is now deployed in the backend and committed to the active app:

- Added ACTIVE Edge Function tiknation-media-access (version 3). It validates any supplied user JWT with Supabase Auth, applies IP/account request limits, only considers published creator posts, checks account deactivation, two-way blocks, private-account status and active follow relationships, and returns five-minute signed URLs for authorized viewers.
- Updated both active creator-media display paths (community feed and creator modal) to request those signed URLs rather than render stored public URLs.
- New creator uploads no longer save a public URL into the creator_posts row; they retain the owner-scoped media_path used by the signed-URL resolver.

**The creator-media bucket is deliberately still public at this stage.** Existing public URLs remain usable until the bucket is made private. The bucket must not be switched until the signed-URL path is manually verified on public posts, private posts, approved followers, non-followers, blocked users, deactivated creators, and signed-out visitors. Once those cases pass, switch creator-media to private and repeat playback tests. Until then, B8 remains an open privacy blocker. The staged function is not a substitute for that final bucket change and validation.


The media-access function was then tightened to deny signed media URLs when the creator profile is deactivated or has a non-active Trust & Safety state (protected, suspended, or banned). The active app code commit 96e8785c908fceab755651c4259b53f48a1104da passed the TikNation quality-gates workflow and GitHub Pages deployment. The bucket-private cutover and real access tests are still intentionally pending.


### Creator media privacy cutover completed — 2026-11-29

The staged migration was completed after verifying every published creator post with media has an owner-scoped Storage path and that each of the five published media paths matches an existing object (5/5; no missing media objects). The active application source has no remaining getPublicUrl() calls; both creator-media display paths use the short-lived signed URL resolver. The client and Edge Function batch cap is now 100 posts.

- creator-media bucket is now private.
- creator-drafts remains private.
- profile-pictures remains public by design for public profile imagery; this should be clearly disclosed in the product's privacy copy.
- Cleared stale public media_url values from creator_posts where a private media_path exists; the media_path and underlying objects remain.
- One extra unreferenced object remains in creator-media. It was intentionally not deleted during this security change; it is now behind the private bucket boundary and can be investigated separately.
- tiknation-media-access is ACTIVE at version 4. It checks valid bearer tokens, applies IP and signed-in-user rate limits, checks creator account status, private-account follow state and blocks in both directions, and signs media URLs for five minutes.

This is a meaningful privacy improvement, but the final end-to-end verification is still open: test signed-out public viewing, private-account follower/non-follower access, both directions of blocks, deactivated/suspended accounts, uploads, image playback and long-video playback. Because the edge function cannot be exercised as a real signed-in browser session from a read-only database check, do not mark the media feature fully validated until those cases are tested on real accounts.
