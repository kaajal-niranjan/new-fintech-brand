import {
  AMOUNT_PLAN_IDS,
  DEFAULT_CONFIG,
  PLAN_IDS,
  PLAN_NAMES
} from "../../../shared/constants.js";
import {
  fromCents,
  normalizePlan,
  planDays as sharedPlanDays,
  planRange as sharedPlanRange,
  planRate
} from "../../../shared/money.js";

export { PLAN_IDS, AMOUNT_PLAN_IDS, PLAN_NAMES, normalizePlan, planRate, fromCents };

/** Deposit band in integer cents. */
export const planRange = (plan, config = DEFAULT_CONFIG) => sharedPlanRange(plan, config);

/** Deposit band in whole USDT for display and validation. */
export const planRangeUsdt = (plan, config = DEFAULT_CONFIG) => {
  const { minCents, maxCents } = planRange(plan, config);
  return { min: fromCents(minCents), max: fromCents(maxCents) };
};

export const planRangeText = (plan, config = DEFAULT_CONFIG) => {
  const { min, max } = planRangeUsdt(plan, config);
  const format = (value) => Number(value).toLocaleString("en-US", { maximumFractionDigits: 2 });
  return `${format(min)}–${format(max)} USDT`;
};

export const planDays = (config = DEFAULT_CONFIG) => sharedPlanDays(config);

export const planShortLabel = (plan) => PLAN_NAMES[normalizePlan(plan)] || PLAN_NAMES.flex;

export const planLabel = (plan, config = DEFAULT_CONFIG) => {
  const normalized = normalizePlan(plan);
  if (AMOUNT_PLAN_IDS.includes(normalized)) {
    return `${planShortLabel(normalized)} · ${planRangeText(normalized, config)}`;
  }
  if (normalized !== "locked") return "Flexible · no lock-in";
  const days = planDays(config);
  return days === 365 ? "1-year lock-in" : `${days}-day lock-in`;
};

/** Card service charge in cents (credit cards only). */
export const walletFee = (amountCents, method, config = DEFAULT_CONFIG) => {
  const feePct = Number(config.cardFeePct) || 0;
  const paidCents = Math.max(0, Math.round(Number(amountCents) || 0));
  const feeCents = method === "credit" ? Math.round((paidCents * feePct) / 100) : 0;
  return { pct: feePct, feeCents, creditCents: paidCents - feeCents };
};

export const planOptionList = (config = DEFAULT_CONFIG) => {
  const lockDays = planDays(config);
  const lockedName = lockDays === 365 ? "Locked · 1-year" : `Locked · ${lockDays}-day`;
  return [
    { id: "flex", rate: planRate("flex", config), name: "Flexible", meta: "No lock-in · withdraw anytime" },
    {
      id: "starter",
      rate: planRate("starter", config),
      name: "Starter 5%",
      meta: `${planRangeText("starter", config)} · no lock-in`
    },
    {
      id: "starter7",
      rate: planRate("starter7", config),
      name: "Starter 7%",
      meta: `${planRangeText("starter7", config)} · no lock-in`
    },
    {
      id: "growth5",
      rate: planRate("growth5", config),
      name: "Growth 5%",
      meta: `${planRangeText("growth5", config)} · no lock-in`
    },
    {
      id: "growth",
      rate: planRate("growth", config),
      name: "Growth 7%",
      meta: `${planRangeText("growth", config)} · no lock-in`
    },
    {
      id: "locked",
      rate: planRate("locked", config),
      name: lockedName,
      meta: `${lockDays}-day lock · monthly simple payout`
    }
  ];
};
