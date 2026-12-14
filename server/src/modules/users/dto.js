import { PLAN_NAMES } from "../../../../shared/constants.js";
import { planRate } from "../../../../shared/money.js";
import { addMonths, daysBetween } from "../../utils/dates.js";

export const isLocked = (row, now = Date.now()) =>
  row.plan === "locked" && Boolean(row.lock_until) && new Date(row.lock_until).getTime() > now;

export function userDto(row, config) {
  if (!row) return null;
  const locked = isLocked(row);
  const anchor = new Date(row.last_interest_at || row.created_at || Date.now());
  const nextDate = addMonths(anchor, 1);
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || "",
    role: row.role,
    status: row.status,
    plan: row.plan,
    planName: PLAN_NAMES[row.plan] || "Flexible",
    planRatePct: config ? planRate(row.plan, config) : undefined,
    lockUntil: row.lock_until || null,
    locked,
    balanceCents: Number(row.balance_cents) || 0,
    walletBalanceCents: Number(row.wallet_balance_cents) || 0,
    totalWalletAddedCents: Number(row.total_wallet_added_cents) || 0,
    totalCardFeesCents: Number(row.total_card_fees_cents) || 0,
    totalDepositedCents: Number(row.total_deposited_cents) || 0,
    totalInterestCents: Number(row.total_interest_cents) || 0,
    lastInterestAt: row.last_interest_at,
    createdAt: row.created_at,
    nextPayout: {
      date: nextDate.toISOString(),
      days: Math.max(0, daysBetween(Date.now(), nextDate))
    }
  };
}

export const publicUserDto = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    status: row.status
  };
};
