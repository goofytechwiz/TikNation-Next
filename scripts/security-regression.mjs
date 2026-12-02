import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const live = readFileSync("supabase/functions/tiknation-live/index.ts", "utf8");
const migration = readFileSync("supabase/migrations/20261201091500_limit_public_profile_select_columns.sql", "utf8");

assert.match(live, /accountProfile\.security_state !== "active"/, "LIVE must reject non-active accounts");
assert.match(live, /accountProfile\.deactivated_at/, "LIVE must reject deactivated accounts");
assert.match(live, /select\("id,session_id,host_id,opponent_id,inviter_id,status"\)/, "Battle decision must load inviter identity");
assert.match(live, /const intendedRecipientId = invite\.inviter_id === invite\.host_id \? invite\.opponent_id : invite\.host_id/, "Only the invited recipient may answer");
assert.match(live, /user\.id !== intendedRecipientId/, "Battle decision must enforce recipient-only consent");
assert.match(live, /verifiedClaims\.aal !== "aal2"/, "All LIVE safety reviewers must use MFA");
assert.match(migration, /REVOKE SELECT ON TABLE public\.profiles FROM anon, authenticated/i, "Public profile table-level SELECT must be revoked");
assert.match(migration, /GRANT SELECT \(id, created_at, username, display_name, bio, avatar_url, banner_url, deactivated_at, security_state\)/i, "Only safe profile columns should be readable");
assert.doesNotMatch(migration, /security_state_reason|security_state_updated_at/i, "Moderation metadata must not be granted");
console.log("TikNation security regression checks passed.");
