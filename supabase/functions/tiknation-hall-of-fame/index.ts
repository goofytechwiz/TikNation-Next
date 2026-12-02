import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://goofytechwiz.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

type Profile = { id: string; username: string | null; display_name: string | null; avatar_url: string | null };
type Metrics = { posts: number; likes: number; comments: number; reposts: number; points: number; recentPoints: number };

async function allRows<T>(load: (from: number, to: number) => Promise<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await load(from, from + 999);
    if (error) throw new Error(error.message);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows;
}
const emptyMetrics = (): Metrics => ({ posts: 0, likes: 0, comments: 0, reposts: 0, points: 0, recentPoints: 0 });
const tierFor = (points: number) => {
  if (points >= 2500) return { name: "Mythic", icon: "✦", next: null, floor: 2500 };
  if (points >= 1000) return { name: "Diamond", icon: "💎", next: 2500, floor: 1000 };
  if (points >= 400) return { name: "Platinum", icon: "🔷", next: 1000, floor: 400 };
  if (points >= 150) return { name: "Gold", icon: "🥇", next: 400, floor: 150 };
  if (points >= 50) return { name: "Silver", icon: "🥈", next: 150, floor: 50 };
  return { name: "Bronze", icon: "🥉", next: 50, floor: 0 };
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const authorization = req.headers.get("Authorization");
    if (!url || !anonKey || !serviceKey || !authorization?.startsWith("Bearer ")) {
      return json({ error: "Please sign in to view the Hall of Fame." }, 401);
    }
    const token = authorization.slice(7).trim();
    const authClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user || authData.user.is_anonymous) {
      return json({ error: "Your session is invalid. Please sign in again." }, 401);
    }
    const viewerId = authData.user.id;
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

    const [profiles, privacy, blocks] = await Promise.all([
      allRows<Profile & { security_state: string; deactivated_at: string | null }>((from, to) =>
        admin.from("profiles").select("id,username,display_name,avatar_url,security_state,deactivated_at")
          .is("deactivated_at", null).eq("security_state", "active").range(from, to)),
      allRows<{ user_id: string; private_account: boolean }>((from, to) =>
        admin.from("tiknation_privacy_settings").select("user_id,private_account").range(from, to)),
      admin.from("user_blocks").select("blocker_id,blocked_id")
        .or(`blocker_id.eq.${viewerId},blocked_id.eq.${viewerId}"),
    ]);
    if (blocks.error) throw new Error(blocks.error.message);
    const privateIds = new Set(privacy.filter((row) => row.private_account).map((row) => row.user_id));
    const blockedIds = new Set<string>();
    for (const row of blocks.data ?? []) {
      blockedIds.add(row.blocker_id === viewerId ? row.blocked_id : row.blocker_id);
    }
    const visibleProfiles = profiles.filter((p) => !privateIds.has(p.id) && !blockedIds.has(p.id));
    const profileMap = new Map(visibleProfiles.map((p) => [p.id, p]));
    const eligibleIds = visibleProfiles.map((p) => p.id);
    const stats = new Map<string, Metrics>(eligibleIds.map((id) => [id, emptyMetrics()]));
    const recentSince = new Date(Date.now() - 30 * 86400000).toISOString();

    if (eligibleIds.length) {
      const posts = await allRows<{ id: string; user_id: string; created_at: string }>((from, to) =>
        admin.from("creator_posts").select("id,user_id,created_at").in("user_id", eligibleIds)
          .eq("status", "published").eq("moderation_hidden", false).range(from, to));
      const ownerByPost = new Map<string, string>();
      for (const post of posts) {
        const m = stats.get(post.user_id);
        if (!m) continue;
        ownerByPost.set(post.id, post.user_id);
        m.posts += 1;
        m.points += 10;
        if (post.created_at >= recentSince) m.recentPoints += 10;
      }
      const postIds = [...ownerByPost.keys()];
      for (let start = 0; start < postIds.length; start += 100) {
        const ids = postIds.slice(start, start + 100);
        const [likes, comments, reposts] = await Promise.all([
          allRows<{ post_id: string; user_id: string; created_at: string }>((from, to) =>
            admin.from("post_likes").select("post_id,user_id,created_at").in("post_id", ids).range(from, to)),
          allRows<{ post_id: string; user_id: string; created_at: string }>((from, to) =>
            admin.from("post_comments").select("post_id,user_id,created_at").in("post_id", ids)
              .eq("moderation_hidden", false).range(from, to)),
          allRows<{ post_id: string; user_id: string; created_at: string }>((from, to) =>
            admin.from("creator_post_reposts").select("post_id,user_id,created_at").in("post_id", ids).range(from, to)),
        ]);
        for (const event of likes) {
          const owner = ownerByPost.get(event.post_id), m = owner ? stats.get(owner) : null;
          if (!m || event.user_id === owner) continue;
          m.likes += 1; m.points += 2;
          if (event.created_at >= recentSince) m.recentPoints += 2;
        }
        for (const event of comments) {
          const owner = ownerByPost.get(event.post_id), m = owner ? stats.get(owner) : null;
          if (!m || event.user_id === owner) continue;
          m.comments += 1; m.points += 3;
          if (event.created_at >= recentSince) m.recentPoints += 3;
        }
        for (const event of reposts) {
          const owner = ownerByPost.get(event.post_id), m = owner ? stats.get(owner) : null;
          if (!m || event.user_id === owner) continue;
          m.reposts += 1; m.points += 4;
          if (event.created_at >= recentSince) m.recentPoints += 4;
        }
      }
    }

    const gifts = await allRows<{ sender_id: string; coin_cost: number; created_at: string }>((from, to) =>
      admin.from("gift_transactions").select("sender_id,coin_cost,created_at")
        .not("recipient_credited_at", "is", null).range(from, to));
    const now = Date.now();
    const periods = {
      week: new Date(now - 7 * 86400000).toISOString(),
      month: new Date(now - 30 * 86400000).toISOString(),
    };
    const giftTotals = {
      week: new Map<string, { coins: number; gifts: number }>(),
      month: new Map<string, { coins: number; gifts: number }>(),
      all: new Map<string, { coins: number; gifts: number }>(),
    };
    for (const gift of gifts) {
      if (!profileMap.has(gift.sender_id)) continue;
      const cost = Math.max(0, Number(gift.coin_cost) || 0);
      for (const key of ["all", "month", "week"] as const) {
        if (key !== "all" && gift.created_at < periods[key]) continue;
        const current = giftTotals[key].get(gift.sender_id) ?? { coins: 0, gifts: 0 };
        current.coins += cost; current.gifts += 1;
        giftTotals[key].set(gift.sender_id, current);
      }
    }
    const publicPerson = (id: string) => {
      const p = profileMap.get(id)!;
      return { username: p.username || "creator", display_name: p.display_name || p.username || "TikNation creator",
        avatar_url: p.avatar_url, is_you: id === viewerId };
    };
    const board = (kind: "mvp" | "rising") => [...stats.entries()]
      .filter(([, m]) => kind === "mvp" ? m.points > 0 : m.recentPoints > 0)
      .sort((a, b) => (kind === "mvp" ? b[1].points - a[1].points : b[1].recentPoints - a[1].recentPoints))
      .slice(0, 10)
      .map(([id, m], index) => ({ ...publicPerson(id), position: index + 1,
        score: kind === "mvp" ? m.points : m.recentPoints,
        posts: m.posts, likes: m.likes, comments: m.comments, reposts: m.reposts }));
    const giftBoard = (period: "week" | "month" | "all") => [...giftTotals[period].entries()]
      .filter(([, v]) => v.coins > 0)
      .sort((a, b) => b[1].coins - a[1].coins)
      .slice(0, 10)
      .map(([id, v], index) => ({ ...publicPerson(id), position: index + 1, coins: v.coins, gifts: v.gifts }));
    const mine = stats.get(viewerId) ?? emptyMetrics();
    return json({
      success: true, generated_at: new Date().toISOString(),
      own_rank: { points: mine.points, tier: tierFor(mine.points), posts: mine.posts, likes: mine.likes,
        comments: mine.comments, reposts: mine.reposts },
      mvp: board("mvp"), rising: board("rising"),
      gifter: { week: giftBoard("week"), month: giftBoard("month"), all: giftBoard("all") },
      notices: { gifts_are_test_coins: true, no_cash_value: true },
    });
  } catch (error) {
    console.error("Hall of Fame load failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "The Hall of Fame could not be loaded right now. Please try again." }, 500);
  }
});
