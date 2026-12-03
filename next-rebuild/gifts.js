const TIKNATION_GIFT_CATALOG = {
  heart_pulse: { name: "Velvet Rose", emoji: "🌹", category: "Fairytale", cost: 5, sound: [523,659,784,988], style: "pulse", message: "A single rose unfolds in a warm halo of light." },
  melody_note: { name: "Starlight Serenade", emoji: "🎼", category: "Magical", cost: 15, sound: [659,784,988], style: "notes", message: "A ribbon of music and starlight sweeps across the LIVE." },
  mystic_portal: { name: "The Dream Portal", emoji: "🌀", category: "Magical", cost: 35, sound: [392,587,784], style: "portal", message: "An ancient portal opens onto a world of impossible color." },
  dragon_spirit: { name: "Ember Crown Dragon", emoji: "🐉", category: "Characters & Creatures", cost: 75, sound: [196,293,392,587], style: "dragon", message: "A colossal fire-breathing dragon circles the stage." },
  galaxy_gift: { name: "The Living Nebula", emoji: "🌌", category: "Magical", cost: 100, sound: [220,330,440,660,880], style: "galaxy", message: "A living galaxy blooms, spiraling with stars and cosmic light." },
  creator_crown: { name: "The Royal Entrance", emoji: "👑", category: "Fairytale", cost: 125, sound: [523,659,784], style: "crown", message: "A magnificent royal crown descends through golden light." },
  infinity_crystal: { name: "Fortune's Heart", emoji: "💎", category: "Fortune & Coins", cost: 150, sound: [392,523,659,784,1047], style: "infinity", message: "A rare crystal opens into a shower of radiant treasure." },
  phoenix_rebirth: { name: "Phoenix Reborn", emoji: "🔥", category: "Characters & Creatures", cost: 175, sound: [392,523,659,784,1047,1319], style: "phoenix", message: "A magnificent phoenix rises through a storm of golden embers." },
  treasure_explosion: { name: "The Gilded Vault", emoji: "🏛️", category: "Fortune & Coins", cost: 200, sound: [587,740,988,1175,1480], style: "treasure", message: "A legendary vault swings open, revealing a flood of gold." },
  book_of_death: { name: "The Nightmare Codex", emoji: "📕", category: "Nightmare & Horror", cost: 225, sound: [196,147,110,73], style: "book", message: "A forbidden book opens and releases a shadow across the stage." },
  storm_of_the_world: { name: "Worldbreaker", emoji: "🌩️", category: "World-Shattering Specials", cost: 250, sound: [110,165,220,330,165], style: "storm", message: "A cinematic storm tears across the LIVE world." },
  founder_rise: { name: "Founder's Ascension", emoji: "✨", category: "World-Shattering Specials", cost: 500, sound: [392,523,659,784,1047], style: "crown", message: "The Founder's crest rises in a once-in-a-generation celebration." }
};

const TIKNATION_GIFT_RARITY = { everyday: 0, special: 1, epic: 2, legendary: 3, mythical: 4 };
const TIKNATION_GIFT_CATEGORIES = {
  heart_pulse: "Fairytale",
  melody_note: "Magical",
  mystic_portal: "Magical",
  dragon_spirit: "Characters & Creatures",
  galaxy_gift: "Magical",
  creator_crown: "Fairytale",
  infinity_crystal: "Fortune & Coins",
  phoenix_rebirth: "Characters & Creatures",
  treasure_explosion: "Fortune & Coins",
  book_of_death: "Nightmare & Horror",
  storm_of_the_world: "World-Shattering Specials",
  founder_rise: "World-Shattering Specials"
};
for (const [code, gift] of Object.entries(TIKNATION_GIFT_CATALOG)) {
  if (TIKNATION_GIFT_CATEGORIES[code]) gift.category = TIKNATION_GIFT_CATEGORIES[code];
  const cost = Number(gift.cost) || 0;
  gift.rarity = cost < 10 ? "Everyday" : cost < 50 ? "Special" : cost < 100 ? "Epic" : cost < 200 ? "Legendary" : "Mythical";
  gift.presentation = gift.category === "World-Shattering Specials" ? "world-event" : cost >= 150 ? "cinematic" : "stage-overlay";
}
window.TIKNATION_GIFT_CATALOG = TIKNATION_GIFT_CATALOG;

