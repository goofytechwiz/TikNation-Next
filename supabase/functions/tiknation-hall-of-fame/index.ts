import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://goofytechwiz.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});
type Profile = { id: string; username: string | null; display_name: string | null; avatar_url: string | null; security_state: string; deactivated_at: string | null; created_at: string };
type Metric = { posts: number; likes: number; comments: number; reposts: number; points: number; recent: number; seasonPoints: number; seasonRecent: number; seasonComments: number; previousPoints: number; previousRecent: number; previousComments: number };
async function allRows<T>(load: (from: number, to: number) => Promise<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const result = await load(from, from + 999);
    if (result.error) throw new Error(result.error.message);
    const page = result.data ?? [];
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows;
}
function blank(): Metric { return { posts: 0, likes: 0, comments: 0, reposts: 0, points: 0, recent: 0, seasonPoints: 0, seasonRecent: 0, seasonComments: 0, previousPoints: 0, previousRecent: 0, previousComments: 0 }; }
function seasonWindow(now = new Date()) { const quarter = Math.floor(now.getUTCMonth() / 3); const start = new Date(Date.UTC(now.getUTCFullYear(), quarter * 3, 1)); const end = new Date(Date.UTC(now.getUTCFullYear(), quarter * 3 + 3, 1)); const previousStart = new Date(Date.UTC(now.getUTCFullYear(), quarter * 3 - 3, 1)); return { start: start.toISOString(), end: end.toISOString(), label: "Q" + (quarter + 1) + " " + now.getUTCFullYear(), previousStart: previousStart.toISOString(), previousEnd: start.toISOString(), previousLabel: "Q" + (quarter === 0 ? 4 : quarter) + " " + (quarter === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear()), previousRecentStart: new Date(start.getTime() - 30 * 86400000).toISOString() }; }
function tier(points: number) {
  if (points >= 2500) return { name: "Mythic", icon: "✦", next: null };
  if (points >= 1000) return { name: "Diamond", icon: "💎", next: 2500 };
  if (points >= 400) return { name: "Platinum", icon: "🔷", next: 1000 };
  if (points >= 150) return { name: "Gold", icon: "🥇", next: 400 };
  if (points >= 50) return { name: "Silver", icon: "🥈", next: 150 };
  return { name: "Bronze", icon: "🥉", next: 50 };
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const authorization = req.headers.get("Authorization");
    if (!url || !anon || !service || !authorization?.startsWith("Bearer ")) return json({ error: "Please sign in to view the Hall of Fame." }, 401);
    const auth = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const verified = await auth.auth.getUser(authorization.slice(7).trim());
    if (verified.error || !verified.data.user || verified.data.user.is_anonymous) return json({ error: "Your session is invalid. Please sign in again." }, 401);
    const viewerId = verified.data.user.id;
    let requestedIds: string[] = [];
    try {
      const body = await req.json();
      if (Array.isArray(body?.user_ids)) requestedIds = [...new Set(body.user_ids.filter((id: unknown): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)))].slice(0, 100);
    } catch { /* Optional body: normal Hall of Fame request. */ }
    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const [profiles, privacy, blocksResult] = await Promise.all([
      allRows<Profile>((from, to) => admin.from("profiles").select("id,username,display_name,avatar_url,security_state,deactivated_at,created_at").is("deactivated_at", null).eq("security_state", "active").range(from, to)),
      allRows<{ user_id: string; private_account: boolean; activity_visible: boolean }>((from, to) => admin.from("tiknation_privacy_settings").select("user_id,private_account,activity_visible").range(from, to)),
      allRows<{ blocker_id: string; blocked_id: string }>((from, to) => admin.from("user_blocks").select("blocker_id,blocked_id").range(from, to)),
    ]);
    
    const privateIds = new Set(privacy.filter((x) => x.private_account || !x.activity_visible).map((x) => x.user_id));
    const blockedIds = new Set<string>();
    for (const b of blocksResult) if (b.blocker_id === viewerId || b.blocked_id === viewerId) blockedIds.add(b.blocker_id === viewerId ? b.blocked_id : b.blocker_id);
    const blockedPairs = new Set(blocksResult.map((b) => b.blocker_id + ":" + b.blocked_id));
    const profileCreatedAt = new Map(profiles.map((p) => [p.id, new Date(p.created_at).getTime()]));
    const validEngagement = (actor: string | null, creator: string, at: string) => !!actor && actor !== creator &&
      (profileCreatedAt.get(actor) ?? Date.now()) <= new Date(at).getTime() - 7 * 86400000 &&
      !blockedPairs.has(actor + ":" + creator) && !blockedPairs.has(creator + ":" + actor);
    const visible = profiles.filter((p) => !privateIds.has(p.id) && !blockedIds.has(p.id));
    const profileMap = new Map(visible.map((p) => [p.id, p]));
    const ids = profiles.map((p) => p.id);
    const metrics = new Map<string, Metric>(ids.map((id) => [id, blank()]));
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    const season = seasonWindow();
    if (ids.length) {
      const posts = await allRows<{ id: string; user_id: string; created_at: string }>((from, to) =>
        admin.from("creator_posts").select("id,user_id,created_at").in("user_id", ids).eq("status", "published").eq("moderation_hidden", false).range(from, to));
      const owner = new Map<string, string>();
      for (const post of posts) {
        const m = metrics.get(post.user_id);
        if (!m) continue;
        owner.set(post.id, post.user_id);
        m.posts++; m.points += 10;
        if (post.created_at >= season.start && post.created_at < season.end) { m.seasonPoints += 10; if (post.created_at >= since) m.seasonRecent += 10; }
        if (post.created_at >= since) m.recent += 10;
        if (post.created_at >= season.previousStart && post.created_at < season.previousEnd) { m.previousPoints += 10; if (post.created_at >= season.previousRecentStart) m.previousRecent += 10; }
      }
      const postIds = [...owner.keys()];
      for (let i = 0; i < postIds.length; i += 100) {
        const chunk = postIds.slice(i, i + 100);
        const [likes, comments, reposts] = await Promise.all([
          allRows<{ post_id: string; user_id: string; created_at: string }>((from, to) => admin.from("post_likes").select("post_id,user_id,created_at").in("post_id", chunk).range(from, to)),
          allRows<{ post_id: string; user_id: string; created_at: string }>((from, to) => admin.from("post_comments").select("post_id,user_id,created_at").in("post_id", chunk).eq("moderation_hidden", false).range(from, to)),
          allRows<{ post_id: string; user_id: string; created_at: string }>((from, to) => admin.from("creator_post_reposts").select("post_id,user_id,created_at").in("post_id", chunk).range(from, to)),
        ]);
        const seenLikes = new Set<string>();
        for (const e of likes) { const id = owner.get(e.post_id); const key = e.post_id + ":" + e.user_id; const m = id ? metrics.get(id) : null; if (m && validEngagement(e.user_id,id,e.created_at) && !seenLikes.has(key)) { seenLikes.add(key); m.likes++; m.points += 2; if (e.created_at >= season.start && e.created_at < season.end) { m.seasonPoints += 2; if (e.created_at >= since) m.seasonRecent += 2; } if (e.created_at >= since) m.recent += 2; if (e.created_at >= season.previousStart && e.created_at < season.previousEnd) { m.previousPoints += 2; if (e.created_at >= season.previousRecentStart) m.previousRecent += 2; } } }
        const seenComments = new Set<string>();
        for (const e of comments) { const id = owner.get(e.post_id); const key = e.post_id + ":" + e.user_id; const m = id ? metrics.get(id) : null; if (m && validEngagement(e.user_id,id,e.created_at) && !seenComments.has(key)) { seenComments.add(key); m.comments++; m.points += 3; if (e.created_at >= season.start && e.created_at < season.end) { m.seasonPoints += 3; m.seasonComments++; if (e.created_at >= since) m.seasonRecent += 3; } if (e.created_at >= since) m.recent += 3; if (e.created_at >= season.previousStart && e.created_at < season.previousEnd) { m.previousPoints += 3; m.previousComments++; if (e.created_at >= season.previousRecentStart) m.previousRecent += 3; } } }
        const seenReposts = new Set<string>();
        for (const e of reposts) { const id = owner.get(e.post_id); const key = e.post_id + ":" + e.user_id; const m = id ? metrics.get(id) : null; if (m && validEngagement(e.user_id,id,e.created_at) && !seenReposts.has(key)) { seenReposts.add(key); m.reposts++; m.points += 4; if (e.created_at >= season.start && e.created_at < season.end) { m.seasonPoints += 4; if (e.created_at >= since) m.seasonRecent += 4; } if (e.created_at >= since) m.recent += 4; if (e.created_at >= season.previousStart && e.created_at < season.previousEnd) { m.previousPoints += 4; if (e.created_at >= season.previousRecentStart) m.previousRecent += 4; } } }
      }
    }
    const gifts = await allRows<{ sender_id: string; coin_cost: number; created_at: string }>((from, to) =>
      admin.from("gift_transactions").select("sender_id,coin_cost,created_at").not("recipient_credited_at", "is", null).range(from, to));
    const cutoffs = { week: new Date(Date.now() - 7 * 86400000).toISOString(), month: since };
    const totals = {
      week: new Map<string, { coins: number; gifts: number }>(),
      month: new Map<string, { coins: number; gifts: number }>(),
      all: new Map<string, { coins: number; gifts: number }>(),
    };
    for (const g of gifts) {
      if (!profileMap.has(g.sender_id)) continue;
      for (const key of ["all", "month", "week"] as const) {
        if (key !== "all" && g.created_at < cutoffs[key]) continue;
        const v = totals[key].get(g.sender_id) ?? { coins: 0, gifts: 0 };
        v.coins += Math.max(0, Number(g.coin_cost) || 0); v.gifts++;
        totals[key].set(g.sender_id, v);
      }
    }
    const person = (id: string) => {
      const p = profileMap.get(id)!;
      return { username: p.username || "creator", display_name: p.display_name || p.username || "TikNation creator", avatar_url: p.avatar_url, is_you: id === viewerId };
    };
    const board = (recent: boolean) => [...metrics.entries()].filter(([id, m]) => profileMap.has(id) && (recent ? m.recent > 0 : m.points > 0))
      .sort((a, b) => (recent ? b[1].recent - a[1].recent : b[1].points - a[1].points)).slice(0, 10)
      .map(([id, m], i) => ({ ...person(id), position: i + 1, score: recent ? m.recent : m.points, posts: m.posts, likes: m.likes, comments: m.comments, reposts: m.reposts }));
    const giftBoard = (period: "week" | "month" | "all") => [...totals[period].entries()].filter(([, v]) => v.coins > 0)
      .sort((a, b) => b[1].coins - a[1].coins).slice(0, 10)
      .map(([id, v], i) => ({ ...person(id), position: i + 1, coins: v.coins, gifts: v.gifts }));
    const own = metrics.get(viewerId) ?? blank();
    const awardProfileMap = new Map(profiles.filter((p) => !privateIds.has(p.id)).map((p) => [p.id, p]));
    const seasonal = (field: "seasonPoints" | "seasonRecent" | "seasonComments") => [...metrics.entries()]
      .filter(([id, m]) => profileMap.has(id) && m[field] > 0)
      .sort((a, b) => b[1][field] - a[1][field]).slice(0, 10)
      .map(([id, m], i) => ({ ...person(id), user_id: id, position: i + 1, score: m[field], posts: m.posts, likes: m.likes, comments: m.comments, reposts: m.reposts }));
    const seasonalBoards = { mvp: seasonal("seasonPoints"), rising: seasonal("seasonRecent"), community: seasonal("seasonComments") };
    const previousBoard = (field: "previousPoints" | "previousRecent" | "previousComments") => [...metrics.entries()]
      .filter(([id, m]) => awardProfileMap.has(id) && m[field] > 0)
      .sort((a, b) => b[1][field] - a[1][field] || a[0].localeCompare(b[0]))
      .map(([id, m]) => { const p = awardProfileMap.get(id)!; return { username: p.username || "creator", display_name: p.display_name || p.username || "TikNation creator", avatar_url: p.avatar_url, user_id: id, score: m[field], posts: m.posts, likes: m.likes, comments: m.comments, reposts: m.reposts }; });
    const previousWinners = [
      { award_key: "season-mvp", rows: previousBoard("previousPoints") },
      { award_key: "rising-star", rows: previousBoard("previousRecent") },
      { award_key: "community-champion", rows: previousBoard("previousComments") },
    ];
    const snapshots = previousWinners.filter((x) => x.rows[0]).map((x) => {
      const winner = x.rows[0];
      return { season_key: season.previousLabel, award_key: x.award_key, winner_user_id: winner.user_id,
        winner_username: winner.username, winner_display_name: winner.display_name, winner_avatar_url: winner.avatar_url,
        score: winner.score, metrics: { posts: winner.posts, likes: winner.likes, comments: winner.comments, reposts: winner.reposts } };
    });
    if (snapshots.length) {
      const saved = await admin.from("tiknation_seasonal_awards").upsert(snapshots, { onConflict: "season_key,award_key", ignoreDuplicates: true });
      if (saved.error) throw new Error(saved.error.message);
    }
    const lockedResult = await admin.from("tiknation_seasonal_awards").select("season_key,award_key,winner_user_id,winner_username,winner_display_name,winner_avatar_url,score,metrics,locked_at").order("locked_at", { ascending: false }).limit(100);
    if (lockedResult.error) throw new Error(lockedResult.error.message);
    const lockedAwards = (lockedResult.data ?? []).filter((a) => a.winner_user_id && profileMap.has(a.winner_user_id));
    const awardMeta = (key: string) => key === "season-mvp" ? { title: "Season MVP", icon: "🏆" } : key === "rising-star" ? { title: "Rising Star", icon: "🚀" } : { title: "Community Champion", icon: "💜" };
    const globalSeasonal = (field: "seasonPoints" | "seasonRecent" | "seasonComments") => [...metrics.entries()].filter(([id, m]) => awardProfileMap.has(id) && m[field] > 0).sort((a, b) => b[1][field] - a[1][field] || a[0].localeCompare(b[0])).map(([id, m]) => ({ user_id: id, score: m[field] }));
    const currentAwardLeaders = [
      { key: "season-mvp", title: "Season MVP", icon: "🏆", rows: globalSeasonal("seasonPoints") },
      { key: "rising-star", title: "Rising Star", icon: "🚀", rows: globalSeasonal("seasonRecent") },
      { key: "community-champion", title: "Community Champion", icon: "💜", rows: globalSeasonal("seasonComments") },
    ];
    const awardsFor = (id: string) => [
      ...currentAwardLeaders.filter((award) => award.rows[0]?.user_id === id).map(({ key, title, icon }) => ({ key, title, icon, season: season.label, provisional: true })),
      ...lockedAwards.filter((a) => a.winner_user_id === id).map((a) => ({ key: a.award_key, ...awardMeta(a.award_key), season: a.season_key, provisional: false, locked_at: a.locked_at })),
    ];
    return json({ success: true, generated_at: new Date().toISOString(),
      own_rank: { points: own.points, tier: tier(own.points), posts: own.posts, likes: own.likes, comments: own.comments, reposts: own.reposts },
      rank_profiles: requestedIds.filter((id) => profileMap.has(id)).map((id) => { const score = metrics.get(id)?.points ?? 0; return { user_id: id, points: score, tier: tier(score), awards: awardsFor(id) }; }),
      mvp: board(false), rising: board(true), seasonal: { ...season, boards: seasonalBoards, awards_are_provisional: true, historical: lockedAwards },
      gifter: { week: giftBoard("week"), month: giftBoard("month"), all: giftBoard("all") },
      notices: { gifts_are_test_coins: true, no_cash_value: true, engagement_account_age_days: 7, duplicate_interactions_count_once_per_post: true },
    });
  } catch (error) {
    console.error("Hall of Fame load failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "The Hall of Fame could not be loaded right now. Please try again." }, 500);
  }
});
