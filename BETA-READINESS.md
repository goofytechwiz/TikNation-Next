# TikNation Next — Beta Readiness Audit

Audit date: 2026-11-29  
Repository: `goofytechwiz/TikNation-Next`  
Active app entry: `next/index.html`  
Public app: https://goofytechwiz.github.io/TikNation-Next/next/

This is a source/configuration and connected-backend audit. It is **not** a full browser, two-account, or physical-device test. A feature is not marked verified merely because its page, database table, or Edge Function exists.

## Current platform snapshot

- GitHub Pages is enabled. The latest observed Pages deployment completed successfully for commit `ab30f49dd99891ec5340d8882d8e67aee6db26ca` (workflow run 46314375949).
- The active TikNation Supabase project `mekzfezaefcimxncklfj` reports `ACTIVE_HEALTHY`.
- The connected database contains the platform's social, messaging, notification, moderation, LIVE, creator, gifts, community, privacy, account-safety, and beta-feedback tables. RLS is enabled on the public tables returned by the current schema listing.
- The connected project currently lists 22 deployed Edge Functions, all reporting `ACTIVE`.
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

### B2 — No feedback workflow is connected in the active app

The database has a `beta_feedback` table, but the inspected active `next/index.html` does not reference it. The beta needs an in-app feedback and bug-report path that is authenticated, owner-scoped, and clear about what information is submitted.

### B3 — Security advisor findings need review

The current Supabase Security Advisor returned:
- Four RLS-enabled tables with no policies: `child_safety_advocate_training_completions`, `child_safety_image_consents`, `child_safety_volunteer_applications`, and `child_safety_volunteer_orientation`. These may be intentionally service-role-only, but their grants and intended access model must be confirmed.
- `pg_net` installed in the `public` schema.
- Seven authenticated-callable SECURITY DEFINER RPCs. Some may be intentionally callable by signed-in users; each function body, ownership checks, grants, and search path must be reviewed rather than blindly revoked.
- Supabase Auth leaked-password protection is disabled.

Do not weaken RLS or change privileged functions merely to silence an advisor. Confirm the intended access model and verify with tests.

### B4 — Automated security checks are not present in the current workflow inventory

The current repository workflow inventory contains the GitHub Pages deployment workflow. Add a separate CI/security workflow that checks JavaScript syntax and local links, scans for accidentally committed secret keys, and fails safely without printing secrets.

## Manual verification gates

These require real browser/device and separate test accounts; repository inspection cannot certify them.

- Sign-up, email confirmation, sign-in, sign-out, recovery, and MFA.
- Founder invitation/approval and role boundaries.
- Two-account profiles, public/private follow requests, likes, comments, and feed visibility.
- Direct-message send/receive and blocked-user / recipient-preference enforcement.
- Creator image/video upload, playback, limits, deletion, and storage permissions.
- Notifications in-app and actual background push on a physical device.
- LIVE broadcast/viewing, chat, moderation, guest stage, battles, reconnect, and report flows across separate networks.
- Gifts: wallet balance, atomic transaction behavior, receipt delivery, and clear test-coin-only labeling.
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
3. Connect an authenticated beta feedback/bug-report workflow.
4. Review and resolve security advisor findings according to the intended access model.
5. Add automated CI/security checks.
6. Run the two-account and physical-device test matrix above; fix failures.
7. Invite a small first cohort only after the critical blockers and essential tests pass.

## Release decision

**NOT READY for external beta invitations yet.** Server-enforced invite-only signup and the founder invitation manager are now deployed. The founder AAL2 flow and a real invited-user signup/confirmation cycle have not yet been tested. Security review, feedback integration, and end-to-end device testing remain release gates.
