import { PLAN_IDS, AMOUNT_PLAN_IDS, DEFAULT_CONFIG, PLAN_NAMES } from "./constants.js";

export const cents = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return NaN;
  return Math.round(n);
};

export const toCents = (amount) => {
  const n = Number(String(amount).replace(/,/g, "").trim());
  if (!Number.isFinite(n) || n < 0) return NaN;
  return Math.round(n * 100);
};

export const fromCents = (value) => Math.round(Number(value) || 0) / 100;

export const formatUsdtCents = (value, { unit = true, cents: decimals = 2 } = {}) => {
  const amount = (Math.round(Number(value) || 0) / 100).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
  return unit ? `${amount} USDT` : amount;
};

export const formatInrCents = (value, rate) => {
  const amount = ((Math.round(Number(value) || 0) / 100) * (Number(rate) || 0)).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  return `₹${amount}`;
};

export const normalizePlan = (plan) => (PLAN_IDS.includes(plan) ? plan : "flex");

export const isAmountPlan = (plan) => AMOUNT_PLAN_IDS.includes(plan);

export const planRate = (plan, config = DEFAULT_CONFIG) => {
  switch (normalizePlan(plan)) {
    case "locked":
      return Number(config.lockedRatePct ?? DEFAULT_CONFIG.lockedRatePct);
    case "starter":
      return Number(config.starterRatePct ?? DEFAULT_CONFIG.starterRatePct);
    case "starter7":
      return Number(config.starter7RatePct ?? DEFAULT_CONFIG.starter7RatePct);
    case "growth5":
      return Number(config.growth5RatePct ?? DEFAULT_CONFIG.growth5RatePct);
    case "growth":
      return Number(config.growthRatePct ?? DEFAULT_CONFIG.growthRatePct);
    default:
      return Number(config.monthlyRatePct ?? DEFAULT_CONFIG.monthlyRatePct);
  }
};

export const planRange = (plan, config = DEFAULT_CONFIG) => {
  const normalized = normalizePlan(plan);
  if (normalized === "starter" || normalized === "starter7") {
    return {
      minCents: Number(config.starterMinCents ?? DEFAULT_CONFIG.starterMinCents),
      maxCents: Number(config.starterMaxCents ?? DEFAULT_CONFIG.starterMaxCents)
    };
  }
  if (normalized === "growth5" || normalized === "growth") {
    return {
      minCents: Number(config.growthMinCents ?? DEFAULT_CONFIG.growthMinCents),
      maxCents: Number(config.growthMaxCents ?? DEFAULT_CONFIG.growthMaxCents)
    };
  }
  return {
    minCents: Number(config.minDepositCents ?? DEFAULT_CONFIG.minDepositCents),
    maxCents: Number(config.maxDepositCents ?? DEFAULT_CONFIG.maxDepositCents)
  };
};

export const planRangeText = (plan, config = DEFAULT_CONFIG) => {
  const { minCents, maxCents } = planRange(plan, config);
  const fmt = (v) => (v / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
  return `${fmt(minCents)}–${fmt(maxCents)} USDT`;
};

export const planShortLabel = (plan) => PLAN_NAMES[normalizePlan(plan)] || PLAN_NAMES.flex;

export const planDays = (config = DEFAULT_CONFIG) => {
  const n = Number(config.lockPeriodDays);
  return Number.isFinite(n) && n > 0 ? n : 365;
};

export const pct = (value) => {
  const n = Number(value) || 0;
  return `${n.toFixed(2).replace(/\.00$/, "")}%`;
};

export const addMonths = (date, months) => {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return d;
};

export const daysFromNow = (days) => new Date(Date.now() + days * 86400000).toISOString();

export const initials = (name) =>
  String(name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

/**
 * Escape a value for safe insertion into CSV cells. React escapes all HTML by
 * default; this helper protects spreadsheet exports from formula injection.
 */
export const csvCell = (value) => {
  const text = String(value ?? "");
  const guarded = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${guarded.replace(/"/g, '""')}"`;
};
