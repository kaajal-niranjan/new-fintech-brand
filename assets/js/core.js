/* ============================================================
   New Fintech Brand — core
   Local "database", auth, interest engine, UI shell.
   Everything runs in the browser (localStorage). Demo only.
   ============================================================ */
(function () {
  "use strict";

  const DB_KEY = "nfb_db_v1";
  const SESSION_KEY = "nfb_session_v1";

  // Reference rate used to turn the demo's original rupee figures into USDT coins.
  // 1 USDT = ₹92.38 on 9 Dec 2026 (CoinGecko spot). Stored with the database so
  // the one-time conversion runs exactly once per browser.
  const INR_PER_USDT = 92.38;
  const RATE_DATE = "2026-12-09";
  const RATE_SOURCE = "CoinGecko";

  const DEFAULT_CONFIG = {
    brand: "New Fintech Brand",
    monthlyRatePct: 5,        // Flexible plan — no lock-in
    lockedRatePct: 7,         // 1-year lock-in plan
    lockPeriodDays: 365,
    starterRatePct: 5,        // Starter 5% — 100–500 USDT, no lock-in
    starter7RatePct: 7,       // Starter 7% — 100–500 USDT, no lock-in
    starterMinUsdt: 100,
    starterMaxUsdt: 500,
    growth5RatePct: 5,        // Growth 5% — 500–1,000 USDT, no lock-in
    growthRatePct: 7,         // Growth 7% — 500–1,000 USDT, no lock-in
    growthMinUsdt: 500,
    growthMaxUsdt: 1000,
    minDeposit: 500,
    minWithdraw: 100,
    maxDeposit: 1000000,
    cardFeePct: 2,           // Credit-card service charge — deducted from the amount paid
    minWalletTopUp: 100,
    currency: "USDT",        // Display currency for the whole demo
    locale: "en-IN",         // Date formatting only; money() always uses USDT grouping
    paymentMode: "demo", // demo | stripe
    stripeLink: "",
    supportEmail: "support@newfintechbrand.demo"
  };

  /* ---------------- utils ---------------- */
  const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const uid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

  // The demo is denominated in USDT (Tether). Balances are stored in USDT,
  // converted once from the original rupee figures at INR_PER_USDT. Pass
  // { unit: false } inside dense tables where the column header carries "(USDT)".
  const MONEY_UNIT = "USDT";
  function money(n, opts) {
    const cents = opts && opts.cents === false ? 0 : 2;
    const value = Number(n) || 0;
    const formatted = value.toLocaleString("en-US", {
      minimumFractionDigits: cents,
      maximumFractionDigits: cents
    });
    if (opts && opts.unit === false) return formatted;
    return `${formatted} ${MONEY_UNIT}`;
  }

  // Rupees -> USDT coins at today's reference rate.
  const toUsdt = (inr) => round2((Number(inr) || 0) / INR_PER_USDT);

  /* ---------------- live USDT -> INR rate ---------------- */
  // Tether is a USD stablecoin, so its INR price tracks USD/INR. The rate is
  // cached for 15 minutes to stay well inside CoinGecko's public rate limits.
  const RATE_CACHE_KEY = "nfb_usdt_inr_rate_v1";
  const RATE_TTL_MS = 15 * 60 * 1000;
  const RATE_API_URL = "https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=inr";
  let liveInrPerUsdt = INR_PER_USDT;
  let liveRateAt = null;
  let liveRateSource = "reference rate";

  function readCachedRate() {
    try {
      const raw = localStorage.getItem(RATE_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const rate = Number(parsed && parsed.rate);
      if (!(rate > 0)) return null;
      return { rate, at: parsed.at || null, source: parsed.source || RATE_SOURCE };
    } catch (_) {
      return null;
    }
  }

  function writeCachedRate(rate, at, source) {
    try {
      localStorage.setItem(RATE_CACHE_KEY, JSON.stringify({ rate, at, source }));
    } catch (_) {
      /* localStorage may be unavailable in private mode */
    }
  }

  async function fetchRateFromApi() {
    if (typeof fetch !== "function") throw new Error("fetch unavailable");
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 2500) : null;
    try {
      const res = await fetch(RATE_API_URL, {
        cache: "no-store",
        signal: controller ? controller.signal : undefined
      });
      if (!res.ok) throw new Error(`Rate API returned ${res.status}`);
      const data = await res.json();
      const rate = Number(data && data.tether && data.tether.inr);
      if (!(rate > 0)) throw new Error("Rate API returned an invalid value");
      return round2(rate);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function applyRate(rate, at, source) {
    const value = Number(rate);
    liveInrPerUsdt = value > 0 ? round2(value) : INR_PER_USDT;
    liveRateAt = at || null;
    liveRateSource = source || "reference rate";
    if (window.AC) {
      window.AC.inrPerUsdt = liveInrPerUsdt;
      window.AC.usdtRateAt = liveRateAt;
      window.AC.usdtRateSource = liveRateSource;
    }
    syncRateUI();
  }

  function rateMetaText() {
    if (!liveRateAt) return "reference rate";
    if (liveRateSource === RATE_SOURCE) return `updated ${timeAgo(liveRateAt)}`;
    return `${liveRateSource} · ${timeAgo(liveRateAt)}`;
  }

  function syncRateUI() {
    if (typeof document === "undefined") return;
    const rateText = `₹${liveInrPerUsdt.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
    document.querySelectorAll("[data-usdt-inr-rate]").forEach((el) => {
      const mode = el.getAttribute("data-usdt-inr-rate");
      el.textContent = mode === "full"
        ? `1 USDT = ${rateText}`
        : mode === "number" ? liveInrPerUsdt.toFixed(2) : rateText;
    });
    document.querySelectorAll("[data-usdt-rate-meta]").forEach((el) => {
      el.textContent = rateMetaText();
    });
  }

  async function ensureRate() {
    if (!(Number(INR_PER_USDT) > 0)) return liveInrPerUsdt;
    const cached = readCachedRate();
    const fresh = cached && cached.at && (Date.now() - new Date(cached.at).getTime()) < RATE_TTL_MS;
    if (fresh) {
      applyRate(cached.rate, cached.at, cached.source);
      return liveInrPerUsdt;
    }
    try {
      const rate = await fetchRateFromApi();
      const at = new Date().toISOString();
      writeCachedRate(rate, at, RATE_SOURCE);
      applyRate(rate, at, RATE_SOURCE);
    } catch (_) {
      if (cached) {
        applyRate(cached.rate, cached.at, "cached rate");
      } else {
        const at = new Date().toISOString();
        applyRate(INR_PER_USDT, at, "reference rate");
        writeCachedRate(INR_PER_USDT, at, "reference rate");
      }
    }
    return liveInrPerUsdt;
  }

  async function refreshRate(force) {
    if (!force) return ensureRate();
    try {
      const rate = await fetchRateFromApi();
      const at = new Date().toISOString();
      writeCachedRate(rate, at, RATE_SOURCE);
      applyRate(rate, at, RATE_SOURCE);
      return liveInrPerUsdt;
    } catch (err) {
      const cached = readCachedRate();
      if (cached) applyRate(cached.rate, cached.at, "cached rate");
      throw err;
    }
  }

  // Rewrite "2,000.00 USDT" style text inside saved transaction notes.
  function moneyTextToUsdt(text) {
    return String(text).replace(/([\d,]+(?:\.\d+)?)(\s*USDT)/g, (_, num) =>
      money(toUsdt(String(num).replace(/,/g, "")))
    );
  }

  const CONFIG_MONEY_KEYS = ["minDeposit", "minWithdraw", "maxDeposit", "minWalletTopUp"];
  const USER_MONEY_KEYS = [
    "balance", "walletBalance", "totalWalletAdded", "totalCardFees",
    "totalDeposited", "totalInterest"
  ];

  // Convert a whole database from rupee-era numbers to USDT coins.
  // Guarded by config.inrPerUsdt so it never runs twice.
  function convertDbToUsdt(db) {
    const config = db.config || (db.config = {});
    CONFIG_MONEY_KEYS.forEach((k) => {
      if (config[k] != null && config[k] !== "") config[k] = toUsdt(config[k]);
    });
    (db.users || []).forEach((u) => {
      USER_MONEY_KEYS.forEach((k) => {
        if (u[k] != null) u[k] = toUsdt(u[k]);
      });
    });
    (db.transactions || []).forEach((t) => {
      ["amount", "paid", "fee"].forEach((k) => {
        if (t[k] != null) t[k] = toUsdt(t[k]);
      });
      if (typeof t.note === "string") t.note = moneyTextToUsdt(t.note);
    });
    config.inrPerUsdt = INR_PER_USDT;
    config.usdtRateDate = RATE_DATE;
    config.usdtRateSource = RATE_SOURCE;
  }
  const pct = (n) => `${(Number(n) || 0).toFixed(2).replace(/\.00$/, "")}%`;

  function locale() {
    const db = loadDB();
    return (db && db.config.locale) || "en-IN";
  }
  function shortDate(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString(locale(), { month: "short", day: "numeric", year: "numeric" });
  }
  function dayMonth(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString(locale(), { month: "short", day: "numeric" });
  }
  function timeAgo(iso) {
    if (!iso) return "—";
    const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return "just now";
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24);
    if (d < 30) return `${d}d ago`;
    return shortDate(iso);
  }

  function addMonths(date, n) {
    const d = new Date(date);
    const day = d.getDate();
    d.setMonth(d.getMonth() + n);
    if (d.getDate() < day) d.setDate(0);
    return d;
  }
  function daysFromNow(n) {
    return new Date(Date.now() + n * 86400000).toISOString();
  }

  /* ---------------- plans ---------------- */
  const PLAN_IDS = ["flex", "starter", "starter7", "growth5", "growth", "locked"];
  const AMOUNT_PLAN_IDS = ["starter", "starter7", "growth5", "growth"];

  function normalizePlan(plan) {
    return PLAN_IDS.indexOf(plan) >= 0 ? plan : "flex";
  }
  function cfgNumber(raw, fallback) {
    const n = Number(raw);
    return raw !== "" && raw != null && Number.isFinite(n) ? n : fallback;
  }
  function planRate(plan, db) {
    const cfg = (db || loadDB() || {}).config || DEFAULT_CONFIG;
    plan = normalizePlan(plan);
    if (plan === "locked") return cfgNumber(cfg.lockedRatePct, 7);
    if (plan === "starter") return cfgNumber(cfg.starterRatePct, 5);
    if (plan === "starter7") return cfgNumber(cfg.starter7RatePct, 7);
    if (plan === "growth5") return cfgNumber(cfg.growth5RatePct, 5);
    if (plan === "growth") return cfgNumber(cfg.growthRatePct, 7);
    return cfgNumber(cfg.monthlyRatePct, 5);
  }
  function planRange(plan, db) {
    const cfg = (db || loadDB() || {}).config || DEFAULT_CONFIG;
    plan = normalizePlan(plan);
    if (plan === "starter" || plan === "starter7") {
      return { min: cfgNumber(cfg.starterMinUsdt, 100), max: cfgNumber(cfg.starterMaxUsdt, 500) };
    }
    if (plan === "growth5" || plan === "growth") {
      return { min: cfgNumber(cfg.growthMinUsdt, 500), max: cfgNumber(cfg.growthMaxUsdt, 1000) };
    }
    return {
      min: cfgNumber(cfg.minDeposit, 0),
      max: cfgNumber(cfg.maxDeposit, Number.POSITIVE_INFINITY)
    };
  }
  function planShortLabel(plan) {
    plan = normalizePlan(plan);
    if (plan === "locked") return "Locked";
    if (plan === "starter") return "Starter 5%";
    if (plan === "starter7") return "Starter 7%";
    if (plan === "growth5") return "Growth 5%";
    if (plan === "growth") return "Growth 7%";
    return "Flexible";
  }
  function planRangeText(plan, db) {
    const range = planRange(plan, db);
    const fmt = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
    return `${fmt(range.min)}–${fmt(range.max)} USDT`;
  }
  function planDays(db) {
    const cfg = (db || loadDB() || {}).config || DEFAULT_CONFIG;
    const n = Number(cfg.lockPeriodDays);
    return Number.isFinite(n) && n > 0 ? n : 365;
  }
  function planLabel(plan, db) {
    plan = normalizePlan(plan);
    if (AMOUNT_PLAN_IDS.indexOf(plan) >= 0) return `${planShortLabel(plan)} · ${planRangeText(plan, db)}`;
    if (plan !== "locked") return "Flexible · no lock-in";
    const days = planDays(db);
    return days === 365 ? "1-year lock-in" : `${days}-day lock-in`;
  }
  function lockEndFor(start) {
    return daysFromNumber(planDays(), start || new Date());
  }
  function daysFromNumber(n, from) {
    const d = from ? new Date(from) : new Date();
    d.setDate(d.getDate() + n);
    return d.toISOString();
  }
  function refreshPlanStatus(user) {
    if (!user || user.plan !== "locked" || !user.lockUntil) return user;
    if (new Date(user.lockUntil).getTime() > Date.now()) return user;
    user.plan = "flex";
    user.lockUntil = null;
    const db = loadDB();
    if (!db) return user;
    const u = db.users.find((x) => x.id === user.id);
    if (u && u !== user) {
      u.plan = "flex";
      u.lockUntil = null;
    }
    saveDB(db);
    return u || user;
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
  }
  function initials(name) {
    return String(name || "?")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join("");
  }

  /* ---------------- crypto ---------------- */
  async function sha256(str) {
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    // Non-secure fallback (file:// in some browsers). Demo only.
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16);
  }
  function salt() {
    const a = new Uint8Array(12);
    (window.crypto || {}).getRandomValues && crypto.getRandomValues(a);
    return [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  const hashPw = (pw, s) => sha256(`${s}:${pw}`);

  /* ---------------- db ---------------- */
  function normalizeLegacyMoneyText(text) {
    return String(text == null ? "" : text)
      .replace(/₹\s*([\d,]+(?:\.\d+)?)/g, (_, num) => money(toUsdt(String(num).replace(/,/g, ""))))
      .replace(/\bINR\b/g, "USDT");
  }

  function loadDB() {
    let db;
    try { db = JSON.parse(localStorage.getItem(DB_KEY)); } catch (e) { db = null; }
    if (!db || typeof db !== "object") return null;
    db.config = Object.assign({}, DEFAULT_CONFIG, db.config || {});
    // Normalise older demo databases that were seeded in INR.
    db.config.currency = "USDT";
    if (!Array.isArray(db.users)) db.users = [];
    if (!Array.isArray(db.transactions)) db.transactions = [];
    // One-time conversion: rupee-era demo values -> USDT coins.
    // Any existing marker means the database is already denominated in USDT,
    // so a later rate refresh must never convert the balances again.
    if (!(Number(db.config.inrPerUsdt) > 0)) {
      convertDbToUsdt(db);
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    }
    // Rewrite any old ₹/INR text saved in historical transaction notes.
    db.transactions.forEach((t) => {
      if (!t || typeof t.note !== "string") return;
      t.note = normalizeLegacyMoneyText(t.note).replace(/service charge (?=\d)/, "service charge of ");
    });
    return db;
  }
  function saveDB(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    return db;
  }
  function resetDB() {
    localStorage.removeItem(DB_KEY);
    localStorage.removeItem(SESSION_KEY);
  }

  async function ensureSeed() {
    const existing = loadDB();
    if (existing) return existing;

    const adminSalt = salt();
    const userSalt = salt();
    const db = {
      version: 1,
      createdWith: "new-fintech-brand-static-demo",
      config: Object.assign({}, DEFAULT_CONFIG),
      users: [
        {
          id: uid("usr"),
          name: "Alex Morgan",
          email: "admin@newfintechbrand.demo",
          phone: "+91 98765 00000",
          role: "admin",
          status: "active",
          plan: "flex",
          lockUntil: null,
          balance: 0,
          walletBalance: 0,
          totalWalletAdded: 0,
          totalCardFees: 0,
          totalDeposited: 0,
          totalInterest: 0,
          lastInterestAt: new Date().toISOString(),
          createdAt: daysFromNow(-240),
          salt: adminSalt,
          passwordHash: await hashPw("Admin123!", adminSalt)
        },
        {
          id: uid("usr"),
          name: "Jordan Lee",
          email: "investor@newfintechbrand.demo",
          phone: "+91 98765 02244",
          role: "user",
          status: "active",
          plan: "flex",
          lockUntil: null,
          balance: 65625,
          walletBalance: 0,
          totalWalletAdded: 0,
          totalCardFees: 0,
          totalDeposited: 60000,
          totalInterest: 5625,
          lastInterestAt: daysFromNow(-20),
          createdAt: daysFromNow(-90),
          salt: userSalt,
          passwordHash: await hashPw("Investor123!", userSalt)
        }
      ],
      transactions: []
    };

    const jordan = db.users[1];
    db.transactions = [
      { id: uid("txn"), userId: jordan.id, type: "deposit", amount: 50000, status: "completed", note: "Initial deposit", createdAt: daysFromNow(-90) },
      { id: uid("txn"), userId: jordan.id, type: "interest", amount: 2500, status: "completed", note: "Monthly interest (5%)", createdAt: daysFromNow(-60) },
      { id: uid("txn"), userId: jordan.id, type: "deposit", amount: 10000, status: "completed", note: "Deposit", createdAt: daysFromNow(-45) },
      { id: uid("txn"), userId: jordan.id, type: "interest", amount: 3125, status: "completed", note: "Monthly interest (5%)", createdAt: daysFromNow(-20) }
    ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    convertDbToUsdt(db);
    return saveDB(db);
  }

  /* ---------------- session ---------------- */
  function getSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { return null; }
  }
  function setSession(userId) {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId, at: new Date().toISOString() }));
  }
  function clearSession() { localStorage.removeItem(SESSION_KEY); }

  function currentUser() {
    const s = getSession();
    if (!s) return null;
    const db = loadDB();
    if (!db) return null;
    const user = db.users.find((u) => u.id === s.userId) || null;
    return refreshPlanStatus(user);
  }
  function getUser(id) {
    const db = loadDB();
    return db ? db.users.find((u) => u.id === id) || null : null;
  }

  /* ---------------- auth ---------------- */
  async function signup({ name, email, password, phone }) {
    name = String(name || "").trim();
    email = String(email || "").trim().toLowerCase();
    phone = String(phone || "").trim();
    if (name.length < 2) throw new Error("Please enter your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
    if (String(password).length < 6) throw new Error("Password must be at least 6 characters.");
    const db = loadDB();
    if (db.users.some((u) => u.email === email)) throw new Error("An account with this email already exists.");
    const s = salt();
    const user = {
      id: uid("usr"),
      name, email, phone,
      role: "user",
      status: "active",
      plan: "flex",
      lockUntil: null,
      balance: 0,
      walletBalance: 0,
      totalWalletAdded: 0,
      totalCardFees: 0,
      totalDeposited: 0,
      totalInterest: 0,
      lastInterestAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      salt: s,
      passwordHash: await hashPw(password, s)
    };
    db.users.push(user);
    saveDB(db);
    setSession(user.id);
    return user;
  }

  async function login(email, password) {
    email = String(email || "").trim().toLowerCase();
    const db = loadDB();
    const user = db.users.find((u) => u.email === email);
    if (!user) throw new Error("No account found with that email.");
    if (user.status === "suspended") throw new Error("This account is suspended. Contact support.");
    const h = await hashPw(password, user.salt);
    if (h !== user.passwordHash) throw new Error("Incorrect password. Please try again.");
    setSession(user.id);
    return user;
  }

  function logout() {
    clearSession();
    location.href = "index.html";
  }

  /* ---------------- interest engine ---------------- */
  function accrueInterest(user) {
    if (!user) return loadDB();
    const db = loadDB();
    const u = db.users.find((x) => x.id === user.id);
    if (!u || u.status !== "active") return db;
    refreshPlanStatus(u);
    const simple = u.plan === "locked";
    const rate = planRate(u.plan, db) / 100;
    let last = new Date(u.lastInterestAt || u.createdAt || Date.now());
    const now = new Date();
    let guard = 0;
    while (addMonths(last, 1) <= now && guard < 60) {
      const at = addMonths(last, 1);
      const interest = round2(u.balance * rate);
      if (interest > 0) {
        if (!simple) u.balance = round2(u.balance + interest);
        u.totalInterest = round2((u.totalInterest || 0) + interest);
        db.transactions.unshift({
          id: uid("txn"),
          userId: u.id,
          type: "interest",
          amount: interest,
          status: "completed",
          note: `${simple ? "Monthly simple interest" : "Monthly interest"} (${pct(planRate(u.plan, db))}) · ${planLabel(u.plan)}`,
          createdAt: at.toISOString()
        });
      }
      last = at;
      guard++;
    }
    u.lastInterestAt = last.toISOString();
    saveDB(db);
    return db;
  }

  function accrueAll() {
    const db = loadDB();
    const ids = db.users.map((u) => u.id);
    ids.forEach((id) => accrueInterest({ id }));
  }

  function creditInterestNow(userId) {
    const db = loadDB();
    const u = db.users.find((x) => x.id === userId);
    if (!u) return;
    refreshPlanStatus(u);
    const simple = u.plan === "locked";
    const rate = planRate(u.plan, db) / 100;
    const interest = round2(u.balance * rate);
    if (interest <= 0) return null;
    if (!simple) u.balance = round2(u.balance + interest);
    u.totalInterest = round2((u.totalInterest || 0) + interest);
    const tx = {
      id: uid("txn"),
      userId: u.id,
      type: "interest",
      amount: interest,
      status: "completed",
      note: `${simple ? "Manual simple interest payout" : "Manual interest credit"} (${pct(planRate(u.plan, db))}) · ${planLabel(u.plan)}`,
      createdAt: new Date().toISOString()
    };
    db.transactions.unshift(tx);
    u.lastInterestAt = new Date().toISOString();
    saveDB(db);
    return tx;
  }

  function nextPayout(user) {
    if (!user) return null;
    const base = new Date(user.lastInterestAt || Date.now());
    const next = addMonths(base, 1);
    const days = Math.ceil((next - Date.now()) / 86400000);
    return { date: next, days: Math.max(0, days) };
  }

  /* ---------------- money movements ---------------- */
  function addTx(db, tx) {
    db.transactions.unshift(Object.assign({
      id: uid("txn"),
      status: "completed",
      createdAt: new Date().toISOString()
    }, tx));
  }

  function applyPlan(user, plan, db) {
    plan = normalizePlan(plan);
    if (!user) return user;
    if (plan === "locked") {
      const lockUntil = lockEndFor(new Date());
      user.plan = "locked";
      user.lockUntil = user.lockUntil && new Date(user.lockUntil) > new Date(lockUntil)
        ? user.lockUntil
        : lockUntil;
      return user;
    }
    // A flexible or amount-based deposit cannot unlock an existing locked balance.
    if (user.plan !== "locked") {
      user.plan = plan;
      user.lockUntil = null;
    }
    return user;
  }

  function deposit(userId, amount, note, opts) {
    const db = loadDB();
    const u = db.users.find((x) => x.id === userId);
    if (!u) throw new Error("User not found.");
    amount = round2(amount);
    const status = (opts && opts.status) || "completed";
    const plan = opts && opts.plan;
    if (!(amount > 0)) throw new Error("Enter a valid amount.");
    if (amount < db.config.minDeposit) throw new Error(`Minimum deposit is ${money(db.config.minDeposit)}.`);
    if (amount > db.config.maxDeposit) throw new Error(`Maximum deposit is ${money(db.config.maxDeposit)}.`);
    if (plan) {
      const range = planRange(plan, db);
      if (amount < range.min) throw new Error(`Minimum for the ${planShortLabel(plan)} plan is ${money(range.min)}.`);
      if (amount > range.max) throw new Error(`Maximum for the ${planShortLabel(plan)} plan is ${money(range.max)}.`);
    }
    if (status === "completed") {
      applyPlan(u, plan, db);
      u.balance = round2(u.balance + amount);
      u.totalDeposited = round2((u.totalDeposited || 0) + amount);
    }
    const tx = {
      userId,
      type: "deposit",
      amount,
      status,
      note: note || (status === "pending" ? "Deposit awaiting confirmation" : "Deposit")
    };
    if (PLAN_IDS.indexOf(plan) >= 0) tx.plan = plan;
    addTx(db, tx);
    saveDB(db);
    return u;
  }

  /* ---------------- wallet ---------------- */
  function walletMethodLabel(method) {
    if (method === "credit") return "Credit card";
    if (method === "debit") return "Debit card";
    return "UPI";
  }
  function cardFeePct() {
    const raw = getConfig().cardFeePct;
    const n = Number(raw);
    return raw !== "" && raw != null && Number.isFinite(n) && n >= 0 ? n : 2;
  }
  function walletFee(amount, method) {
    const pct = cardFeePct();
    const paid = round2(amount);
    const fee = method === "credit" ? round2(paid * pct / 100) : 0;
    return { pct, fee, credit: round2(paid - fee) };
  }
  function walletBalance(userId) {
    const u = getUser(userId);
    return u ? round2(u.walletBalance || 0) : 0;
  }
  function walletTopUp(userId, amount, method) {
    const db = loadDB();
    const u = db.users.find((x) => x.id === userId);
    if (!u) throw new Error("User not found.");
    method = method === "credit" || method === "debit" ? method : "upi";
    amount = round2(amount);
    const min = Number(db.config.minWalletTopUp) > 0 ? Number(db.config.minWalletTopUp) : toUsdt(100);
    if (!(amount > 0)) throw new Error("Enter a valid amount.");
    if (amount < min) throw new Error(`Minimum wallet top-up is ${money(min)}.`);
    if (amount > db.config.maxDeposit) throw new Error(`Maximum top-up is ${money(db.config.maxDeposit)}.`);
    const { pct, fee, credit } = walletFee(amount, method);
    if (!(credit > 0)) throw new Error("The service charge is too high for this amount.");
    u.walletBalance = round2((u.walletBalance || 0) + credit);
    u.totalWalletAdded = round2((u.totalWalletAdded || 0) + credit);
    u.totalCardFees = round2((u.totalCardFees || 0) + fee);
    const label = walletMethodLabel(method);
    addTx(db, {
      userId,
      type: "wallet_topup",
      amount: credit,
      paid: amount,
      fee,
      method,
      status: "completed",
      note: method === "credit"
        ? `Wallet top-up via ${label} · ${pct}% service charge of ${money(fee)}`
        : `Wallet top-up via ${label}`
    });
    saveDB(db);
    return { user: u, paid: amount, fee, credit };
  }
  function payFromWallet(userId, amount, plan, note) {
    const db = loadDB();
    const u = db.users.find((x) => x.id === userId);
    if (!u) throw new Error("User not found.");
    amount = round2(amount);
    plan = normalizePlan(plan);
    if (!(amount > 0)) throw new Error("Enter a valid amount.");
    if (amount < db.config.minDeposit) throw new Error(`Minimum deposit is ${money(db.config.minDeposit)}.`);
    if (amount > db.config.maxDeposit) throw new Error(`Maximum deposit is ${money(db.config.maxDeposit)}.`);
    const range = planRange(plan, db);
    if (amount < range.min) throw new Error(`Minimum for the ${planShortLabel(plan)} plan is ${money(range.min)}.`);
    if (amount > range.max) throw new Error(`Maximum for the ${planShortLabel(plan)} plan is ${money(range.max)}.`);
    if (amount > (u.walletBalance || 0)) throw new Error("Amount exceeds your available wallet balance.");
    u.walletBalance = round2(u.walletBalance - amount);
    applyPlan(u, plan, db);
    u.balance = round2(u.balance + amount);
    u.totalDeposited = round2((u.totalDeposited || 0) + amount);
    addTx(db, {
      userId,
      type: "wallet_spend",
      amount,
      status: "completed",
      note: `Moved from wallet to ${planLabel(plan, db)}`
    });
    addTx(db, {
      userId,
      type: "deposit",
      amount,
      status: "completed",
      note: note || `Wallet deposit · ${planLabel(plan, db)}`,
      plan
    });
    saveDB(db);
    return u;
  }
  function walletTxForUser(userId) {
    return txForUser(userId).filter((t) => t.type === "wallet_topup" || t.type === "wallet_spend");
  }

  function requestWithdraw(userId, amount, note, payout) {
    const db = loadDB();
    const u = db.users.find((x) => x.id === userId);
    if (!u) throw new Error("User not found.");
    refreshPlanStatus(u);
    if (u.plan === "locked" && u.lockUntil && new Date(u.lockUntil) > new Date()) {
      throw new Error(`This balance is locked until ${shortDate(u.lockUntil)}. Withdrawals open at maturity.`);
    }
    amount = round2(amount);
    if (!(amount > 0)) throw new Error("Enter a valid amount.");
    if (amount < db.config.minWithdraw) throw new Error(`Minimum withdrawal is ${money(db.config.minWithdraw)}.`);
    if (amount > u.balance) throw new Error("Amount exceeds your available balance.");
    u.balance = round2(u.balance - amount);
    const tx = {
      userId,
      type: "withdraw",
      amount,
      status: "pending",
      note: note || "Withdrawal request"
    };
    if (payout && typeof payout === "object") {
      tx.payout = {
        name: String(payout.name || "").trim().slice(0, 80),
        bank: String(payout.bank || "").trim().slice(0, 80),
        account: String(payout.account || "").replace(/[\s-]+/g, "").slice(0, 34),
        ifsc: String(payout.ifsc || "").trim().toUpperCase().slice(0, 11),
        mobile: String(payout.mobile || "").trim().slice(0, 24)
      };
    }
    addTx(db, tx);
    saveDB(db);
    return u;
  }

  function approveWithdraw(txId) {
    const db = loadDB();
    const tx = db.transactions.find((t) => t.id === txId);
    if (!tx || tx.type !== "withdraw" || tx.status !== "pending") return null;
    tx.status = "completed";
    tx.note = tx.note.replace(/^Withdrawal request$/, "Withdrawal paid");
    saveDB(db);
    return tx;
  }

  function rejectWithdraw(txId) {
    const db = loadDB();
    const tx = db.transactions.find((t) => t.id === txId);
    if (!tx || tx.type !== "withdraw" || tx.status !== "pending") return null;
    const u = db.users.find((x) => x.id === tx.userId);
    if (u) u.balance = round2(u.balance + tx.amount);
    tx.status = "rejected";
    tx.note = "Withdrawal declined — funds returned";
    saveDB(db);
    return tx;
  }

  function completeDeposit(txId) {
    const db = loadDB();
    const tx = db.transactions.find((t) => t.id === txId);
    if (!tx || tx.type !== "deposit" || tx.status !== "pending") return null;
    const u = db.users.find((x) => x.id === tx.userId);
    if (u) {
      applyPlan(u, tx.plan, db);
      u.balance = round2(u.balance + tx.amount);
      u.totalDeposited = round2((u.totalDeposited || 0) + tx.amount);
    }
    tx.status = "completed";
    tx.note = "Deposit confirmed";
    saveDB(db);
    return tx;
  }

  function adjustBalance(userId, delta, note) {
    const db = loadDB();
    const u = db.users.find((x) => x.id === userId);
    if (!u) return null;
    delta = round2(delta);
    u.balance = round2(u.balance + delta);
    addTx(db, { userId, type: "adjustment", amount: delta, status: "completed", note: note || "Balance adjustment" });
    saveDB(db);
    return u;
  }

  function txForUser(userId) {
    const db = loadDB();
    return db.transactions
      .filter((t) => t.userId === userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  function allTx() {
    const db = loadDB();
    return db.transactions.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  function updateUser(userId, patch) {
    const db = loadDB();
    const u = db.users.find((x) => x.id === userId);
    if (!u) return null;
    Object.assign(u, patch);
    saveDB(db);
    return u;
  }

  /* ---------------- config ---------------- */
  function getConfig() { return loadDB().config; }
  function setConfig(patch) {
    const db = loadDB();
    db.config = Object.assign({}, db.config, patch, { currency: "USDT" });
    saveDB(db);
    return db.config;
  }

  /* ---------------- UI: icons ---------------- */
  const ICONS = {
    logo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17 10 7l4 6 2-3 4 7"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    deposit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 21h16"/></svg>',
    withdraw: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M4 3h16"/></svg>',
    activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3 8 4-16 3 8h4"/></svg>',
    admin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>',
    logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z"/></svg>',
    trend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h13a1 1 0 0 1 1 1v2"/><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M16 13h.01"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3 2.7-5 6-5s6 2 6 5"/><path d="M16 5.2a3.2 3.2 0 0 1 0 6"/><path d="M17.5 20c0-2.4-1-4-2.5-4.7"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5"/><path d="M12 17.5h.01"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m4 12.5 5 5 11-11"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18"/></svg>'
  };
  const icon = (name) => ICONS[name] || "";

  /* ---------------- UI: toast ---------------- */
  function toast(msg, type) {
    let stack = document.querySelector(".toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "toast-stack";
      document.body.appendChild(stack);
    }
    const el = document.createElement("div");
    el.className = "toast " + (type && type !== "success" ? type : "");
    el.innerHTML = `<span class="dot"></span><div>${msg}</div>`;
    stack.appendChild(el);
    setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 320); }, 3800);
  }

  /* ---------------- UI: confirm ---------------- */
  function confirmDialog(opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      const bd = document.createElement("div");
      bd.className = "modal-backdrop";
      bd.innerHTML = `
        <div class="modal" role="dialog" aria-modal="true">
          <h3>${escapeHtml(opts.title || "Are you sure?")}</h3>
          <p>${opts.message || ""}</p>
          <div class="modal-actions">
            <button class="btn btn-ghost" data-no>Cancel</button>
            <button class="btn ${opts.danger ? "btn-danger" : "btn-primary"}" data-yes>${escapeHtml(opts.confirmText || "Confirm")}</button>
          </div>
        </div>`;
      document.body.appendChild(bd);
      const done = (v) => { bd.remove(); resolve(v); };
      bd.querySelector("[data-yes]").onclick = () => done(true);
      bd.querySelector("[data-no]").onclick = () => done(false);
      bd.addEventListener("click", (e) => { if (e.target === bd) done(false); });
    });
  }

  /* ---------------- UI: header / footer ---------------- */
  function navLink(href, label, active) {
    return `<a href="${href}" class="${active ? "active" : ""}">${label}</a>`;
  }

  function renderHeader(user) {
    const mount = document.getElementById("site-header");
    if (!mount) return;
    const page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    const publicLinks = `
      ${navLink("index.html", "Home", page === "index.html" || page === "")}
      ${navLink("plans.html", "Plans", page === "plans.html")}
      ${navLink("calculator.html", "Calculator", page === "calculator.html")}
      ${navLink("wallet.html", "Wallet", page === "wallet.html")}
      ${navLink("index.html#how", "How it works", false)}
      ${navLink("index.html#faq", "FAQ", false)}
    `;
    const appLinks = `
      ${navLink("dashboard.html", "Dashboard", page === "dashboard.html")}
      ${navLink("plans.html", "Plans", page === "plans.html")}
      ${navLink("wallet.html", "Wallet", page === "wallet.html")}
      ${navLink("deposit.html", "Deposit", page === "deposit.html")}
      ${navLink("withdraw.html", "Withdraw", page === "withdraw.html")}
      ${navLink("transactions.html", "Activity", page === "transactions.html")}
    `;

    let actions;
    if (user) {
      const adminLink = user.role === "admin" ? `<a href="admin.html">${icon("admin")} Admin panel</a>` : "";
      actions = `
        <div class="user-menu">
          <button class="user-chip" id="userChip" aria-haspopup="true" aria-expanded="false">
            <span class="avatar">${initials(user.name)}</span>
            <span class="who"><b>${escapeHtml(user.name.split(" ")[0])}</b><span>${user.role === "admin" ? "Administrator" : "Investor"}</span></span>
          </button>
          <div class="dropdown" id="userDropdown">
            <a href="dashboard.html">${icon("grid")} Dashboard</a>
            <a href="plans.html">${icon("logo")} Plans</a>
            <a href="wallet.html">${icon("wallet")} Wallet</a>
            <a href="deposit.html">${icon("deposit")} Deposit funds</a>
            <a href="withdraw.html">${icon("withdraw")} Withdraw</a>
            ${adminLink}
            <div class="sep"></div>
            <button class="danger" type="button" data-action="logout">${icon("logout")} Sign out</button>
          </div>
        </div>`;
    } else {
      actions = `
        <a href="login.html" class="btn btn-ghost btn-sm">Sign in</a>
        <a href="login.html?mode=signup" class="btn btn-primary btn-sm">Create account</a>`;
    }

    mount.innerHTML = `
      <div class="demo-bar"><strong>Demo environment</strong> — balances are in USDT. Live rate: <b data-usdt-inr-rate="full">1 USDT = ₹92.38</b> <span class="rate-meta" data-usdt-rate-meta>reference rate</span> · <a href="#" class="rate-refresh" data-usdt-rate-refresh>Refresh</a>. Payments and returns are simulated; not a real financial product.</div>
      <header class="site-header">
        <div class="container nav" id="mainNav">
          <a class="brand" href="index.html">
            <span class="brand-mark">${icon("logo")}</span>
            <span>${escapeHtml(getConfig().brand)}</span>
            <small>DEMO</small>
          </a>
          <nav class="nav-links">${user ? appLinks : publicLinks}</nav>
          <div class="nav-actions">${actions}</div>
          <button class="nav-toggle" id="navToggle" aria-label="Toggle menu">☰</button>
        </div>
      </header>`;

    const chip = document.getElementById("userChip");
    const drop = document.getElementById("userDropdown");
    if (chip && drop) {
      chip.addEventListener("click", (e) => {
        e.stopPropagation();
        drop.classList.toggle("open");
        chip.setAttribute("aria-expanded", drop.classList.contains("open") ? "true" : "false");
      });
      document.addEventListener("click", () => drop.classList.remove("open"));
    }
    const toggle = document.getElementById("navToggle");
    const nav = document.getElementById("mainNav");
    if (toggle && nav) toggle.addEventListener("click", () => nav.classList.toggle("mobile-open"));
    const rateRefresh = mount.querySelector("[data-usdt-rate-refresh]");
    if (rateRefresh) {
      rateRefresh.addEventListener("click", async (e) => {
        e.preventDefault();
        if (rateRefresh.dataset.busy) return;
        rateRefresh.dataset.busy = "1";
        rateRefresh.textContent = "Updating…";
        try {
          await refreshRate(true);
          toast("Live USDT/INR rate updated. Reloading…");
          setTimeout(() => location.reload(), 700);
        } catch (_) {
          delete rateRefresh.dataset.busy;
          rateRefresh.textContent = "Refresh";
          syncRateUI();
          toast("Could not fetch the live rate. Showing the last known rate.", "warn");
        }
      });
    }
    const logoutBtn = mount.querySelector('[data-action="logout"]');
    if (logoutBtn) logoutBtn.addEventListener("click", () => logout());
  }

  function renderFooter() {
    const mount = document.getElementById("site-footer");
    if (!mount) return;
    const cfg = getConfig();
    mount.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div class="footer-brand">
              <a class="brand" href="index.html">
                <span class="brand-mark">${icon("logo")}</span><span>${escapeHtml(cfg.brand)}</span><small>DEMO</small>
              </a>
              <p>A proposed six-plan USDT fintech prototype. Compare ${pct(getConfig().monthlyRatePct)} flexible, ${pct(getConfig().lockedRatePct)} 1-year locked, and capped Starter/Growth plans at 5% or 7%, day by day — all simulated in your browser.</p>
            </div>
            <div>
              <h4>Platform</h4>
              <a href="dashboard.html">Dashboard</a>
              <a href="plans.html">Plans</a>
              <a href="wallet.html">Wallet</a>
              <a href="deposit.html">Deposit</a>
              <a href="withdraw.html">Withdraw</a>
              <a href="transactions.html">Activity</a>
            </div>
            <div>
              <h4>Learn</h4>
              <a href="index.html#how">How it works</a>
              <a href="calculator.html">Day-wise calculator</a>
              <a href="index.html#faq">FAQ</a>
              <a href="login.html">Account</a>
            </div>
            <div>
              <h4>Support</h4>
              <a href="mailto:${escapeHtml(cfg.supportEmail)}">${escapeHtml(cfg.supportEmail)}</a>
              <a href="admin.html">Admin panel</a>
              <a href="index.html#disclosure">Risk disclosure</a>
            </div>
          </div>
          <div class="disclosure" id="disclosure">
            <strong>Important:</strong> ${escapeHtml(cfg.brand)} is a software demonstration. It is not a bank, broker, fund or licensed financial services provider, and it does not accept real money.
            Any balances, deposits, withdrawals and returns shown are simulated and stored only in your browser's local storage. The proposed terms shown here — ${pct(cfg.monthlyRatePct)} per month with no lock-in
            and ${pct(cfg.lockedRatePct)} per month with a ${Number(cfg.lockPeriodDays) || 365}-day lock-in — are illustrative commercial proposals, not live deposit products. They remain disabled in a real launch until the required
            regulatory approvals, partner agreements and legal disclosures are in place. Fixed returns of this kind are not typical of regulated investments and must not be presented as guaranteed. Nothing here is financial, tax or legal advice.
          </div>
          <div class="footer-bottom">
            <span>© ${new Date().getFullYear()} ${escapeHtml(cfg.brand)} — demo build. All figures in USDT at <span data-usdt-inr-rate>₹92.38</span>/USDT and simulated.</span>
            <span>Built with plain HTML, CSS &amp; JavaScript.</span>
          </div>
        </div>
      </footer>`;
  }

  /* ---------------- UI: reveal ---------------- */
  function revealInit() {
    const els = document.querySelectorAll(".reveal");
    if (!els.length) return;
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    els.forEach((el) => io.observe(el));
  }

  /* ---------------- init ---------------- */
  let readyResolve;
  const ready = new Promise((res) => { readyResolve = res; });

  async function init() {
    await ensureSeed();
    await ensureRate();
    const authMode = document.body.dataset.auth || "any"; // any | required | guest | admin
    let user = currentUser();

    // Suspended accounts lose their session immediately.
    if (user && user.status === "suspended") {
      clearSession();
      user = null;
    }

    if (authMode === "guest" && user) {
      location.replace(user.role === "admin" ? "admin.html" : "dashboard.html");
      return null;
    }
    if ((authMode === "required" || authMode === "admin") && !user) {
      const next = encodeURIComponent((location.pathname.split("/").pop() || "dashboard.html") + location.search);
      location.replace("login.html?next=" + next);
      return null;
    }
    if (authMode === "admin" && user && user.role !== "admin") {
      location.replace("dashboard.html");
      return null;
    }

    if (user) {
      accrueInterest(user);
      user = currentUser();
    }

    renderHeader(user);
    renderFooter();
    syncRateUI();
    revealInit();
    return user;
  }

  window.AC = {
    ready,
    // db
    loadDB, saveDB, resetDB,
    // utils
    round2, uid, money, pct, shortDate, dayMonth, timeAgo, addMonths, daysFromNow,
    toUsdt, inrPerUsdt: INR_PER_USDT, rateDate: RATE_DATE, rateSource: RATE_SOURCE,
    getInrRate: () => liveInrPerUsdt, ensureRate, refreshRate, syncRateUI,
    escapeHtml, initials, icon,
    // plans
    PLAN_IDS, normalizePlan, planRate, planRange, planRangeText, planShortLabel,
    planDays, planLabel, lockEndFor, refreshPlanStatus, applyPlan,
    // auth
    currentUser, getUser, signup, login, logout, setSession, clearSession,
    // interest
    accrueInterest, accrueAll, creditInterestNow, nextPayout,
    // money
    deposit, requestWithdraw, approveWithdraw, rejectWithdraw, completeDeposit, adjustBalance,
    walletMethodLabel, cardFeePct, walletFee, walletBalance, walletTopUp, payFromWallet, walletTxForUser,
    txForUser, allTx, updateUser,
    // config
    getConfig, setConfig,
    // ui
    toast, confirmDialog, renderHeader, renderFooter
  };

  document.addEventListener("DOMContentLoaded", () => {
    init()
      .then((user) => {
        readyResolve(user);
        document.dispatchEvent(new CustomEvent("ac:ready", { detail: { user } }));
      })
      .catch((err) => {
        console.error("Init failed:", err);
        readyResolve(null);
        document.dispatchEvent(new CustomEvent("ac:ready", { detail: { user: null } }));
      });
  });
})();