let tikNationGiftAudioContext = null;
let tikNationGiftAudioBus = null;
let tikNationGiftAudioBusContext = null;
function getTikNationGiftAudioBus(context) {
  if (!tikNationGiftAudioBus || tikNationGiftAudioBusContext !== context) {
    const master = context.createGain();
    const compressor = context.createDynamicsCompressor();
    master.gain.setValueAtTime(0.72, context.currentTime);
    compressor.threshold.setValueAtTime(-20, context.currentTime);
    compressor.knee.setValueAtTime(14, context.currentTime);
    compressor.ratio.setValueAtTime(5, context.currentTime);
    compressor.attack.setValueAtTime(0.004, context.currentTime);
    compressor.release.setValueAtTime(0.18, context.currentTime);
    master.connect(compressor);
    compressor.connect(context.destination);
    tikNationGiftAudioBus = master;
    tikNationGiftAudioBusContext = context;
  }
  return tikNationGiftAudioBus;
}

function unlockTikNationGiftAudio() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!tikNationGiftAudioContext) tikNationGiftAudioContext = new AudioContextClass();
    if (tikNationGiftAudioContext.state === "suspended") void tikNationGiftAudioContext.resume().catch(() => {});
  } catch (_ignored) {}
}
document.addEventListener("pointerdown", unlockTikNationGiftAudio, { passive: true });
document.addEventListener("keydown", unlockTikNationGiftAudio);

async function invokeTikNationGifts(payload) {
  if (!currentUser) throw new Error("Please sign in to use Gifts.");
  const result = await supabaseClient.functions.invoke("tiknation-gifts", { body: payload });
  if (result.error) {
    let message = result.error.message || "Gifts could not connect.";
    try {
      if (result.error.context && typeof result.error.context.json === "function") {
        const body = await result.error.context.json();
        if (body && body.error) message = body.error;
      }
    } catch (_ignored) {}
    throw new Error(message);
  }
  if (result.data && result.data.error) throw new Error(result.data.error);
  return result.data;
}

async function loadTikNationCreatorGiftSettings() {
  const toggle = document.getElementById("creatorGiftAcceptToggle");
  const status = document.getElementById("creatorGiftSettingsStatus");
  if (!toggle) return false;
  if (!currentUser) {
    toggle.checked = true;
    toggle.disabled = true;
    if (status) status.textContent = "Sign in to manage gift settings.";
    return false;
  }
  toggle.disabled = true;
  try {
    const data = await invokeTikNationGifts({ action: "creator_settings" });
    toggle.checked = data.accept_gifts !== false;
    if (status) status.textContent = toggle.checked ? "Your profile and LIVE can receive gifts." : "Incoming gifts are paused on your profile and LIVE.";
    return true;
  } catch (error) {
    if (status) status.textContent = error.message || "Gift settings could not be loaded.";
    return false;
  } finally {
    toggle.disabled = false;
  }
}

async function saveTikNationCreatorGiftSettings(acceptGifts) {
  const toggle = document.getElementById("creatorGiftAcceptToggle");
  const status = document.getElementById("creatorGiftSettingsStatus");
  if (!toggle || !currentUser) {
    if (status) status.textContent = "Please sign in to manage gift settings.";
    return false;
  }
  toggle.disabled = true;
  if (status) status.textContent = "Saving gift settings…";
  try {
    const data = await invokeTikNationGifts({ action: "creator_settings", accept_gifts: !!acceptGifts });
    toggle.checked = data.accept_gifts !== false;
    if (status) status.textContent = toggle.checked ? "Gift receiving is on." : "Gift receiving is paused. New profile and LIVE gifts will be blocked.";
    return true;
  } catch (error) {
    toggle.checked = !acceptGifts;
    if (status) status.textContent = error.message || "Gift settings could not be saved.";
    return false;
  } finally {
    toggle.disabled = false;
  }
}

window.saveTikNationCreatorGiftSettings = saveTikNationCreatorGiftSettings;
async function refreshPublicGiftBalance() {
  const node = document.getElementById("publicCreatorGiftBalance");
  if (!node || !currentUser) return;
  try {
    const data = await invokeTikNationGifts({ action: "balance" });
    node.textContent = "🪙 " + Number(data.balance || 0).toLocaleString() + " test coins";
  } catch (error) {
    node.textContent = "Test coin balance unavailable";
    const status = document.getElementById("publicCreatorGiftStatus");
    if (status) { status.className = "gift-status error"; status.textContent = error.message; }
  }
}

