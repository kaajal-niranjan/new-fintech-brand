import { getDb, nowIso } from "../../db/index.js";
import { newId } from "../../utils/crypto.js";
import { ApiError } from "../../utils/http.js";

export function findUserById(id, db = getDb()) {
  return db.prepare("SELECT * FROM users WHERE id = ?").get(id) || null;
}

export function findUserByEmail(email, db = getDb()) {
  return db.prepare("SELECT * FROM users WHERE email = ? COLLATE NOCASE").get(email) || null;
}

export function normalisePlanState(row, db = getDb()) {
  if (!row) return null;
  if (row.plan === "locked" && row.lock_until && new Date(row.lock_until).getTime() <= Date.now()) {
    db.prepare("UPDATE users SET plan = 'flex', lock_until = NULL WHERE id = ?").run(row.id);
    return { ...row, plan: "flex", lock_until: null };
  }
  return row;
}

export function getUser(id, db = getDb()) {
  return normalisePlanState(findUserById(id, db), db);
}

export function createUser({ name, email, phone, role = "user", passwordHash, passwordSalt }, db = getDb()) {
  const id = newId("usr");
  const at = nowIso();
  db.prepare(
    `INSERT INTO users (
      id, name, email, phone, role, status, plan, lock_until,
      balance_cents, wallet_balance_cents, total_wallet_added_cents, total_card_fees_cents,
      total_deposited_cents, total_interest_cents, last_interest_at, created_at,
      password_hash, password_salt
    ) VALUES (?, ?, ?, ?, ?, 'active', 'flex', NULL, 0, 0, 0, 0, 0, 0, ?, ?, ?, ?)`
  ).run(id, name, email, phone || "", role, at, at, passwordHash, passwordSalt);
  return findUserById(id, db);
}

export function listInvestors(db = getDb()) {
  return db
    .prepare("SELECT * FROM users WHERE role = 'user' ORDER BY created_at DESC")
    .all()
    .map((row) => normalisePlanState(row, db));
}

export function updateUserStatus(id, status, db = getDb()) {
  const row = findUserById(id, db);
  if (!row || row.role !== "user") throw ApiError.notFound("Investor not found.");
  db.prepare("UPDATE users SET status = ?, last_interest_at = ? WHERE id = ?").run(
    status,
    status === "active" ? nowIso() : row.last_interest_at,
    id
  );
  if (status === "suspended") {
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);
  }
  return findUserById(id, db);
}

export function adjustBalance(id, deltaCents, note, db = getDb()) {
  const row = findUserById(id, db);
  if (!row) throw ApiError.notFound("Investor not found.");
  const next = row.balance_cents + deltaCents;
  if (next < 0) throw ApiError.badRequest("This adjustment would make the balance negative.");
  db.prepare("UPDATE users SET balance_cents = ? WHERE id = ?").run(next, id);
  db.prepare(
    `INSERT INTO transactions (id, user_id, type, amount_cents, status, note, created_at)
     VALUES (?, ?, 'adjustment', ?, 'completed', ?, ?)`
  ).run(newId("txn"), id, deltaCents, note, nowIso());
  return findUserById(id, db);
}
