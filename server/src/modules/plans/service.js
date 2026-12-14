import {
  AMOUNT_PLAN_IDS,
  DEFAULT_CONFIG,
  PLAN_IDS,
  PLAN_NAMES
} from "../../../../shared/constants.js";
import { formatUsdtCents, normalizePlan, planRange } from "../../../../shared/money.js";
import { ApiError } from "../../utils/http.js";

export const isKnownPlan = (plan) => PLAN_IDS.includes(plan);

export function resolvePlan(userRow, requestedPlan) {
  const plan = normalizePlan(requestedPlan);
  // An active lock-in cannot be escaped by choosing another plan.
  if (userRow.plan === "locked" && userRow.lock_until && new Date(userRow.lock_until).getTime() > Date.now()) {
    return "locked";
  }
  return plan;
}

export function lockEndFrom(config, start = new Date()) {
  const days = Number(config.lockPeriodDays) || 365;
  const end = new Date(start);
  end.setDate(end.getDate() + days);
  return end.toISOString();
}

export function planLabel(plan) {
  return PLAN_NAMES[normalizePlan(plan)] || PLAN_NAMES.flex;
}

export function planRangeFor(plan, config = DEFAULT_CONFIG) {
  return planRange(plan, config);
}

export function assertDepositAmount(amountCents, plan, config) {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw ApiError.badRequest("Enter a valid amount.");
  }
  if (amountCents < Number(config.minDepositCents)) {
    throw ApiError.badRequest(`Minimum deposit is ${formatUsdtCents(config.minDepositCents)}.`);
  }
  if (amountCents > Number(config.maxDepositCents)) {
    throw ApiError.badRequest(`Maximum deposit is ${formatUsdtCents(config.maxDepositCents)}.`);
  }
  if (AMOUNT_PLAN_IDS.includes(plan)) {
    const { minCents, maxCents } = planRangeFor(plan, config);
    if (amountCents < minCents) {
      throw ApiError.badRequest(`Minimum for the ${planLabel(plan)} plan is ${formatUsdtCents(minCents)}.`);
    }
    if (amountCents > maxCents) {
      throw ApiError.badRequest(`Maximum for the ${planLabel(plan)} plan is ${formatUsdtCents(maxCents)}.`);
    }
  }
}