function playTikNationGiftSound(gift) {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!tikNationGiftAudioContext) tikNationGiftAudioContext = new AudioContextClass();
    const context = tikNationGiftAudioContext;
    if (context.state === "suspended") context.resume().catch(() => {});
    const now = context.currentTime;

    if (gift.style === "storm") {
      [0, 0.38, 1.85, 2.15].forEach((delay, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const filter = context.createBiquadFilter();
        oscillator.type = index === 2 ? "sawtooth" : "triangle";
        oscillator.frequency.setValueAtTime([58, 72, 42, 55][index], now + delay);
        oscillator.frequency.exponentialRampToValueAtTime([34, 40, 28, 32][index], now + delay + 1.2);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(index === 2 ? 260 : 150, now + delay);
        gain.gain.setValueAtTime(0.0001, now + delay);
        gain.gain.exponentialRampToValueAtTime(index === 2 ? 0.16 : 0.09, now + delay + 0.09);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 1.35);
        oscillator.connect(filter); filter.connect(gain); gain.connect(getTikNationGiftAudioBus(context));
        oscillator.start(now + delay); oscillator.stop(now + delay + 1.4);
      });
      return;
    }
    if (gift.style === "stinkdeath") {
      [0,0.12,0.24,0.42].forEach((delay,index)=>{
        const oscillator=context.createOscillator(), gain=context.createGain();
        oscillator.type=index===2?"square":"sawtooth";
        oscillator.frequency.setValueAtTime([110,73,55,82][index],now+delay);
        gain.gain.setValueAtTime(0.0001,now+delay);
        gain.gain.exponentialRampToValueAtTime(0.09,now+delay+0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001,now+delay+0.14);
        oscillator.connect(gain);gain.connect(getTikNationGiftAudioBus(context));
        oscillator.start(now+delay);oscillator.stop(now+delay+0.15);
      });
      return;
    }
    if (gift.style === "toxiccloud") {
      [0,0.13,0.27,0.43,0.58].forEach((delay,index)=>{
        const oscillator=context.createOscillator(), gain=context.createGain();
        oscillator.type=index%2?"square":"sawtooth";
        oscillator.frequency.setValueAtTime([95,72,110,58,88][index],now+delay);
        gain.gain.setValueAtTime(0.0001,now+delay);
        gain.gain.exponentialRampToValueAtTime(0.065,now+delay+0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001,now+delay+0.13);
        oscillator.connect(gain);gain.connect(getTikNationGiftAudioBus(context));
        oscillator.start(now+delay);oscillator.stop(now+delay+0.14);
      });
      return;
    }
    if (gift.style === "bonebreaker") {
      [0,0.07,0.14,0.22,0.31].forEach((delay,index)=>{
        const oscillator=context.createOscillator(), gain=context.createGain();
        oscillator.type=index%2?"square":"triangle";
        oscillator.frequency.setValueAtTime([180,95,210,80,240][index],now+delay);
        gain.gain.setValueAtTime(0.0001,now+delay);
        gain.gain.exponentialRampToValueAtTime(0.075,now+delay+0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001,now+delay+0.075);
        oscillator.connect(gain);gain.connect(getTikNationGiftAudioBus(context));
        oscillator.start(now+delay);oscillator.stop(now+delay+0.08);
      });
      return;
    }
    if (gift.style === "knockout") {
      [0,0.12,0.24].forEach((delay,index)=>{
        const oscillator=context.createOscillator(), gain=context.createGain();
        oscillator.type=index===1?"square":"sawtooth";
        oscillator.frequency.setValueAtTime([130,90,65][index],now+delay);
        oscillator.frequency.exponentialRampToValueAtTime([65,45,38][index],now+delay+0.16);
        gain.gain.setValueAtTime(0.0001,now+delay);
        gain.gain.exponentialRampToValueAtTime(0.11,now+delay+0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001,now+delay+0.18);
        oscillator.connect(gain);gain.connect(getTikNationGiftAudioBus(context));
        oscillator.start(now+delay);oscillator.stop(now+delay+0.19);
      });
      return;
    }
    if (gift.style === "cantbreathe") {
      [0,0.14,0.28,0.42,0.56].forEach((delay,index)=>{
        const oscillator=context.createOscillator(), gain=context.createGain();
        oscillator.type="triangle";
        oscillator.frequency.setValueAtTime([660,880,740,988,660][index],now+delay);
        gain.gain.setValueAtTime(0.0001,now+delay);
        gain.gain.exponentialRampToValueAtTime(0.07,now+delay+0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001,now+delay+0.16);
        oscillator.connect(gain);gain.connect(getTikNationGiftAudioBus(context));
        oscillator.start(now+delay);oscillator.stop(now+delay+0.17);
      });
      return;
    }
    if (gift.style === "rattlebone") {
      [0, 0.055, 0.11, 0.18, 0.25, 0.33].forEach((delay, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = index % 2 ? "square" : "sawtooth";
        oscillator.frequency.setValueAtTime([180, 95, 210, 80, 240, 100][index], now + delay);
        gain.gain.setValueAtTime(0.0001, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.075, now + delay + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.07);
        oscillator.connect(gain); gain.connect(getTikNationGiftAudioBus(context));
        oscillator.start(now + delay); oscillator.stop(now + delay + 0.075);
      });
      return;
    }
    if (gift.style === "grand") {
      const progression = [
        {t:0.00, f:[130.81,196.00,261.63,329.63]},
        {t:0.85, f:[146.83,220.00,293.66,369.99]},
        {t:1.70, f:[164.81,246.94,329.63,392.00]},
        {t:2.55, f:[174.61,261.63,349.23,440.00]},
        {t:3.40, f:[196.00,293.66,392.00,493.88]},
        {t:4.25, f:[174.61,261.63,349.23,440.00]},
        {t:5.10, f:[196.00,293.66,392.00,523.25]},
        {t:6.00, f:[261.63,329.63,392.00,523.25]}
      ];
      progression.forEach((chord,step)=>{
        chord.f.forEach((frequency,voice)=>{
          const oscillator=context.createOscillator(),gain=context.createGain(),filter=context.createBiquadFilter();
          oscillator.type=voice===0?"triangle":voice===3?"sine":"sawtooth";
          oscillator.frequency.setValueAtTime(frequency,now+chord.t);
          filter.type="lowpass";filter.frequency.setValueAtTime(voice===0?420:voice===3?1800:1100,now+chord.t);
          const peak=voice===0?0.055:voice===3?0.022:0.016;
          gain.gain.setValueAtTime(0.0001,now+chord.t);
          gain.gain.linearRampToValueAtTime(peak,now+chord.t+0.12);
          gain.gain.setValueAtTime(peak*0.82,now+chord.t+0.48);
          gain.gain.exponentialRampToValueAtTime(0.0001,now+chord.t+0.82);
          oscillator.connect(filter);filter.connect(gain);gain.connect(getTikNationGiftAudioBus(context));
          oscillator.start(now+chord.t);oscillator.stop(now+chord.t+0.85);
        });
      });
      return;
    }
    const notes = gift.sound || [660, 880];
    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = gift.style === "dragon" || gift.style === "pulse" ? "triangle" : "sine";
      oscillator.frequency.setValueAtTime(frequency, now + index * 0.12);
      gain.gain.setValueAtTime(0.0001, now + index * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.10, now + index * 0.12 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.12 + 0.28);
      oscillator.connect(gain);
      gain.connect(getTikNationGiftAudioBus(context));
      oscillator.start(now + index * 0.12);
      oscillator.stop(now + index * 0.12 + 0.30);
    });
  } catch (_ignored) {
    // Sound is an enhancement; gifts still work if audio is unavailable.
  }
}

