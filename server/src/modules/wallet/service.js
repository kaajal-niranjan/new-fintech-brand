import { formatUsdtCents } from "../../../../shared/money.js";
import { transaction } from "../../db/index.js";
import { ApiError } from "../../utils/http.js";
import { getConfig } from "../settings/service.js";
import { findUserById, getUser } from "../users/service.js";
import { userDto } from "../users/dto.js";
import { assertDepositAmount, planLabel, resolvePlan } from "../plans/service.js";
import { insertTransaction } from "../transactions/service.js";
import { applyPlan } from "../deposits/service.js";

const METHOD_LABELS = { upi: "UPI", debit: "Debit card", credit: "Credit card" };

export function walletFee(amountCents, method, config) {
  const pct = Number(config.cardFeePct) || 0;
  const fee = method === "credit" ? Math.round((amountCents * pct) / 100) : 0;
  return { pct, fee, credit: amountCents - fee };
}

export function topUpWallet(userRow, input) {
  const config = getConfig();
  const amount = Number(input.amountCents);
  const method = METHOD_LABELS[input.method] ? input.method : "upi";

  if (!(amount > 0)) throw ApiError.badRequest("Enter a valid amount.");
  if (amount < Number(config.minWalletTopUpCents)) {
    throw ApiError.badRequest(`Minimum wallet top-up is ${formatUsdtCents(config.minWalletTopUpCents)}.`);
  }
  if (amount > Number(config.maxDepositCents)) {
    throw ApiError.badRequest(`Maximum top-up is ${formatUsdtCents(config.maxDepositCents)}.`);
  }

  const { pct, fee, credit } = walletFee(amount, method, config);
  if (credit <= 0) throw ApiError.badRequest("The service charge is too high for this amount.");

  return transaction((db) => {
    const fresh = findUserById(userRow.id, db);
    db.prepare(
      `UPDATE users SET
        wallet_balance_cents = wallet_balance_cents + ?,
        total_wallet_added_cents = total_wallet_added_cents + ?,
        total_card_fees_cents = total_card_fees_cents + ?
       WHERE id = ?`
    ).run(credit, credit, fee, fresh.id);

    const note =
      method === "credit"
        ? `Wallet top-up via ${METHOD_LABELS[method]} · ${pct}% service charge of ${formatUsdtCents(fee)}`
        : `Wallet top-up via ${METHOD_LABELS[method]}`;

    const tx = insertTransaction(db, {
      userId: fresh.id,
      type: "wallet_topup",
      amountCents: credit,
      paidCents: amount,
      feeCents: fee,
      method,
      note
    });

    return { user: userDto(getUser(fresh.id, db), config), transaction: tx, paidCents: amount, feeCents: fee, creditCents: credit };
  });
}

export function transferToPlan(userRow, input) {
  const config = getConfig();
  const amount = Number(input.amountCents);
  const plan = resolvePlan(userRow, input.plan);
  assertDepositAmount(amount, plan, config);

  return transaction((db) => {
    const fresh = findUserById(userRow.id, db);
    if (amount > fresh.wallet_balance_cents) {
      throw ApiError.badRequest("Amount exceeds your available wallet balance.");
    }

    db.prepare("UPDATE users SET wallet_balance_cents = wallet_balance_cents - ? WHERE id = ?").run(amount, fresh.id);
    applyPlan(db, fresh, plan, config);
    db.prepare(
      "UPDATE users SET balance_cents = balance_cents + ?, total_deposited_cents = total_deposited_cents + ? WHERE id = ?"
    ).run(amount, amount, fresh.id);

    insertTransaction(db, {
      userId: fresh.id,
      type: "wallet_spend",
      amountCents: amount,
      method: "wallet",
      note: `Moved from wallet to ${planLabel(plan)}`
    });
    const tx = insertTransaction(db, {
      userId: fresh.id,
      type: "deposit",
      amountCents: amount,
      method: "wallet",
      note: `Wallet deposit · ${planLabel(plan)}`,
      plan
    });

    return { user: userDto(getUser(fresh.id, db), config), transaction: tx };
  });
}
