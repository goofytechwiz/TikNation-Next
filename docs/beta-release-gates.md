# TikNation beta release gates

Last reviewed: 2026-12-02

## Age assurance for LIVE broadcasters

**Decision for the invite-only beta:** keep the existing broadcaster gates in place: self-declared date of birth indicating age 18+, verified email, account age of at least seven days, good standing, and founder-approved LIVE access. Do not describe this as independently age-verified.

**Before public beta:** require an independent age-assurance result from a vetted provider before enabling broadcaster, guest-stage, or Live Battle privileges. Prefer an age-only result (18+ / not 18+) and a provider reference. TikNation should not collect or retain identity-document images, face scans, or a second copy of a user's date of birth. Retain only the minimum verification status, method/provider, timestamp, and audit reference needed to enforce eligibility and handle appeals. Viewers remain subject to the separate 13+ account minimum.

Until a provider is selected, contracted, integrated, and tested, LIVE remains invite-only. A self-reported DOB is not proof of age.

## Password baseline

New signup and password-reset flows require at least 12 characters with uppercase and lowercase letters, a number, and a symbol. This is a client-side application guard; Supabase Auth must also enforce server-side minimum length and character requirements in the Email provider settings.

Supabase's leaked-password check uses Have I Been Pwned and is available on Pro and above. The current project is kept on the Free plan, so this particular check is plan-gated. Do not claim it is enabled. Revisit only if the project plan changes; do not put a Management API token in the repository.

## Security controls now in place

- Public profile SELECT is limited to the intended profile fields; moderation reason/timestamp fields are not exposed.
- Client INSERT/UPDATE access to profiles is limited to public profile fields. Account state and moderation fields are server-managed.
- Restricted/deactivated accounts are rejected by LIVE actions.
- Founder LIVE safety-review actions require MFA.
- Account restriction workflows attempt to remove the account from existing LIVE rooms and end rooms it hosts; incomplete room enforcement is surfaced for operator follow-up.
- Account deletion disconnects active LIVE participation, removes account-owned records and Storage objects, and relies on cascading/nulling foreign keys for related data. Safety, moderation, and support records may be retained with the account identity detached.
- Duplicate pending LIVE Battle invitations are prevented by a partial unique index.
- The two remaining authenticated SECURITY DEFINER RPCs are intentional application functions. They use an empty search_path, require auth.uid(), and are not executable by anon. Keep their authorization checks covered by regression tests.

## Required physical-device acceptance test

Run these on the actual Android phone and a disposable beta test account; mocked browser tests cannot replace them.

1. Open the deployed site in Chrome, install it from the browser prompt/menu, launch from the home screen, close/reopen it, and confirm the session and navigation work.
2. Sign up with a valid invite, confirm the email, sign out, sign in, and complete MFA. Also verify a weak new password is rejected by the app's signup form.
3. Subscribe to push notifications, trigger a real notification, confirm it arrives while the app is closed, then disable notifications and confirm delivery stops.
4. Join an existing LIVE as a viewer; verify audio/video, chat, mute/block/report controls, and clean leave.
5. Use an approved adult test account to start LIVE, invite a guest, send/accept/decline a Battle invitation, and end the broadcast. Verify a non-recipient cannot accept or decline someone else's invitation.
6. Apply a test suspension while the account is connected to a LIVE room. Confirm the participant is removed or the host room ends, and that the account cannot rejoin.
7. Test account deletion only with a disposable account after verifying password and MFA confirmation. Confirm Storage objects, posts, preferences, profile, and Auth account are removed; verify retained audit records no longer reference the deleted user.

Do not open public beta until these checks pass and the independent age-assurance path is implemented.
