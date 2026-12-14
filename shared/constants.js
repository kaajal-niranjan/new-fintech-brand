/**
 * Domain constants shared by the API and the React client.
 * Keep these values free of browser or Node-specific APIs.
 */

export const PLAN_IDS = Object.freeze(["flex", "starter", "starter7", "growth5", "growth", "locked"]);
export const AMOUNT_PLAN_IDS = Object.freeze(["starter", "starter7", "growth5", "growth"]);
export const PLAN_NAMES = Object.freeze({
  flex: "Flexible",
  starter: "Starter 5%",
  starter7: "Starter 7%",
  growth5: "Growth 5%",
  growth: "Growth 7%",
  locked: "Locked"
});

export const USER_ROLES = Object.freeze(["user", "admin"]);
export const USER_STATUSES = Object.freeze(["active", "suspended"]);
export const TRANSACTION_STATUSES = Object.freeze(["completed", "pending", "rejected"]);
export const TRANSACTION_TYPES = Object.freeze([
  "deposit",
  "withdraw",
  "interest",
  "adjustment",
  "wallet_topup",
  "wallet_spend"
]);
export const PAYMENT_METHODS = Object.freeze(["upi", "debit", "credit", "demo", "wallet", "stripe"]);

export const DAYS_PER_YEAR = 365;
export const MONTHS_PER_YEAR = 12;
export const MAX_CALC_DAYS = 3650;
export const REST_DAYS = DAYS_PER_YEAR / MONTHS_PER_YEAR;
export const FALLBACK_INR_PER_USDT = 92.38;
export const SESSION_COOKIE = "nfb_session";
export const CSRF_HEADER = "x-csrf-token";

export const DEFAULT_CONFIG = Object.freeze({
  brand: "New Fintech Brand",
  monthlyRatePct: 5,
  lockedRatePct: 7,
  lockPeriodDays: 365,
  starterRatePct: 5,
  starter7RatePct: 7,
  starterMinCents: 10000,
  starterMaxCents: 50000,
  growth5RatePct: 5,
  growthRatePct: 7,
  growthMinCents: 50000,
  growthMaxCents: 100000,
  minDepositCents: 541,
  minWithdrawCents: 108,
  maxDepositCents: 1082485,
  cardFeePct: 2,
  minWalletTopUpCents: 108,
  paymentMode: "demo",
  stripeLink: "",
  supportEmail: "support@newfintechbrand.demo",
  locale: "en-IN"
});

export const CONFIG_MONEY_KEYS = Object.freeze([
  "starterMinCents",
  "starterMaxCents",
  "growthMinCents",
  "growthMaxCents",
  "minDepositCents",
  "minWithdrawCents",
  "maxDepositCents",
  "minWalletTopUpCents"
]);

export const PUBLIC_CONFIG_KEYS = Object.freeze([
  "brand",
  "monthlyRatePct",
  "lockedRatePct",
  "lockPeriodDays",
  "starterRatePct",
  "starter7RatePct",
  "starterMinCents",
  "starterMaxCents",
  "growth5RatePct",
  "growthRatePct",
  "growthMinCents",
  "growthMaxCents",
  "minDepositCents",
  "minWithdrawCents",
  "maxDepositCents",
  "cardFeePct",
  "minWalletTopUpCents",
  "paymentMode",
  "stripeLink",
  "supportEmail",
  "locale"
]);

export const RATE_CACHE_TTL_MS = 15 * 60 * 1000;
export const RATE_FETCH_TIMEOUT_MS = 2500;
