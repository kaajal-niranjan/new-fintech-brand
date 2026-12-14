import { formatUsdtCents } from "../../../../shared/money.js";
import { transaction } from "../../db/index.js";
import { ApiError } from "../../utils/http.js";
import { newId } from "../../utils/crypto.js";
import { getConfig } from "../settings/service.js";
import { getUser, findUserById } from "../users/service.js";
import { userDto } from "../users/dto.js";
import { planLabel, assertDepositAmount, resolvePlan } from "../plans/service.js";
import { insertTransaction } from "../transactions/service.js";

export function applyPlan(db, userRow, plan, config, at = new Date()) {
  const activeLock =
    userRow.plan === "locked" && userRow.lock_until && new Date(userRow.lock_until).getTime() > at.getTime();

  if (activeLock) {
    db.prepare("UPDATE users SET plan = 'locked' WHERE id = ?").run(userRow.id);
    return { plan: "locked", lockUntil: userRow.lock_until };
  }

  if (plan === "locked") {
    const lockDays = Number(config.lockPeriodDays) || 365;
    const lockUntil = new Date(at.getTime() + lockDays * 86400000).toISOString();
    db.prepare("UPDATE users SET plan = 'locked', lock_until = ? WHERE id = ?").run(lockUntil, userRow.id);
    return { plan: "locked", lockUntil };
  }

  db.prepare("UPDATE users SET plan = ?, lock_until = NULL WHERE id = ?").run(plan, userRow.id);
  return { plan, lockUntil: null };
}

export function createDeposit(userRow, input) {
  const config = getConfig();
  const plan = resolvePlan(userRow, input.plan);
  const amount = Number(input.amountCents);
  assertDepositAmount(amount, plan, config);

  const method = input.method === "stripe" ? "stripe" : "demo";
  if (method === "stripe" && !config.stripeLink) {
    throw ApiError.badRequest("Card payments are not configured.");
  }

  return transaction((db) => {
    const fresh = findUserById(userRow.id, db);
    const fee = method === "stripe" ? Math.round((amount * Number(config.cardFeePct)) / 100) : 0;
    const credited = amount - fee;
    if (credited <= 0) throw ApiError.badRequest("The service charge is too high for this amount.");

    let status = "completed";
    let note;
    if (method === "stripe") {
      status = "pending";
      note = `Card payment awaiting confirmation · ${planLabel(plan)}`;
    } else {
      note = `Deposit credited instantly · ${planLabel(plan)}`;
    }

    if (status === "completed") {
      applyPlan(db, fresh, plan, config);
      db.prepare(
        "UPDATE users SET balance_cents = balance_cents + ?, total_deposited_cents = total_deposited_cents + ? WHERE id = ?"
      ).run(credited, credited, fresh.id);
    }

    const tx = insertTransaction(db, {
      userId: fresh.id,
      type: "deposit",
      amountCents: credited,
      paidCents: method === "stripe" ? amount : null,
      feeCents: method === "stripe" ? fee : null,
      method,
      status,
      note,
      plan
    });

    return { user: userDto(getUser(fresh.id, db), config), transaction: tx, feeCents: fee, creditedCents: credited };
  });
}

export function completePendingDeposit(txId, actorId) {
  const config = getConfig();
  return transaction((db) => {
    const tx = db.prepare("SELECT * FROM transactions WHERE id = ?").get(txId);
    if (!tx || tx.type !== "deposit" || tx.status !== "pending") {
      throw ApiError.notFound("Pending deposit not found.");
    }
    const user = findUserById(tx.user_id, db);
    if (!user) throw ApiError.notFound("Investor not found.");

    const plan = resolvePlan(user, tx.plan || user.plan);
    applyPlan(db, user, plan, config);
    db.prepare(
      "UPDATE users SET balance_cents = balance_cents + ?, total_deposited_cents = total_deposited_cents + ? WHERE id = ?"
    ).run(tx.amount_cents, tx.amount_cents, user.id);
    db.prepare("UPDATE transactions SET status = 'completed', note = ? WHERE id = ?").run(
      `Deposit confirmed by administrator`,
      tx.id
    );
    db.prepare(
      "INSERT INTO audit_logs (id, actor_user_id, action, target, metadata_json, ip, created_at) VALUES (?, ?, 'deposit.complete', ?, ?, NULL, ?)"
    ).run(newId("aud"), actorId, tx.id, JSON.stringify({ amountCents: tx.amount_cents }), new Date().toISOString());

    return userDto(getUser(user.id, db), config);
  });
}

export function depositSummary(amount, method, config) {
  const fee = method === "stripe" ? Math.round((amount * Number(config.cardFeePct)) / 100) : 0;
  return { fee, credited: amount - fee, label: formatUsdtCents(amount) };
}
