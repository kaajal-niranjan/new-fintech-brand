import { fromCents, formatInrCents, formatUsdtCents, pct as formatPct, toCents } from "../../../shared/money.js";

/** Format integer cents as USDT. */
export const money = (cents, options) => formatUsdtCents(cents, options);

/** Format a plain USDT number (not cents) for projections. */
export const moneyValue = (amount, options) =>
  formatUsdtCents(Math.round((Number(amount) || 0) * 100), options);

/** Format integer cents as INR using the live USDT/INR rate. */
export const inr = (cents, rate) => formatInrCents(cents, rate);

/** Format a plain USDT number as INR. */
export const inrValue = (amount, rate) =>
  `₹${((Number(amount) || 0) * (Number(rate) || 0)).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

export const pct = formatPct;
export { fromCents, toCents };

export const shortDate = (iso, locale = "en-IN") => {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" });
};

export const shortMonth = (date, locale = "en-IN") =>
  new Date(date).toLocaleDateString(locale, { month: "short" });

export const timeAgo = (iso, locale = "en-IN") => {
  if (!iso) return "—";
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (!Number.isFinite(seconds)) return "—";
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return shortDate(iso, locale);
};

export const rateMetaText = (rate) => {
  if (!rate || !rate.at) return "reference rate";
  if (rate.source === "CoinGecko") return `updated ${timeAgo(rate.at)}`;
  return `${rate.source || "reference rate"} · ${timeAgo(rate.at)}`;
};

export const initials = (name) =>
  String(name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

export const formatNumber = (value, decimals = 2) =>
  (Number(value) || 0).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });

export const formatDate = (date) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(date);
