import { createClient } from "npm:@supabase/supabase-js@2";
import { RoomServiceClient } from "npm:livekit-server-sdk@2";

const ORIGIN = "https://goofytechwiz.github.io";
const ADMIN_EMAIL = "tiknationstudio@gmail.com";
const corsHeaders = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
});
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST requests only." }, 405);
  const origin = req.headers.get("origin");
  if (origin && origin !== ORIGIN) return json({ error: "This origin is not allowed." }, 403);
  const header = req.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return json({ error: "Sign in to use TikNation Safety." }, 401);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anon || !service) return json({ error: "Safety service is not configured." }, 503);
    const token = header.slice(7).trim();
    const auth = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await auth.auth.getUser(token);
    const user = authData?.user;
    if (authError || !user) return json({ error: "Your session expired. Sign in again." }, 401);
    const { data: claims, error: claimsError } = await auth.auth.getClaims(token);
    if (claimsError) return json({ error: "Your session could not be verified." }, 401);
    const isFounder = (user.email ?? "").trim().toLowerCase() === ADMIN_EMAIL && claims?.claims?.aal === "aal2";
    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const livekitUrl = Deno.env.get("LIVEKIT_URL");
    const livekitApiKey = Deno.env.get("LIVEKIT_API_KEY");
    const livekitApiSecret = Deno.env.get("LIVEKIT_API_SECRET");
    const livekitReady = !!(livekitUrl && livekitApiKey && livekitApiSecret);
    const rooms = livekitReady
      ? new RoomServiceClient(livekitUrl!.replace(/^wss:/i, "https:").replace(/^ws:/i, "http:"), livekitApiKey!, livekitApiSecret!)
      : null;

    const raw = await req.text();
    if (raw.length > 6000) return json({ error: "Request is too large." }, 413);
    let body: Obj;
    try { const parsed = JSON.parse(raw); if (!isObj(parsed)) return json({ error: "Invalid request." }, 400); body = parsed; }
    catch { return json({ error: "Invalid request." }, 400); }
    const action = typeof body.action === "string" ? body.action : "";

    if (action === "report") {
      const type = typeof body.case_type === "string" ? body.case_type : "";
      const summary = typeof body.summary === "string" ? body.summary.trim().slice(0, 1200) : "";
      if (!["compromised_account", "suspected_bot", "spam_or_scam", "impersonation", "other", "child_safety"].includes(type))
        return json({ error: "Choose a valid safety issue." }, 400);
      if (summary.length < 8) return json({ error: "Please describe what happened (at least 8 characters)." }, 400);
      const childSafety = type === "child_safety";
      const evidenceUrlRaw = typeof body.evidence_url === "string" ? body.evidence_url.trim().slice(0, 500) : "";
      let evidenceUrl: string | null = null;
      if (evidenceUrlRaw) {
        try {
          const parsedEvidenceUrl = new URL(evidenceUrlRaw);
          if (parsedEvidenceUrl.protocol !== "https:" || parsedEvidenceUrl.origin !== ORIGIN || !parsedEvidenceUrl.pathname.startsWith("/TikNation/next-rebuild/") || parsedEvidenceUrl.username || parsedEvidenceUrl.password)
            return json({ error: "For this report, link only to the relevant TikNation post or profile inside TikNation." }, 400);
          evidenceUrl = parsedEvidenceUrl.toString();
        } catch {
          return json({ error: "Enter a valid HTTPS link, or leave the evidence link blank." }, 400);
        }
      }

      const rateHashBytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("tiknation-safety-report:" + user.id)));
      const rateHash = Array.from(rateHashBytes).map((b) => b.toString(16).padStart(2, "0")).join("");
      const { data: rateRows, error: rateError } = await admin.rpc("tiknation_check_login_rate_limit", {
        p_key_hash: rateHash, p_max_attempts: 3, p_window_seconds: 900,
      });
      if (rateError) return json({ error: "Safety reporting is temporarily unavailable. Please try again later." }, 503);
      if (rateRows?.[0]?.allowed !== true) return json({ error: "Too many reports from this account. Please wait before sending another." }, 429);

      const compromise = type === "compromised_account";
      const username = typeof body.username === "string" ? body.username.trim().replace(/^@/, "").slice(0, 24) : "";
      let targetId: string | null = compromise ? user.id : null;
      let targetUsername: string | null = compromise ? null : (username || null);
      if (!compromise && username) {
        const { data: target } = await admin.from("profiles").select("id,username").ilike("username", username).limit(1).maybeSingle();
        if (target) { targetId = target.id; targetUsername = target.username; }
      }
      const confirmLock = compromise && body.confirm_lock === true;
      const { data: caseRow, error: insertError } = await admin.from("account_safety_cases").insert({
        reporter_id: user.id, target_user_id: targetId, target_username: targetUsername,
        case_type: type, source: compromise ? "owner_report" : "community_report",
        risk_level: compromise && confirmLock ? "critical" : childSafety ? "high" : "moderate",
        status: "new", summary,
        evidence: { submitted_from: "safety_center", reported_content_url: evidenceUrl, priority_reason: childSafety ? "child_safety_review" : null },
        lock_confirmed: confirmLock,
      }).select("id,case_type,status,created_at").single();
      if (insertError || !caseRow) {
        console.error("Safety report insert failed:", insertError?.code ?? "unknown");
        return json({ error: "Your report could not be saved. Please try again." }, 500);
      }

      let protectedNow = false;
      if (confirmLock) {
        const { error: banError } = await admin.auth.admin.updateUserById(user.id, { ban_duration: "1h" });
        if (!banError) {
          const { error: profileError } = await admin.from("profiles").update({
            deactivated_at: new Date().toISOString(),
            security_state: "protected",
            security_state_reason: "owner_reported_compromise",
            security_state_updated_at: new Date().toISOString(),
          }).eq("id", user.id);
          protectedNow = !profileError;
          if (protectedNow) {
            if (rooms) {
              const { data: activeSessions, error: sessionsError } = await admin
                .from("live_sessions").select("id,room_name,creator_id").eq("status", "live");
              if (sessionsError) {
                console.error("Emergency protection LIVE session lookup failed:", sessionsError.code);
              } else {
                for (const session of activeSessions ?? []) {
                  try {
                    if (session.creator_id === user.id) {
                      await rooms.deleteRoom(session.room_name);
                      await admin.from("live_sessions").update({ status: "ended", ended_at: new Date().toISOString() })
                        .eq("id", session.id).eq("status", "live");
                    } else {
                      await rooms.removeParticipant(session.room_name, user.id).catch(() => {});
                    }
                  } catch (roomError) {
                    console.error("Emergency protection LIVE disconnect failed:", session.id,
                      roomError instanceof Error ? roomError.message : "unknown");
                  }
                }
              }
            }
            await admin.from("account_safety_cases").update({ status: "protected", updated_at: new Date().toISOString() }).eq("id", caseRow.id);
            await admin.from("moderation_audit").insert({
              actor_id: user.id, action: "owner_requested_emergency_protection",
              target_type: "user", target_id: user.id,
              details: { case_id: caseRow.id, auth_ban_duration: "1h", profile_hidden: true },
            });
          }
        }
      }
      return json({
        success: true, case_id: caseRow.id, protected: protectedNow,
        message: protectedNow
          ? "Your report is recorded. TikNation has temporarily protected and hidden your account for one hour while the recovery process is reviewed. Access tokens already issued may remain valid until they expire."
          : childSafety
            ? "Your child-safety report has been recorded for priority review. This is an allegation, not a finding; no account is automatically restricted because of a report."
            : "Your report is safely recorded for review. No account lock was confirmed, so please secure your email and use password recovery if you suspect someone else has access.",
      });
    }

    if (action === "submit_recovery") {
      const reason = typeof body.reason === "string" ? body.reason.trim().slice(0,1200) : "";
      const contact = typeof body.contact_method === "string" ? body.contact_method.trim().slice(0,200) : null;
      if (reason.length < 20) return json({ error: "Please describe the compromise in at least 20 characters." }, 400);
      const rateBytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("tiknation-recovery:" + user.id)));
      const rateHash = Array.from(rateBytes).map((b)=>b.toString(16).padStart(2,"0")).join("");
      const {data:rateRows,error:rateError}=await admin.rpc("tiknation_check_login_rate_limit",{p_key_hash:rateHash,p_max_attempts:2,p_window_seconds:3600});
      if(rateError)return json({error:"Recovery requests are temporarily unavailable."},503);
      if(rateRows?.[0]?.allowed!==true)return json({error:"You have reached the recovery request limit. Please wait before submitting again."},429);
      const {data:existing,error:existingError}=await admin.from("account_recovery_requests").select("id,status").eq("account_id",user.id).in("status",["submitted","under_review","needs_information"]).limit(1);
      if(existingError)return json({error:"Recovery status could not be checked."},503);
      if(existing?.length)return json({error:"You already have an open recovery request. Check its status instead of creating another."},409);
      const {data:row,error}=await admin.from("account_recovery_requests").insert({requester_id:user.id,account_id:user.id,recovery_reason:reason,contact_method:contact,status:"submitted"}).select("id,status,created_at").single();
      if(error||!row)return json({error:"Your recovery request could not be saved."},500);
      await admin.from("moderation_audit").insert({actor_id:user.id,action:"account_recovery_request_submitted",target_type:"user",target_id:user.id,details:{recovery_request_id:row.id}});
      return json({success:true,request:row,message:"Your recovery request was submitted privately. This does not change your password or restore access automatically."});
    }

    if (action === "confirm_recovery") {
      const {data:request,error:requestError}=await admin.from("account_recovery_requests").select("id,status,ownership_verified,recovery_channel_confirmed,account_id").eq("account_id",user.id).eq("status","approved").eq("ownership_verified",true).eq("recovery_channel_confirmed",true).order("created_at",{ascending:false}).limit(1).maybeSingle();
      if(requestError||!request)return json({error:"No approved, verified recovery request was found for this account."},403);
      const logoutResponse=await fetch(url+"/auth/v1/logout?scope=global",{method:"POST",headers:{apikey:anon,Authorization:"Bearer "+token}});
      if(!logoutResponse.ok)return json({error:"We could not revoke all existing sessions. The account remains protected; try again or contact support."},503);
      const {error:unbanError}=await admin.auth.admin.updateUserById(user.id,{ban_duration:"none"});
      if(unbanError)return json({error:"Sessions were revoked, but the account sign-in ban could not be lifted. Contact Support."},500);
      const now=new Date().toISOString();
      const {error:profileError}=await admin.from("profiles").update({deactivated_at:null,security_state:"active",security_state_reason:"verified_account_recovery_completed",security_state_updated_at:now}).eq("id",user.id);
      if(profileError)return json({error:"Sessions were revoked, but account activation failed. Contact TikNation Support immediately."},500);
      const {error:updateError}=await admin.from("account_recovery_requests").update({status:"completed",completed_at:now,updated_at:now,founder_note:"Account holder confirmed recovery while authenticated after credential reset."}).eq("id",request.id);
      if(updateError)return json({error:"Account access was restored, but the recovery record could not be closed. Contact Support."},500);
      const {error:auditError}=await admin.from("moderation_audit").insert({actor_id:user.id,action:"account_recovery_confirmed_by_owner",target_type:"user",target_id:user.id,details:{recovery_request_id:request.id,global_sessions_revoked:true}});
      if(auditError)return json({error:"Recovery completed, but audit logging failed. Contact Support."},500);
      return json({success:true,message:"Recovery confirmed. All refresh sessions have been revoked. Sign in again with your new password."});
    }


    if (action === "advocate_report") {
      const { data: advocate, error: advocateError } = await admin.from("public_child_safety_advocates")
        .select("user_id,username").eq("user_id", user.id).maybeSingle();
      if (advocateError) return json({ error: "Advocate status could not be verified. Please try again." }, 503);
      if (!advocate) return json({ error: "An active Child Safety Advocate designation is required to use this report desk." }, 403);

      const category = typeof body.report_category === "string" ? body.report_category : "";
      const allowedCategories = ["grooming_behavior", "sexual_request", "unexpected_explicit_content", "coercion_or_threat", "off_platform_contact", "suspected_exploitation", "other"];
      if (!allowedCategories.includes(category)) return json({ error: "Choose a valid concern category." }, 400);
      const summary = typeof body.summary === "string" ? body.summary.trim().slice(0, 1200) : "";
      if (summary.length < 20) return json({ error: "Please provide a factual summary of at least 20 characters." }, 400);
      const username = typeof body.username === "string" ? body.username.trim().replace(/^@/, "").slice(0, 24) : "";
      if (!/^[a-zA-Z0-9._]{3,24}$/.test(username)) return json({ error: "Enter the TikNation username connected to the concern." }, 400);

      const evidenceUrlRaw = typeof body.evidence_url === "string" ? body.evidence_url.trim().slice(0, 500) : "";
      let evidenceUrl: string | null = null;
      if (evidenceUrlRaw) {
        try {
          const parsedEvidenceUrl = new URL(evidenceUrlRaw);
          if (parsedEvidenceUrl.protocol !== "https:" || parsedEvidenceUrl.origin !== ORIGIN ||
              !parsedEvidenceUrl.pathname.startsWith("/TikNation/next-rebuild/") ||
              parsedEvidenceUrl.username || parsedEvidenceUrl.password) {
            return json({ error: "Only a relevant TikNation post or profile link can be attached to this report." }, 400);
          }
          evidenceUrl = parsedEvidenceUrl.toString();
        } catch {
          return json({ error: "Enter a valid TikNation HTTPS link, or leave the link blank." }, 400);
        }
      }

      const observedAt = typeof body.observed_at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.observed_at)
        ? body.observed_at : null;
      if (body.observed_at && !observedAt) return json({ error: "Choose a valid observation date." }, 400);
      if (observedAt && new Date(observedAt + "T00:00:00Z").getTime() > Date.now() + 86400000)
        return json({ error: "The observation date cannot be in the future." }, 400);

      const rateBytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("tiknation-advocate-report:" + user.id)));
      const rateHash = Array.from(rateBytes).map((b) => b.toString(16).padStart(2, "0")).join("");
      const { data: rateRows, error: rateError } = await admin.rpc("tiknation_check_login_rate_limit", {
        p_key_hash: rateHash, p_max_attempts: 5, p_window_seconds: 3600,
      });
      if (rateError) return json({ error: "Advocate reporting is temporarily unavailable. Please try again later." }, 503);
      if (rateRows?.[0]?.allowed !== true) return json({ error: "You have reached the hourly report limit. Please wait before submitting another." }, 429);

      const { data: target } = await admin.from("profiles").select("id,username")
        .ilike("username", username).limit(1).maybeSingle();
      const { data: caseRow, error: insertError } = await admin.from("account_safety_cases").insert({
        reporter_id: user.id, target_user_id: target?.id ?? null, target_username: target?.username ?? username,
        case_type: "child_safety", source: "community_report", risk_level: "high", status: "new",
        summary,
        evidence: {
          submitted_from: "advocate_portal", advocate_submission: true,
          advocate_username: advocate.username, report_category: category,
          reported_content_url: evidenceUrl, observed_at: observedAt,
          priority_reason: "child_safety_advocate_report",
        },
        lock_confirmed: false,
      }).select("id,created_at,status,risk_level,target_username,summary").single();
      if (insertError || !caseRow) {
        console.error("Advocate safety report insert failed:", insertError?.code ?? "unknown");
        return json({ error: "Your report could not be saved. Please try again." }, 500);
      }
      const { error: auditError } = await admin.from("moderation_audit").insert({
        actor_id: user.id, action: "child_safety_advocate_report_submitted",
        target_type: "account_safety_case", target_id: caseRow.id,
        details: { report_category: category, content_link_attached: !!evidenceUrl, observed_at: observedAt },
      });
      if (auditError) {
        console.error("Advocate report audit insert failed:", auditError.code ?? "unknown");
        return json({ success: true, report: caseRow, warning: "The report was saved, but its audit event needs administrator attention." }, 202);
      }
      return json({ success: true, report: caseRow, message: "Your private report has been submitted for TikNation review. A report is an allegation, not a finding; no account is automatically restricted." });
    }

    if (action === "list_my_advocate_reports") {
      const { data: advocate, error: advocateError } = await admin.from("public_child_safety_advocates")
        .select("user_id").eq("user_id", user.id).maybeSingle();
      if (advocateError) return json({ error: "Advocate status could not be verified." }, 503);
      if (!advocate) return json({ error: "An active Child Safety Advocate designation is required." }, 403);
      const { data, error } = await admin.from("account_safety_cases")
        .select("id,created_at,status,risk_level,target_username,summary,evidence")
        .eq("reporter_id", user.id).eq("case_type", "child_safety")
        .order("created_at", { ascending: false }).limit(50);
      if (error) return json({ error: "Your report history could not be loaded." }, 500);
      const reports = (data ?? []).filter((row) => row.evidence?.submitted_from === "advocate_portal")
        .map((row) => ({ id: row.id, created_at: row.created_at, status: row.status,
          risk_level: row.risk_level, target_username: row.target_username, summary: row.summary }));
      return json({ success: true, reports });
    }

    if (!isFounder) return json({ error: "Founder access with completed two-step verification is required for this action." }, 403);

    if (action === "list_recovery") {
      const {data,error}=await admin.from("account_recovery_requests").select("id,created_at,updated_at,requester_id,account_id,status,recovery_reason,contact_method,founder_note,reviewed_at,completed_at").order("created_at",{ascending:false}).limit(100);
      if(error)return json({error:"Recovery requests could not be loaded."},500);
      const ids=[...new Set((data??[]).map(r=>r.account_id))];
      const {data:profiles}=ids.length?await admin.from("profiles").select("id,username,display_name,security_state").in("id",ids):{data:[]};
      const pmap=new Map((profiles??[]).map(p=>[p.id,p]));
      const historyMap=new Map<string,unknown[]>();
      for(const accountId of ids){
        const {data:history,error:historyError}=await admin.rpc("tiknation_get_recovery_contact_history",{p_user_id:accountId});
        if(historyError){console.error("Recovery contact history lookup failed:",historyError.code??"unknown");continue;}
        historyMap.set(accountId,Array.isArray(history)?history:[]);
      }
      return json({success:true,requests:(data??[]).map(r=>({...r,account:pmap.get(r.account_id)??null,contact_history:historyMap.get(r.account_id)??[]}))});
    }

    if (action === "review_recovery") {
      const id=typeof body.request_id==="string"?body.request_id:"";
      const status=typeof body.status==="string"?body.status:"";
      const note=typeof body.note==="string"?body.note.trim().slice(0,1200):"";
      const evidence=typeof body.verification_evidence_note==="string"?body.verification_evidence_note.trim().slice(0,1200):"";
      const method=typeof body.verification_method==="string"?body.verification_method:"";
      const channelConfirmed=body.recovery_channel_confirmed===true;
      const validMethods=["trusted_email_or_phone","recovery_code","account_history_and_content","authorized_representative","other"];
      if(!/^[0-9a-f-]{36}$/i.test(id)||!["under_review","needs_information","approved","rejected","completed"].includes(status)) return json({error:"Invalid recovery review."},400);
      if(["approved","completed","rejected"].includes(status)&&note.length<12) return json({error:"A clear review note (at least 12 characters) is required for this decision."},400);
      if(["approved","completed"].includes(status)&&(!validMethods.includes(method)||evidence.length<30||!channelConfirmed)) return json({error:"Ownership evidence, a verification method, and confirmation that the recovery channel is controlled are required before approval."},400);
      const verification=["approved","completed"].includes(status);
      const now=new Date().toISOString();
      const {data,error}=await admin.from("account_recovery_requests").update({status,founder_note:note||null,reviewed_by:user.id,reviewed_at:now,updated_at:now,completed_at:status==="completed"?now:null,ownership_verified:verification,verification_method:verification?method:null,verified_at:verification?now:null,verification_evidence_note:verification?evidence:null,recovery_channel_confirmed_at:verification?now:null,recovery_channel_confirmed:verification}).eq("id",id).select("id,status,account_id,ownership_verified,verification_method,verified_at,recovery_channel_confirmed").maybeSingle();
      if(error||!data)return json({error:"The recovery request could not be updated."},500);
      const {error:auditError}=await admin.from("moderation_audit").insert({actor_id:user.id,action:"account_recovery_reviewed",target_type:"account_recovery_request",target_id:id,details:{status,note,account_id:data.account_id,verification_method:method,verification_evidence_note:evidence,recovery_channel_confirmed:channelConfirmed}});
      if(auditError)return json({error:"Request updated, but audit logging failed. Stop and contact the project owner."},500);
      return json({success:true,request:data});
    }


    if (action === "list_cases") {
      const { data, error } = await admin.from("account_safety_cases")
        .select("id,created_at,updated_at,reporter_id,target_user_id,target_username,case_type,source,risk_level,status,summary,evidence,assigned_to,resolution_note,lock_confirmed")
        .neq("case_type", "child_safety")
        .order("created_at", { ascending: false }).limit(100);
      if (error) return json({ error: "Safety cases could not be loaded." }, 500);
      const ids = [...new Set((data ?? []).flatMap((row) => [row.reporter_id, row.target_user_id]).filter(Boolean))];
      const { data: profiles } = ids.length
        ? await admin.from("profiles").select("id,username,display_name,security_state,deactivated_at").in("id", ids)
        : { data: [] };
      const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
      return json({ success: true, cases: (data ?? []).map((row) => ({
        ...row, reporter: profileMap.get(row.reporter_id) ?? null,
        target: profileMap.get(row.target_user_id) ?? null,
      })) });
    }

    if (action === "list_child_safety_cases") {
      const { data, error } = await admin.from("account_safety_cases")
        .select("id,created_at,updated_at,reporter_id,target_user_id,target_username,case_type,source,risk_level,status,summary,evidence,assigned_to,resolution_note,lock_confirmed,resolved_by,resolved_at,retention_review_due_at,retention_hold,retention_reviewed_at,retention_review_note")
        .eq("case_type", "child_safety")
        .order("created_at", { ascending: false }).limit(100);
      if (error) return json({ error: "Child-safety cases could not be loaded." }, 500);
      const rows = data ?? [];
      const ids = [...new Set(rows.flatMap((row) => [row.reporter_id, row.target_user_id, row.assigned_to].filter(Boolean)))];
      const caseIds = rows.map((row) => row.id);
      const { data: profiles } = ids.length
        ? await admin.from("profiles").select("id,username,display_name,security_state,deactivated_at").in("id", ids)
        : { data: [] };
      const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
      const { data: reviewAudit, error: reviewAuditError } = caseIds.length
        ? await admin.from("moderation_audit").select("id,actor_id,action,target_type,target_id,details,created_at")
            .eq("target_type", "account_safety_case").in("target_id", caseIds)
            .order("created_at", { ascending: false }).limit(500)
        : { data: [], error: null };
      if (reviewAuditError) return json({ error: "Child-safety review history could not be loaded." }, 500);
      const targetIds = [...new Set(rows.map((row) => row.target_user_id).filter(Boolean))];
      const { data: accountAudit, error: accountAuditError } = targetIds.length
        ? await admin.from("moderation_audit").select("id,actor_id,action,target_type,target_id,details,created_at")
            .eq("target_type", "user").in("target_id", targetIds)
            .in("action", ["protect_account", "restore_account", "suspend_account", "ban_account"])
            .order("created_at", { ascending: false }).limit(500)
        : { data: [], error: null };
      if (accountAuditError) return json({ error: "Child-safety enforcement history could not be loaded." }, 500);
      const auditRows = [...(reviewAudit ?? []), ...(accountAudit ?? [])];
      const historyByCase = new Map<string, unknown[]>();
      for (const row of rows) {
        const history = auditRows.filter((entry) =>
          entry.target_type === "account_safety_case"
            ? entry.target_id === row.id
            : entry.details?.case_id === row.id
        ).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        historyByCase.set(row.id, history);
      }
      return json({
        success: true,
        cases: rows.map((row) => ({
          ...row,
          reporter: profileMap.get(row.reporter_id) ?? null,
          target: profileMap.get(row.target_user_id) ?? null,
          review_history: historyByCase.get(row.id) ?? [],
        })),
      });
    }

    if (action === "assign_child_safety_case") {
      const caseId = typeof body.case_id === "string" ? body.case_id : "";
      if (!/^[0-9a-f-]{36}$/i.test(caseId)) return json({ error: "Invalid child-safety case." }, 400);
      const { data: existing, error: findError } = await admin.from("account_safety_cases")
        .select("id,case_type,assigned_to").eq("id", caseId).maybeSingle();
      if (findError || !existing || existing.case_type !== "child_safety")
        return json({ error: "The child-safety case could not be found." }, 404);
      const { data, error } = await admin.from("account_safety_cases")
        .update({ assigned_to: user.id, updated_at: new Date().toISOString() })
        .eq("id", caseId).select("id,assigned_to,status").single();
      if (error || !data) return json({ error: "The case could not be assigned." }, 500);
      const { error: auditError } = await admin.from("moderation_audit").insert({
        actor_id: user.id, action: "child_safety_case_assigned", target_type: "account_safety_case",
        target_id: caseId, details: { assigned_to: user.id, previous_assignee: existing.assigned_to ?? null },
      });
      if (auditError) {
        await admin.from("account_safety_cases").update({ assigned_to: existing.assigned_to ?? null }).eq("id", caseId);
        return json({ error: "Assignment was not retained because its audit record could not be saved." }, 500);
      }
      return json({ success: true, case: data, message: "Case assigned to the Founder review queue." });
    }

    if (action === "record_child_safety_escalation") {
      const caseId = typeof body.case_id === "string" ? body.case_id : "";
      const agency = typeof body.agency === "string" ? body.agency : "";
      const referralDate = typeof body.referral_date === "string" ? body.referral_date : "";
      const reference = typeof body.reference === "string" ? body.reference.trim().slice(0, 100) : "";
      const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";
      const allowedAgencies = ["ncmec_cybertipline", "law_enforcement", "child_protection", "emergency_services", "other_official_authority"];
      const referralDateValue = new Date(referralDate + "T00:00:00Z");
      const validReferralDate = /^\d{4}-\d{2}-\d{2}$/.test(referralDate) &&
        Number.isFinite(referralDateValue.getTime()) && referralDateValue.toISOString().slice(0, 10) === referralDate;
      if (!/^[0-9a-f-]{36}$/i.test(caseId) || !allowedAgencies.includes(agency) ||
          !validReferralDate || referralDateValue.getTime() > Date.now() + 86400000 || note.length < 12 ||
          body.confirmed_external_submission !== true) {
        return json({ error: "Confirm an actual referral to an official authority, choose its type and date, and add a brief non-sensitive note." }, 400);
      }
      const { data: existing, error: findError } = await admin.from("account_safety_cases")
        .select("id,case_type,evidence").eq("id", caseId).maybeSingle();
      if (findError || !existing || existing.case_type !== "child_safety")
        return json({ error: "The child-safety case could not be found." }, 404);
      const oldEvidence = isObj(existing.evidence) ? existing.evidence : {};
      const nextEvidence = { ...oldEvidence, external_referral: {
        agency, referral_date: referralDate, reference: reference || null, note,
        recorded_by: user.id, recorded_at: new Date().toISOString(),
      }};
      const { data, error } = await admin.from("account_safety_cases")
        .update({ evidence: nextEvidence, updated_at: new Date().toISOString() })
        .eq("id", caseId).select("id,status,evidence").single();
      if (error || !data) return json({ error: "The referral record could not be saved." }, 500);
      const { error: auditError } = await admin.from("moderation_audit").insert({
        actor_id: user.id, action: "child_safety_external_referral_recorded",
        target_type: "account_safety_case", target_id: caseId,
        details: { agency, referral_date: referralDate, reference_recorded: !!reference },
      });
      if (auditError) {
        await admin.from("account_safety_cases").update({ evidence: oldEvidence }).eq("id", caseId);
        return json({ error: "The referral record was rolled back because its audit event could not be saved." }, 500);
      }
      return json({ success: true, case: { id: data.id, status: data.status }, message: "External referral details recorded. TikNation did not contact the authority or transmit case material." });
    }

    if (action === "set_child_safety_retention") {
      const caseId = typeof body.case_id === "string" ? body.case_id : "";
      const hold = body.hold === true;
      const dueDate = typeof body.review_due_date === "string" ? body.review_due_date : "";
      const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";
      const dueValue = dueDate ? new Date(dueDate + "T00:00:00Z") : null;
      const validDueDate = !dueDate || (/^\d{4}-\d{2}-\d{2}$/.test(dueDate) &&
        Number.isFinite(dueValue?.getTime()) && dueValue?.toISOString().slice(0, 10) === dueDate);
      if (!/^[0-9a-f-]{36}$/i.test(caseId) || !validDueDate || note.length < 12) {
        return json({ error: "Choose a valid review date if needed and enter a brief retention decision note." }, 400);
      }
      const { data: existing, error: findError } = await admin.from("account_safety_cases")
        .select("id,case_type,retention_review_due_at,retention_hold,retention_reviewed_at,retention_review_note")
        .eq("id", caseId).maybeSingle();
      if (findError || !existing || existing.case_type !== "child_safety")
        return json({ error: "The child-safety case could not be found." }, 404);
      const now = new Date().toISOString();
      const updates = {
        retention_hold: hold,
        retention_review_due_at: dueDate ? dueValue?.toISOString() : null,
        retention_reviewed_at: now,
        retention_review_note: note,
        updated_at: now,
      };
      const { data, error } = await admin.from("account_safety_cases")
        .update(updates).eq("id", caseId)
        .select("id,retention_hold,retention_review_due_at,retention_reviewed_at,retention_review_note").single();
      if (error || !data) return json({ error: "The retention review could not be saved." }, 500);
      const { error: auditError } = await admin.from("moderation_audit").insert({
        actor_id: user.id, action: "child_safety_retention_reviewed",
        target_type: "account_safety_case", target_id: caseId,
        details: { hold, review_due_date: dueDate || null, note },
      });
      if (auditError) {
        await admin.from("account_safety_cases").update({
          retention_review_due_at: existing.retention_review_due_at,
          retention_hold: existing.retention_hold,
          retention_reviewed_at: existing.retention_reviewed_at,
          retention_review_note: existing.retention_review_note,
        }).eq("id", caseId);
        return json({ error: "Retention settings were rolled back because the audit event could not be saved." }, 500);
      }
      return json({ success: true, retention: data, message: "Retention review saved. No records were automatically deleted." });
    }

    if (action === "review_case") {
      const caseId = typeof body.case_id === "string" ? body.case_id : "";
      const status = typeof body.status === "string" ? body.status : "";
      const note = typeof body.note === "string" ? body.note.trim().slice(0, 1200) : "";
      if (!/^[0-9a-f-]{36}$/i.test(caseId) || !["monitoring", "under_review", "resolved", "false_positive"].includes(status))
        return json({ error: "Invalid case review." }, 400);
      if (["resolved", "false_positive"].includes(status) && note.length < 12)
        return json({ error: "A clear review outcome note (at least 12 characters) is required." }, 400);
      const { data, error } = await admin.from("account_safety_cases").update({
        status, resolution_note: note || null, updated_at: new Date().toISOString(),
        resolved_by: ["resolved", "false_positive"].includes(status) ? user.id : null,
        resolved_at: ["resolved", "false_positive"].includes(status) ? new Date().toISOString() : null,
      }).eq("id", caseId).select("id,status,target_user_id").maybeSingle();
      if (error || !data) return json({ error: "The safety case could not be updated." }, 500);
      if (status === "false_positive" && data.target_user_id) {
        const { data: targetProfile } = await admin.from("profiles").select("security_state").eq("id", data.target_user_id).maybeSingle();
        if (targetProfile?.security_state === "protected") {
          const { error: unbanError } = await admin.auth.admin.updateUserById(data.target_user_id, { ban_duration: "none" });
          if (unbanError) return json({ error: "The case was marked false positive, but the account lock could not be lifted. Restore it manually from this case." }, 500);
          const { error: restoreError } = await admin.from("profiles").update({
            deactivated_at: null, security_state: "active", security_state_reason: "false_positive_review",
            security_state_updated_at: new Date().toISOString(),
          }).eq("id", data.target_user_id);
          if (restoreError) return json({ error: "The account sign-in lock was lifted, but its profile remains protected. Review the account immediately." }, 500);
        }
      }
      const { error: auditError } = await admin.from("moderation_audit").insert({
        actor_id: user.id, action: "safety_case_reviewed", target_type: "account_safety_case",
        target_id: caseId, details: { status, note: note || null, target_user_id: data.target_user_id },
      });
      if (auditError) return json({ error: "Case updated, but audit logging failed. Stop and contact the project owner." }, 500);
      return json({ success: true, case: data });
    }

    if (action === "protect_account" || action === "restore_account" || action === "suspend_account" || action === "ban_account") {
      const caseId = typeof body.case_id === "string" ? body.case_id : "";
      const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 500) : "";
      const duration = typeof body.duration === "string" ? body.duration : "24h";
      if (!/^[0-9a-f-]{36}$/i.test(caseId) || reason.length < 12)
        return json({ error: "A valid case and a clear reason (at least 12 characters) are required." }, 400);
      if (action === "suspend_account" && !["1h", "24h", "7d"].includes(duration))
        return json({ error: "Choose a supported suspension length." }, 400);
      if (action === "ban_account" && body.confirm_permanent_ban !== true)
        return json({ error: "Permanent ban requires explicit confirmation." }, 400);
      const { data: safetyCase } = await admin.from("account_safety_cases")
        .select("id,target_user_id,case_type").eq("id", caseId).maybeSingle();
      const targetId = safetyCase?.target_user_id;
      if (!targetId) return json({ error: "This case is not linked to a TikNation account." }, 409);
      let authResult;
      if (action === "restore_account") authResult = await admin.auth.admin.updateUserById(targetId, { ban_duration: "none" });
      else authResult = await admin.auth.admin.updateUserById(targetId, {
        ban_duration: action === "protect_account" ? "1h" : action === "ban_account" ? "876000h" : duration,
      });
      if (authResult.error) return json({ error: "The account's sign-in protection could not be changed." }, 500);
      const isRestore = action === "restore_account";
      const state = isRestore ? "active" : action === "protect_account" ? "protected" : action === "ban_account" ? "banned" : "suspended";
      const { error: profileError } = await admin.from("profiles").update({
        deactivated_at: isRestore ? null : new Date().toISOString(),
        security_state: state, security_state_reason: reason,
        security_state_updated_at: new Date().toISOString(),
      }).eq("id", targetId);
      if (profileError) return json({ error: "Sign-in protection changed, but the profile state did not. Review this case immediately." }, 500);
      const { error: auditError } = await admin.from("moderation_audit").insert({
        actor_id: user.id, action: action, target_type: "user", target_id: targetId,
        details: { case_id: caseId, reason, duration: isRestore ? "none" : action === "protect_account" ? "1h" : action === "ban_account" ? "876000h" : duration },
      });
      if (auditError) return json({ error: "Account state changed, but audit logging failed. Contact the project owner." }, 500);
      if (isRestore || action === "ban_account") {
        await admin.from("account_safety_cases").update({
          status: "resolved", updated_at: new Date().toISOString(), resolved_by: user.id,
          resolved_at: new Date().toISOString(), resolution_note: reason,
        }).eq("id", caseId);
      } else {
        await admin.from("account_safety_cases").update({
          status: action === "protect_account" ? "protected" : "under_review",
          updated_at: new Date().toISOString(), resolution_note: reason,
        }).eq("id", caseId);
      }
      let liveEnforcement: { roomsEnded: number; participantsRemoved: number; failures: number } | null = null;
      if (!isRestore) {
        liveEnforcement = { roomsEnded: 0, participantsRemoved: 0, failures: 0 };
        if (!rooms) {
          liveEnforcement.failures++;
        } else {
          const { data: activeSessions, error: sessionsError } = await admin
            .from("live_sessions")
            .select("id,room_name,creator_id")
            .eq("status", "live");
          if (sessionsError) {
            liveEnforcement.failures++;
          } else {
            for (const session of activeSessions ?? []) {
              try {
                if (session.creator_id === targetId) {
                  await rooms.deleteRoom(session.room_name);
                  const { error: endError } = await admin.from("live_sessions")
                    .update({ status: "ended", ended_at: new Date().toISOString() })
                    .eq("id", session.id).eq("status", "live");
                  if (endError) liveEnforcement.failures++;
                  else liveEnforcement.roomsEnded++;
                } else {
                  try {
                    await rooms.removeParticipant(session.room_name, targetId);
                    liveEnforcement.participantsRemoved++;
                  } catch (removeError) {
                    // A participant who is not in this room is already safe; count only
                    // confirmed room-removal failures for operator follow-up.
                    const message = removeError instanceof Error ? removeError.message : "";
                    if (!/not found|participant.*not.*found|does not exist/i.test(message)) {
                      liveEnforcement.failures++;
                      console.warn("LIVE participant removal needs follow-up:", session.id, message.slice(0, 160));
                    }
                  }
                }
              } catch (roomError) {
                liveEnforcement.failures++;
                console.error("LIVE suspension enforcement failed:", session.id,
                  roomError instanceof Error ? roomError.message : "unknown");
              }
            }
          }
        }
      }
      const { error: enforcementAuditError } = await admin.from("moderation_audit").insert({
        actor_id: user.id, action: "live_access_enforcement_after_account_restriction",
        target_type: "user", target_id: targetId,
        details: { case_id: caseId, action, live_enforcement: liveEnforcement },
      });
      if (enforcementAuditError) console.error("LIVE enforcement audit write failed:", enforcementAuditError.code ?? "unknown");
      return json({
        success: true, action, security_state: state, live_enforcement: liveEnforcement,
        warning: liveEnforcement?.failures
          ? "The account is restricted, but one or more existing LIVE connections need operator follow-up. New LIVE access is blocked."
          : undefined,
      }, liveEnforcement?.failures ? 202 : 200);
    }

    return json({ error: "Unsupported safety action." }, 400);
  } catch (error) {
    console.error("TikNation Safety request failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "The safety request could not be completed." }, 500);
  }
});