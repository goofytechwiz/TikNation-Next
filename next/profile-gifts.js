(function () {
  "use strict";

  let receiptChannel = null;
  let receiptUserId = null;
  let enginePromise = null;

  const giftStyles = document.createElement("style");
  giftStyles.textContent = `
    #creatorModalGiftPanel{margin:18px 0;padding:16px;border:1px solid #72f5ed55;border-radius:18px;background:radial-gradient(ellipse at 100% 0%,#a58aff20,transparent 50%),linear-gradient(145deg,#15132e,#102536);box-shadow:0 10px 28px #0003}
    .profile-gift-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:13px}
    .profile-gift-head b{font-size:1.02rem;color:#fff}
    .profile-gift-head p{margin:4px 0 0;color:#bdb8d6;font-size:.82rem}
    .profile-gift-balance{display:grid;gap:3px;padding:8px 11px;border:1px solid #72f5ed45;border-radius:12px;color:#aaf8ff;font-size:.75rem}
    .profile-gift-balance strong{font-size:.92rem;color:#fff}
    .profile-gift-categories{display:grid;gap:13px}
    .profile-gift-category h4{margin:0 0 8px;color:#cdbaff;font-size:.75rem;letter-spacing:.12em;text-transform:uppercase}
    .profile-gift-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(105px,1fr));gap:8px}
    .profile-gift-choice{display:grid;justify-items:center;gap:3px;min-width:0;min-height:92px;padding:10px 7px;border:1px solid #ffffff24;border-radius:13px;background:linear-gradient(145deg,#211b3e,#101c2d);color:#fff;font-weight:750;font-size:.76rem;overflow-wrap:anywhere}
    .profile-gift-choice:hover:not(:disabled){border-color:#72f5ed;background:linear-gradient(145deg,#25365a,#172c3d);transform:translateY(-2px)}
    .profile-gift-choice:disabled{opacity:.5}
    .profile-gift-emoji{font-size:1.65rem;line-height:1.2}
    .profile-gift-choice small{color:#8dfaf0;font-size:.72rem}
    .profile-gift-status{min-height:20px;margin:10px 0 0;color:#a9ffdc;font-size:.82rem}
    .profile-gift-status[data-state=error]{color:#ffb9c9}
    @media(max-width:480px){#creatorModalGiftPanel{padding:12px}.profile-gift-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
  `;
  document.head.appendChild(giftStyles);

  const $ = (id) => document.getElementById(id);
  const client = () => (typeof tikSupabase !== "undefined" ? tikSupabase : null);
  const sessionUser = () => (typeof tikSession !== "undefined" ? tikSession?.user || null : null);
  const catalog = () => window.TIKNATION_GIFT_CATALOG || {};

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[ch]);
  }

  function setStatus(panel, message, error) {
    const node = panel?.querySelector("[data-profile-gift-status]");
    if (!node) return;
    node.textContent = message;
    node.dataset.state = error ? "error" : "ok";
  }

  async function giftApi(body) {
    const db = client();
    if (!db) throw new Error("TikNation is not connected. Refresh and try again.");
    const { data, error } = await db.functions.invoke("tiknation-gifts", { body });
    if (error) {
      let message = error.message || "Gifts could not connect.";
      try {
        if (error.context && typeof error.context.json === "function") {
          const response = await error.context.json();
          if (response?.error) message = response.error;
        }
      } catch (_) {}
      throw new Error(message);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }

  async function refreshBalance(panel) {
    const balance = panel?.querySelector("[data-profile-gift-balance]");
    if (!balance || !sessionUser()) return;
    try {
      const result = await giftApi({ action: "balance" });
      balance.textContent = Number(result.balance || 0).toLocaleString() + " test coins";
    } catch (error) {
      balance.textContent = "Balance unavailable";
      setStatus(panel, error.message || "Could not load your test coin balance.", true);
    }
  }

  function loadGiftEngine() {
    if (window.TikNationGiftEngine) return Promise.resolve(window.TikNationGiftEngine);
    if (enginePromise) return enginePromise;
    enginePromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "../next-rebuild/gift-engine.js?v=20261129-profile-gifts";
      script.onload = () => window.TikNationGiftEngine
        ? resolve(window.TikNationGiftEngine)
        : reject(new Error("Gift animation engine did not initialize."));
      script.onerror = () => reject(new Error("Gift animations could not load."));
      document.head.appendChild(script);
    });
    return enginePromise;
  }

  async function showReceivedGift(gift, senderName) {
    const engine = await loadGiftEngine();
    engine.show(gift, {
      meta: "TIKNATION PROFILE GIFT · TEST COINS ONLY",
      duration: gift.style === "grand" ? 7600 : 4300
    });
    if (typeof window.playTikNationGiftSound === "function") {
      try { window.playTikNationGiftSound(gift); } catch (_) {}
    }
    if (typeof window.toast === "function") {
      window.toast("🎁 " + senderName + " sent you " + gift.name + "!");
    }
  }

  async function sendGift(recipientId, giftCode, button) {
    const user = sessionUser();
    const gift = catalog()[giftCode];
    const panel = $("creatorModalGiftPanel");
    if (!user) {
      if (typeof window.openTikAuth === "function") window.openTikAuth();
      else setStatus(panel, "Sign in to send a gift.", true);
      return;
    }
    if (!gift || !recipientId || user.id === recipientId) {
      setStatus(panel, "Choose a valid creator gift.", true);
      return;
    }
    if (!window.crypto?.randomUUID) {
      setStatus(panel, "Please update your browser before sending gifts.", true);
      return;
    }

    const buttons = panel ? Array.from(panel.querySelectorAll("[data-profile-gift-code]")) : [];
    buttons.forEach((item) => { item.disabled = true; });
    if (button) button.textContent = "Sending…";
    setStatus(panel, "Sending " + gift.name + "…", false);

    try {
      const result = await giftApi({
        action: "send",
        recipient_id: recipientId,
        gift_code: giftCode,
        request_id: window.crypto.randomUUID()
      });
      const balance = panel?.querySelector("[data-profile-gift-balance]");
      if (balance) balance.textContent = Number(result.balance || 0).toLocaleString() + " test coins";
      setStatus(panel, "✨ " + gift.name + " sent! The creator will receive a gift notification. Test coins have no cash value.", false);
    } catch (error) {
      setStatus(panel, error.message || "Gift could not be sent. No coins were charged.", true);
    } finally {
      buttons.forEach((item) => { item.disabled = false; });
      if (button) button.textContent = gift.emoji + " " + gift.name + " · " + gift.cost;
    }
  }

  function renderPanel(recipientId) {
    const panel = $("creatorModalGiftPanel");
    if (!panel) return;
    const user = sessionUser();
    if (!recipientId) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    panel.dataset.recipientId = recipientId;

    if (!user) {
      panel.innerHTML = '<div class="profile-gift-head"><div><b>🎁 Send a creator gift</b><p>Sign in to send a gift. All coins are free test coins with no cash value.</p></div></div><button type="button" class="action primary" data-profile-gift-signin>Sign in to send gifts</button>';
      panel.querySelector("[data-profile-gift-signin]")?.addEventListener("click", () => {
        if (typeof window.openTikAuth === "function") window.openTikAuth();
      });
      return;
    }
    if (user.id === recipientId) {
      panel.innerHTML = '<div class="profile-gift-head"><div><b>🎁 Creator gifts</b><p>This is your own profile. You cannot send gifts to yourself.</p></div></div>';
      return;
    }

    const groups = ["Musical", "Magical", "Special Effects", "Visual Effects", "Legendary", "Surprises"];
    const items = catalog();
    const categories = groups.map((category) => {
      const gifts = Object.entries(items).filter(([, gift]) => gift.category === category);
      if (!gifts.length) return "";
      return '<div class="profile-gift-category"><h4>' + escapeHtml(category) + '</h4><div class="profile-gift-grid">' +
        gifts.map(([code, gift]) => '<button type="button" class="profile-gift-choice" data-profile-gift-code="' + escapeHtml(code) + '">' +
          '<span class="profile-gift-emoji">' + escapeHtml(gift.emoji) + '</span><span>' + escapeHtml(gift.name) +
          '</span><small>🪙 ' + Number(gift.cost) + '</small></button>').join("") +
        '</div></div>';
    }).join("");

    panel.innerHTML =
      '<div class="profile-gift-head"><div><b>🎁 Send a creator gift</b><p>Choose a gift to celebrate this creator. Test coins only · No cash value · No payouts.</p></div>' +
      '<div class="profile-gift-balance">Your balance <strong data-profile-gift-balance>Loading…</strong></div></div>' +
      '<div class="profile-gift-categories">' + categories + '</div>' +
      '<p class="profile-gift-status" data-profile-gift-status role="status" aria-live="polite"></p>';
    panel.querySelectorAll("[data-profile-gift-code]").forEach((button) => {
      button.addEventListener("click", () => {
        void sendGift(recipientId, button.dataset.profileGiftCode, button);
      });
    });
    void refreshBalance(panel);
  }

  function stopReceiptChannel() {
    const db = client();
    if (receiptChannel && db) {
      try { db.removeChannel(receiptChannel); } catch (_) {}
    }
    receiptChannel = null;
    receiptUserId = null;
  }

  function startReceiptChannel(userId) {
    const db = client();
    if (!db || !userId || receiptUserId === userId) return;
    stopReceiptChannel();
    receiptUserId = userId;
    receiptChannel = db.channel("tiknation-profile-gifts-" + userId)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "gift_transactions",
        filter: "recipient_id=eq." + userId
      }, async (payload) => {
        const row = payload?.new;
        if (!row || row.recipient_id !== userId || row.sender_id === userId) return;
        const gift = catalog()[row.gift_code];
        if (!gift) return;
        try {
          const { data: sender } = await db.from("profiles")
            .select("display_name,username")
            .eq("id", row.sender_id)
            .maybeSingle();
          const senderName = sender?.display_name || (sender?.username ? "@" + sender.username : "A TikNation creator");
          await showReceivedGift(gift, senderName);
          const panel = $("creatorModalGiftPanel");
          if (panel && !panel.hidden && panel.dataset.recipientId === userId) {
            void refreshBalance(panel);
          }
        } catch (error) {
          console.warn("Incoming profile gift could not be displayed:", error?.message || "unknown error");
        }
      })
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.warn("TikNation gift notifications are temporarily unavailable.");
        }
      });
  }

  function syncSession(session) {
    const userId = session?.user?.id;
    if (userId) startReceiptChannel(userId);
    else stopReceiptChannel();
    const panel = $("creatorModalGiftPanel");
    if (panel && !panel.hidden && panel.dataset.recipientId) {
      renderPanel(panel.dataset.recipientId);
    }
  }

  window.renderTikProfileGiftPanel = renderPanel;
  window.sendTikProfileGift = sendGift;

  const db = client();
  if (db?.auth) {
    db.auth.getSession().then(({ data }) => syncSession(data?.session || null)).catch(() => {});
    db.auth.onAuthStateChange((_event, session) => syncSession(session));
  }

  document.addEventListener("click", (event) => {
    const close = event.target.closest(".creator-modal-close,.creator-modal-backdrop");
    if (close) {
      const panel = $("creatorModalGiftPanel");
      if (panel) panel.hidden = true;
    }
  });
})();
