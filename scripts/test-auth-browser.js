const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");

(async () => {
  const server = spawn("python", ["-m", "http.server", "4173", "--bind", "127.0.0.1"], { stdio: "ignore" });
  await waitForServer("http://127.0.0.1:4173/next/index.html");
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => {
      window.__mockSignups = [];
      window.__mockMfaRequired = false;
      window.__mockAal2 = false;
      window.__mockSession = null;
      const session = { access_token: "mock-access", refresh_token: "mock-refresh", user: { id: "browser-test-user", email: "browser-test@example.invalid", user_metadata: { username: "BrowserTester" } } };
      const builder = () => {
        const result = { data: [], error: null, count: 0 };
        const target = {};
        return new Proxy(target, {
          get(_obj, key) {
            if (key === "then") return (resolve, reject) => Promise.resolve(result).then(resolve, reject);
            if (key === "maybeSingle" || key === "single") return async () => ({ data: null, error: null });
            if (key === "select" || key === "insert" || key === "update" || key === "upsert" || key === "delete" ||
                key === "eq" || key === "neq" || key === "in" || key === "is" || key === "not" ||
                key === "or" || key === "filter" || key === "match" || key === "order" ||
                key === "limit" || key === "range" || key === "gte" || key === "lte" || key === "ilike") return () => builder();
            return undefined;
          }
        });
      };
      const auth = {
        getSession: async () => ({ data: { session: window.__mockSession }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        signUp: async payload => { window.__mockSignups.push(payload); return { data: { user: { id: "mock-user", email: payload.email }, session: null }, error: null }; },
        signInWithPassword: async () => { window.__mockSession = session; return { data: { session }, error: null }; },
        signOut: async () => { window.__mockSession = null; return { error: null }; },
        resetPasswordForEmail: async () => ({ error: null }),
        updateUser: async () => ({ data: { user: session.user }, error: null }),
        mfa: {
          getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: window.__mockAal2 ? "aal2" : "aal1", nextLevel: window.__mockMfaRequired ? "aal2" : "aal1" }, error: null }),
          listFactors: async () => ({ data: { totp: [{ id: "mock-totp", status: "verified", friendly_name: "Test authenticator" }] }, error: null }),
          challenge: async () => ({ data: { id: "mock-challenge" }, error: null }),
          verify: async ({ code }) => {
            if (code !== "123456") return { data: null, error: { message: "Invalid TOTP code" } };
            window.__mockAal2 = true;
            return { data: {}, error: null };
          }
        }
      };
      window.supabase = {
        createClient: () => ({
          auth,
          from: () => builder(),
          rpc: async () => ({ data: [], error: null }),
          functions: { invoke: async () => ({ data: {}, error: null }) },
          storage: { from: () => ({ upload: async () => ({ data: {}, error: null }), remove: async () => ({ data: {}, error: null }), getPublicUrl: () => ({ data: { publicUrl: "https://example.invalid/image.png" } }), createSignedUrl: async () => ({ data: { signedUrl: "https://example.invalid/signed" }, error: null }) }) }
        })
      };
    });
    await page.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2", route => route.abort());
    await page.goto("http://127.0.0.1:4173/next/index.html", { waitUntil: "domcontentloaded" });
    await page.locator("#tnProfileButton").click();
    const join = page.getByRole("button", { name: /sign in \/ join/i }).first();
    await join.waitFor({ state: "visible", timeout: 20000 });
    await join.click();
    await page.getByRole("button", { name: /new to tiknation\? create an account/i }).click();
    await page.locator("#tikAuthEmail").fill("browser-test@example.invalid");
    await page.locator("#tikAuthUsername").fill("BrowserTester");
    await page.locator("#tikAuthPassword").fill("StrongPassword!2026");
    await page.locator("#tikAuthDob").fill("2018-01-01");
    await page.locator("#tikBetaInviteCode").fill("A".repeat(32));
    await page.getByRole("button", { name: "Create account" }).click();
    await assertText(page, "You must be at least 13");
    assert.equal(await page.evaluate(() => window.__mockSignups.length), 0, "Underage signup must be rejected before calling Auth");

    const thirteenYearsAgo = new Date();
    thirteenYearsAgo.setFullYear(thirteenYearsAgo.getFullYear() - 13);
    const dob = [thirteenYearsAgo.getFullYear(), String(thirteenYearsAgo.getMonth() + 1).padStart(2, "0"), String(thirteenYearsAgo.getDate()).padStart(2, "0")].join("-");
    await page.locator("#tikAuthDob").fill(dob);
    await page.getByRole("button", { name: "Create account" }).click();
    await assertText(page, "Check your email for the confirmation link");
    const signup = await page.evaluate(() => window.__mockSignups[0]);
    assert.equal(signup.email, "browser-test@example.invalid");
    assert.equal(signup.options.data.username, "BrowserTester");
    assert.equal(signup.options.data.beta_invite_code, "A".repeat(32));
    assert.ok(!signup.options.emailRedirectTo.includes("#"), "Email redirect must not contain a URL fragment");

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.evaluate(() => { window.__mockMfaRequired = true; window.__mockAal2 = false; });
    await page.locator("#tnProfileButton").click();
    await page.getByRole("button", { name: /sign in \/ join/i }).first().click();
    await page.locator("#tikAuthEmail").fill("browser-test@example.invalid");
    await page.locator("#tikAuthPassword").fill("StrongPassword!2026");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("heading", { name: "Verify it’s you" }).waitFor({ state: "visible" });
    await assertText(page, "Step 2 of 2");
    await page.locator("#tikMfaCode").fill("000000");
    await page.getByRole("button", { name: "Verify and continue" }).click();
    await assertText(page, "Invalid TOTP code");
    await page.locator("#tikMfaCode").fill("123456");
    await page.getByRole("button", { name: "Verify and continue" }).click();
    await page.getByRole("heading", { name: "Verify it’s you" }).waitFor({ state: "detached" });
    console.log("Passed browser auth tests: underage signup blocked, confirmation-email state shown, invite metadata submitted, MFA challenge enforced, invalid TOTP rejected, valid TOTP accepted.");
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
})().catch(error => { console.error(error); process.exit(1); });

async function assertText(page, expected) {
  await page.getByText(new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")).first().waitFor({ state: "visible", timeout: 10000 });
}

async function waitForServer(url) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error("Local test server did not become ready in time.");
}
