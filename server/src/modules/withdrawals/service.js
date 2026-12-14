import { formatUsdtCents } from "../../../../shared/money.js";
import { transaction } from "../../db/index.js";
import { ApiError } from "../../utils/http.js";
import { newId } from "../../utils/crypto.js";
import { getConfig } from "../settings/service.js";
import { findUserById, getUser } from "../users/service.js";
import { userDto } from "../users/dto.js";
import { isLocked } from "../users/dto.js";
import { insertTransaction, txDto } from "../transactions/service.js";

export function requestWithdrawal(userRow, input) {
  const config = getConfig();
  const amount = Number(input.amountCents);

  return transaction((db) => {
    let fresh = findUserById(userRow.id, db);
    if (!fresh) throw ApiError.notFound("Investor not found.");
    if (isLocked(fresh)) {
      throw ApiError.badRequest("This balance is locked until maturity. Withdrawals open on the maturity date.");
    }
    if (!(amount > 0)) throw ApiError.badRequest("Enter a valid amount.");
    if (amount < Number(config.minWithdrawCents)) {
      throw ApiError.badRequest(`Minimum withdrawal is ${formatUsdtCents(config.minWithdrawCents)}.`);
    }
    if (amount > fresh.balance_cents) {
      throw ApiError.badRequest("Amount exceeds your available balance.");
    }

    db.prepare("UPDATE users SET balance_cents = balance_cents - ? WHERE id = ?").run(amount, fresh.id);
    const tx = insertTransaction(db, {
      userId: fresh.id,
      type: "withdraw",
      amountCents: amount,
      method: "bank",
      status: "pending",
      note: `Withdrawal request to ${input.payout.bank} (A/C ending ${input.payout.account.slice(-4)})`,
      payout: input.payout
    });

    return { user: userDto(getUser(fresh.id, db), config), transaction: tx };
  });
}

export function approveWithdrawal(txId, actorId, ip) {
  const config = getConfig();
  return transaction((db) => {
    const row = db.prepare("SELECT * FROM transactions WHERE id = ?").get(txId);
    if (!row || row.type !== "withdraw" || row.status !== "pending") {
      throw ApiError.notFound("Pending withdrawal not found.");
    }
    db.prepare("UPDATE transactions SET status = 'completed', note = ? WHERE id = ?").run("Withdrawal paid", txId);
    db.prepare(
      "INSERT INTO audit_logs (id, actor_user_id, action, target, metadata_json, ip, created_at) VALUES (?, ?, 'withdrawal.approve', ?, ?, ?, ?)"
    ).run(newId("aud"), actorId, txId, JSON.stringify({ amountCents: row.amount_cents }), ip || null, new Date().toISOString());
    return { transaction: txDto(db.prepare("SELECT * FROM transactions WHERE id = ?").get(txId)), user: userDto(getUser(row.user_id, db), config) };
  });
}

export function rejectWithdrawal(txId, actorId, ip) {
  const config = getConfig();
  return transaction((db) => {
    const row = db.prepare("SELECT * FROM transactions WHERE id = ?").get(txId);
    if (!row || row.type !== "withdraw" || row.status !== "pending") {
      throw ApiError.notFound("Pending withdrawal not found.");
    }
    db.prepare("UPDATE users SET balance_cents = balance_cents + ? WHERE id = ?").run(row.amount_cents, row.user_id);
    db.prepare("UPDATE transactions SET status = 'rejected', note = ? WHERE id = ?").run(
      "Withdrawal declined — funds returned",
      txId
    );
    db.prepare(
      "INSERT INTO audit_logs (id, actor_user_id, action, target, metadata_json, ip, created_at) VALUES (?, ?, 'withdrawal.reject', ?, ?, ?, ?)"
    ).run(newId("aud"), actorId, txId, JSON.stringify({ amountCents: row.amount_cents }), ip || null, new Date().toISOString());
    return { transaction: txDto(db.prepare("SELECT * FROM transactions WHERE id = ?").get(txId)), user: userDto(getUser(row.user_id, db), config) };
  });
}