function ensureTikNationGiftEngine() {
  if (window.TikNationGiftEngine) return Promise.resolve(window.TikNationGiftEngine);
  if (window.tikNationGiftEnginePromise) return window.tikNationGiftEnginePromise;
  window.tikNationGiftEnginePromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "../next-rebuild/gift-engine.js?v=20261203-broadcast-stage-v12";
    script.onload = () => window.TikNationGiftEngine ? resolve(window.TikNationGiftEngine) : reject(new Error("Gift engine did not initialize."));
    script.onerror = () => reject(new Error("Gift animation engine could not load."));
    document.head.appendChild(script);
  });
  return window.tikNationGiftEnginePromise;
}

function showTikNationGiftEffect(gift) {
  ensureTikNationGiftEngine().then(engine => {
    const rarity = String(gift.rarity || "Special").toLowerCase();
    const duration = gift.presentation === "world-event" ? 11000 :
      rarity === "mythical" ? 9500 :
      rarity === "legendary" ? 7800 :
      rarity === "epic" ? 6200 :
      rarity === "special" ? 5200 : 4300;
    engine.show(gift, {
      meta: "TIKNATION GIFT · TEST COINS ONLY",
      onSound: () => playTikNationGiftSound(gift),
      duration
    });
  }).catch(error => console.error("TikNation gift effect unavailable:", error));
}

