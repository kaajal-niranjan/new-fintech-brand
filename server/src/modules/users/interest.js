import { PLAN_NAMES } from "../../../../shared/constants.js";
import { planRate } from "../../../../shared/money.js";
import { getDb, nowIso, transaction } from "../../db/index.js";
import { addMonths, daysBetween } from "../../utils/dates.js";
import { newId } from "../../utils/crypto.js";
import { getConfig } from "../settings/service.js";
import { findUserById } from "./service.js";

function interestNote(simple, rate, plan, manual) {
  const prefix = manual ? "Manual interest credit" : simple ? "Monthly simple interest" : "Monthly interest";
  return `${prefix} (${rate}% p.m.) · ${PLAN_NAMES[plan] || "Flexible"}`;
}

function applyOneCredit(db, row, at, manual) {
  const config = getConfig();
  const rate = planRate(row.plan, config);
  const simple = row.plan === "locked";
  const interest = Math.round((row.balance_cents * rate) / 100);
  if (interest <= 0) return 0;

  db.prepare("UPDATE users SET balance_cents = ?, total_interest_cents = ? WHERE id = ?").run(
    simple ? row.balance_cents : row.balance_cents + interest,
    row.total_interest_cents + interest,
    row.id
  );
  db.prepare(
    `INSERT INTO transactions (id, user_id, type, amount_cents, status, note, plan, created_at)
     VALUES (?, ?, 'interest', ?, 'completed', ?, ?, ?)`
  ).run(
    newId("txn"),
    row.id,
    interest,
    interestNote(simple, rate, row.plan, manual),
    row.plan,
    at.toISOString()
  );
  return interest;
}

export function accrueForUser(userId) {
  return transaction((db) => {
    let row = findUserById(userId, db);
    if (!row || row.status !== "active") return 0;

    if (row.plan === "locked" && row.lock_until && new Date(row.lock_until).getTime() <= Date.now()) {
      db.prepare("UPDATE users SET plan = 'flex', lock_until = NULL WHERE id = ?").run(row.id);
      row = { ...row, plan: "flex", lock_until: null };
    }

    const now = new Date();
    let last = new Date(row.last_interest_at || row.created_at || Date.now());
    let total = 0;
    let months = 0;

    while (addMonths(last, 1) <= now && months < 60) {
      const at = addMonths(last, 1);
      // Re-read every month so compounding uses the freshly credited balance.
      const fresh = findUserById(userId, db);
      total += applyOneCredit(db, fresh, at, false);
      last = at;
      months += 1;
    }

    if (months > 0) {
      db.prepare("UPDATE users SET last_interest_at = ? WHERE id = ?").run(last.toISOString(), userId);
    }
    return total;
  });
}

export function creditInterestNow(userId) {
  return transaction((db) => {
    const row = findUserById(userId, db);
    if (!row) return 0;
    const credited = applyOneCredit(db, row, new Date(), true);
    db.prepare("UPDATE users SET last_interest_at = ? WHERE id = ?").run(nowIso(), userId);
    return credited;
  });
}

export function accrueAllUsers() {
  const ids = getDb()
    .prepare("SELECT id FROM users WHERE role = 'user' AND status = 'active'")
    .all()
    .map((row) => row.id);
  return ids.reduce((total, id) => total + accrueForUser(id), 0);
}

export function nextPayout(row) {
  if (!row) return null;
  const base = new Date(row.last_interest_at || row.created_at || Date.now());
  const date = addMonths(base, 1);
  return { date: date.toISOString(), days: Math.max(0, daysBetween(Date.now(), date)) };
}