async function sendTikNationGift(recipientId, giftCode) {
  const panel = document.getElementById("publicCreatorGiftPanel");
  const status = document.getElementById("publicCreatorGiftStatus");
  if (!currentUser) { openAuthModal("signin"); return false; }
  if (recipientId === currentUser.id) { if (status) { status.className = "gift-status error"; status.textContent = "You cannot send a gift to yourself."; } return false; }
  const gift = TIKNATION_GIFT_CATALOG[giftCode];
  if (!gift) {
    if (status) { status.className = "gift-status error"; status.textContent = "That gift is not available yet."; }
    return false;
  }
  if (!window.crypto || !window.crypto.randomUUID) {
    if (status) status.textContent = "Please update your browser before sending gifts.";
    return false;
  }
  const buttons = panel ? Array.from(panel.querySelectorAll(".gift-choice")) : [];
  buttons.forEach(button => button.disabled = true);
  if (status) { status.className = "gift-status"; status.textContent = "Sending " + gift.name + "…"; }
  try {
    const data = await invokeTikNationGifts({
      action: "send", recipient_id: recipientId, gift_code: giftCode,
      request_id: window.crypto.randomUUID()
    });
    const balance = document.getElementById("publicCreatorGiftBalance");
    if (balance) balance.textContent = "🪙 " + Number(data.balance || 0).toLocaleString() + " test coins remaining";
    if (panel) {
      panel.classList.remove("gift-flash", "gift-signature");
      void panel.offsetWidth;
      panel.classList.add("gift-flash");
      if (["creator_crown", "infinity_crystal", "symphony", "dragon_spirit", "galaxy_gift"].includes(giftCode)) panel.classList.add("gift-signature");
    }
    showTikNationGiftEffect(gift);
    if (status) { status.className = "gift-status success"; status.textContent = "✨ " + gift.name + " sent! Test gifts have no cash value."; }
    // Keep the sender's Creator Wallet history in sync after a successful send.
    await loadTikNationGiftDashboard();
    return true;
  } catch (error) {
    if (status) { status.className = "gift-status error"; status.textContent = error.message || "Gift could not be sent."; }
    return false;
  } finally {
    buttons.forEach(button => button.disabled = false);
  }
}

function previewTikNationGift(giftCode) {
  const gift = TIKNATION_GIFT_CATALOG[giftCode];
  if (!gift) return false;
  ensureTikNationGiftEngine().then(engine => {
    engine.show(gift, {
      meta: "TIKNATION GIFT · FREE PREVIEW · NO COINS SPENT",
      onSound: () => playTikNationGiftSound(gift),
      duration: gift.style === "grand" ? 7600 : 4300
    });
  }).catch(error => {
    const toast = document.getElementById("toast");
    if (toast) { toast.textContent = "Gift preview could not load. Please try again."; toast.classList.add("show"); setTimeout(() => toast.classList.remove("show"), 2800); }
    console.error("TikNation gift preview unavailable:", error);
  });
  return true;
}

function giftCatalogArtSvg(style) {
  const art = {
    pulse: '<path d="M0 42C-12 30-40 12-40-8c0-18 22-26 40-7 18-19 40-11 40 7C40 12 12 30 0 42Z" fill="url(#giftMetal)" stroke="#ffe1e8" stroke-width="2.5"/><path d="M-22-8Q-10-23 0-8Q10-23 22-8" fill="none" stroke="#fff" stroke-width="2"/>',
    notes: '<path d="M7-36V18Q7 34-10 35Q-28 35-28 22Q-28 10-8 7L-2 6V-28L30-35V10Q30 25 13 27Q-4 29-4 17Q-4 7 16 3L20 2V-29Z" fill="url(#giftMetal)" stroke="#fff" stroke-width="2"/>',
    portal: '<ellipse rx="28" ry="39" fill="#10172d" stroke="url(#giftMetal)" stroke-width="9"/><path d="M-10 22Q16 8 5-9Q-4-24 13-30" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
    dragon: '<path d="M-38 20Q-25-4-13-17L-4-35L8-18L28-26L20-8Q44-1 36 18L17 13L8 31L-2 13L-20 31Z" fill="url(#giftMetal)" stroke="#ffe0b2" stroke-width="2.5"/><path d="M-13-15L-36-31L-30-7M8-17L28-38L25-13" fill="none" stroke="#ffcb86" stroke-width="4"/>',
    galaxy: '<circle r="23" fill="url(#giftMetal)" stroke="#fff" stroke-width="2"/><ellipse rx="42" ry="12" transform="rotate(-25)" fill="none" stroke="#d8caff" stroke-width="5"/><circle cx="30" cy="-22" r="6" fill="#fff4bd"/>',
    crown: '<path d="M-39-17L-23 1L-10-29L5 1L25-30L40-17L31 29H-31Z" fill="url(#giftMetal)" stroke="#fff0b4" stroke-width="2.5"/><path d="M-27 16H27" stroke="#fff" stroke-width="2"/>',
    infinity: '<path d="M0 0C-28-40-57-21-42 5C-29 29-7 7 0 0C28-40 57-21 42 5C29 29 7 7 0 0Z" fill="none" stroke="url(#giftMetal)" stroke-width="9" stroke-linecap="round"/>',
    phoenix: '<path d="M0 38Q-9 8-43-23Q-12-15-5-40Q3-15 13-41Q18-12 44-25Q14 10 0 38Z" fill="url(#giftMetal)" stroke="#ffe9bd" stroke-width="2.5"/><path d="M0 30Q-2 2-24-17M0 30Q9 0 27-16" fill="none" stroke="#fff" stroke-width="2"/>',
    treasure: '<path d="M-38-6H38V34H-38Z" fill="url(#giftMetal)" stroke="#fff0bb" stroke-width="2.5"/><path d="M-42-8Q-36-34-17-34H17Q36-34 42-8Z" fill="#d59b39" stroke="#fff0bb" stroke-width="2.5"/><path d="M0-30V34" stroke="#fff" stroke-width="2"/>',
    book: '<path d="M-3-31Q-27-42-43-27V31Q-23 20-3 33Q17 20 43 31V-27Q19-42-3-31Z" fill="url(#giftMetal)" stroke="#f1dfb5" stroke-width="3"/><path d="M-3-30V33M-31-14L-10-9M8-9L31-14" stroke="#fff" stroke-width="2"/>',
    storm: '<path d="M-8-42L-31 0H-7L-20 42L32-15H5L21-42Z" fill="url(#giftMetal)" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>'
  };
  const shape = art[style] || art.galaxy;
  return '<svg class="gift-card-art" viewBox="-55 -55 110 110" role="img" aria-hidden="true"><defs><linearGradient id="giftMetal" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#fff6d8"/><stop offset=".32" stop-color="#bda0ff"/><stop offset=".72" stop-color="#536dba"/><stop offset="1" stop-color="#111629"/></linearGradient></defs><ellipse cx="0" cy="43" rx="28" ry="5" fill="#9f83ff" opacity=".3"/>' + shape + '</svg>';
}

function renderTikNationGiftCatalog() {
  const node = document.getElementById("creatorGiftCatalog");
  if (!node) return;
  const entries = Object.entries(TIKNATION_GIFT_CATALOG);
  const categories = ["All", ...new Set(entries.map(([, gift]) => gift.category))];
  const toolbar = '<div class="gift-catalog-tools"><label class="gift-catalog-search-label">Find a gift<input id="giftCatalogSearch" type="search" placeholder="Search gifts…" autocomplete="off"></label><label class="gift-catalog-filter-label">Category<select id="giftCatalogCategory">' + categories.map(category => '<option value="' + escapeHtml(category) + '">' + escapeHtml(category) + '</option>').join("") + '</select></label></div>';
  const cards = entries.map(([code, gift]) =>
    '<article class="gift-catalog-card" data-gift-code="' + escapeHtml(code) + '" data-gift-category="' + escapeHtml(gift.category) + '" data-gift-search="' + escapeHtml((gift.name + " " + gift.category).toLowerCase()) + '">' +
      '<span class="gift-card-art-wrap">' + giftCatalogArtSvg(gift.style) + '</span>' +
      '<strong>' + escapeHtml(gift.name) + '</strong>' +
      '<small>🪙 ' + Number(gift.cost).toLocaleString() + ' test coins</small>' +
      '<em>' + escapeHtml(gift.category) + '</em>' +
      '<small class="gift-rarity-label">' + escapeHtml(gift.rarity || "Special") + '</small>' +
      '<button type="button" class="gift-preview-button" data-preview-gift="' + escapeHtml(code) + '">▶ Preview effect</button>' +
    '</article>'
  ).join("");
  node.innerHTML = toolbar + '<div class="gift-catalog-grid">' + cards + '</div>';
  const search = document.getElementById("giftCatalogSearch");
  const filter = document.getElementById("giftCatalogCategory");
  const applyFilters = () => {
    const query = (search && search.value || "").trim().toLowerCase();
    const category = filter && filter.value || "All";
    node.querySelectorAll(".gift-catalog-card").forEach(card => {
      card.hidden = (category !== "All" && card.dataset.giftCategory !== category) ||
        (query && !card.dataset.giftSearch.includes(query));
    });
  };
  if (search) search.addEventListener("input", applyFilters);
  if (filter) filter.addEventListener("change", applyFilters);
  node.querySelectorAll("[data-preview-gift]").forEach(button => {
    button.addEventListener("click", () => previewTikNationGift(button.dataset.previewGift));
  });
}
async function loadTikNationGiftDashboard() {
  const balance = document.getElementById("creatorGiftBalance");
  const summary = document.getElementById("creatorGiftSummary");
  const historyNode = document.getElementById("creatorGiftHistory");
  const refresh = document.getElementById("refreshGiftHistoryButton");
  if (!balance || !summary || !historyNode || !currentUser) return false;
  if (refresh) refresh.disabled = true;
  try {
    const values = await Promise.all([
      invokeTikNationGifts({ action: "balance" }),
      invokeTikNationGifts({ action: "history" })
    ]);
    balance.textContent = "🪙 " + Number(values[0].balance || 0).toLocaleString() + " test coins";
    const data = values[1];
    void loadTikNationCreatorGiftSettings();
    const receivedRows = (data.history || []).filter(item => item.direction === "received");
    const sentRows = (data.history || []).filter(item => item.direction === "sent");
    const receivedCoins = receivedRows.reduce((sum, item) => sum + Number(item.coin_cost || 0), 0);
    const sentCoins = sentRows.reduce((sum, item) => sum + Number(item.coin_cost || 0), 0);
    summary.textContent = "Recent activity: " + receivedRows.length + " received (" + receivedCoins.toLocaleString() + " test coins) · " + sentRows.length + " sent (" + sentCoins.toLocaleString() + " test coins). Test values only — not earnings.";
    const stats = document.getElementById("creatorGiftStats");
    if (stats) {
      const counts = {};
      receivedRows.forEach(item => { counts[item.gift_code] = (counts[item.gift_code] || 0) + 1; });
      const top = Object.entries(counts).sort((a,b) => b[1] - a[1])[0];
      const topGift = top && TIKNATION_GIFT_CATALOG[top[0]] ? TIKNATION_GIFT_CATALOG[top[0]].name : "—";
      const statValues = [receivedRows.length.toLocaleString(), sentRows.length.toLocaleString(), topGift];
      const statNodes = stats.querySelectorAll(".gift-hub-stat strong");
      statNodes.forEach((node,index) => { node.textContent = statValues[index] || "—"; });
    }
    const rows = data.history || [];
    historyNode.innerHTML = rows.length ? rows.map(item => {
      const other = item.other_user || {};
      const name = escapeHtml(other.display_name || other.username || "TikNation creator");
      const date = escapeHtml(new Date(item.created_at).toLocaleDateString());
      const direction = item.direction === "sent" ? "Sent to " : "Received from ";
      const amount = Number(item.coin_cost || 0);
      const gift = TIKNATION_GIFT_CATALOG[item.gift_code];
      const label = gift ? gift.emoji + " " + gift.name : "🎁 Gift";
      return '<div class="gift-history-item"><span><strong>' + direction + name + '</strong><br><span class="gift-panel-copy">' + escapeHtml(label) + ' · ' + date + '</span></span><strong>' + (item.direction === "sent" ? "−" : "+") + amount + ' test coins</strong></div>';
    }).join("") : '<p class="gift-panel-copy">No gifts yet. Your gift history will appear here.</p>';
    return true;
  } catch (error) {
    balance.textContent = "Test coin balance unavailable";
    summary.textContent = error.message || "Gift activity could not be loaded.";
    return false;
  } finally {
    if (refresh) refresh.disabled = false;
  }
}


/* Deliver received gifts to the creator immediately while TikNation is open. */
let tikNationGiftRealtimeChannel = null;
let tikNationGiftRealtimeUserId = null;

function startTikNationGiftRealtime(userId) {
  if (!userId || !supabaseClient || !supabaseClient.channel) return;
  if (tikNationGiftRealtimeUserId === userId && tikNationGiftRealtimeChannel) return;
  if (tikNationGiftRealtimeChannel) {
    try { supabaseClient.removeChannel(tikNationGiftRealtimeChannel); } catch (_ignored) {}
    tikNationGiftRealtimeChannel = null;
  }
  tikNationGiftRealtimeUserId = userId;
  tikNationGiftRealtimeChannel = supabaseClient
    .channel("tiknation-gift-receipts-" + userId)
    .on("postgres_changes", {
      event: "INSERT",
      schema: "public",
      table: "gift_transactions",
      filter: "recipient_id=eq." + userId
    }, async (event) => {
      const row = event && event.new;
      if (!row || row.recipient_id !== userId || row.sender_id === userId) return;
      const gift = TIKNATION_GIFT_CATALOG[row.gift_code];
      if (!gift) return;
      try {
        const { data: sender } = await supabaseClient.from("profiles")
          .select("display_name,username").eq("id", row.sender_id).maybeSingle();
        const senderName = sender && (sender.display_name || sender.username)
          ? (sender.display_name || "@" + sender.username)
          : "A TikNation creator";
        // While the recipient is broadcasting, the LIVE page displays the
        // richer live_gift_events celebration. Avoid stacking a second overlay.
        const liveFeed = document.getElementById("liveGiftFeed");
        const isActivelyShowingLive = liveFeed?.dataset.liveSessionActive === "true";
        if (!isActivelyShowingLive) showTikNationGiftEffect(gift);
        const dashboard = document.getElementById("creatorGiftDashboard");
        if (dashboard) {
          const summary = document.getElementById("creatorGiftSummary");
          if (summary) summary.textContent = "🎁 " + senderName + " sent you " + gift.name + "! Your test coins were credited.";
          await loadTikNationGiftDashboard();
        }
        const balance = document.getElementById("publicCreatorGiftBalance");
        if (balance) await refreshPublicGiftBalance();
      } catch (error) {
        console.error("Incoming TikNation gift update failed:", error);
      }
    })
    .subscribe((status) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        console.warn("TikNation gift receipt updates are temporarily unavailable.");
      }
    });
}

function initTikNationGiftRealtime() {
  if (typeof supabaseClient === "undefined" || !supabaseClient || !supabaseClient.auth) return;
  supabaseClient.auth.getSession().then(({ data }) => {
    const userId = data && data.session && data.session.user && data.session.user.id;
    if (userId) startTikNationGiftRealtime(userId);
  }).catch(() => {});
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    const userId = session && session.user && session.user.id;
    if (userId) {
      startTikNationGiftRealtime(userId);
    } else {
      if (tikNationGiftRealtimeChannel) {
        try { supabaseClient.removeChannel(tikNationGiftRealtimeChannel); } catch (_ignored) {}
      }
      tikNationGiftRealtimeChannel = null;
      tikNationGiftRealtimeUserId = null;
    }
  });
}

renderTikNationGiftCatalog();
initTikNationGiftRealtime();
