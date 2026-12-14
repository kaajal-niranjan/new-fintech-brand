import { getDb, nowIso } from "../../db/index.js";
import { newId } from "../../utils/crypto.js";

export function txDto(row) {
  if (!row) return null;
  let payout = null;
  if (row.payout_json) {
    try {
      payout = JSON.parse(row.payout_json);
    } catch {
      payout = null;
    }
  }
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    amountCents: Number(row.amount_cents) || 0,
    paidCents: row.paid_cents == null ? null : Number(row.paid_cents),
    feeCents: row.fee_cents == null ? null : Number(row.fee_cents),
    method: row.method || null,
    status: row.status,
    note: row.note || "",
    plan: row.plan || null,
    payout,
    createdAt: row.created_at
  };
}

export function insertTransaction(
  db,
  {
    userId,
    type,
    amountCents,
    paidCents = null,
    feeCents = null,
    method = null,
    status = "completed",
    note = "",
    plan = null,
    payout = null,
    createdAt = nowIso()
  }
) {
  const id = newId("txn");
  db.prepare(
    `INSERT INTO transactions
      (id, user_id, type, amount_cents, paid_cents, fee_cents, method, status, note, plan, payout_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    userId,
    type,
    amountCents,
    paidCents,
    feeCents,
    method,
    status,
    note,
    plan,
    payout ? JSON.stringify(payout) : null,
    createdAt
  );
  return txDto(db.prepare("SELECT * FROM transactions WHERE id = ?").get(id));
}

const TYPE_FILTERS = {
  deposit: ["deposit"],
  interest: ["interest"],
  withdraw: ["withdraw"],
  adjustment: ["adjustment"],
  wallet: ["wallet_topup", "wallet_spend"]
};

export function listForUser(userId, { limit = 50, offset = 0, type = null } = {}) {
  const db = getDb();
  const types = TYPE_FILTERS[type];
  const where = types ? `user_id = ? AND type IN (${types.map(() => "?").join(", ")})` : "user_id = ?";
  const params = types ? [userId, ...types] : [userId];
  const items = db
    .prepare(`SELECT * FROM transactions WHERE ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset)
    .map(txDto);
  const total = db.prepare(`SELECT COUNT(*) AS count FROM transactions WHERE ${where}`).get(...params).count;
  const summaryRow = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN type IN ('deposit', 'interest', 'wallet_topup') AND status = 'completed' THEN amount_cents ELSE 0 END), 0) AS total_in,
        COALESCE(SUM(CASE WHEN type = 'withdraw' AND status = 'completed' THEN amount_cents ELSE 0 END), 0) AS total_out,
        COUNT(*) AS count
       FROM transactions WHERE user_id = ?`
    )
    .get(userId);
  return {
    items,
    total,
    summary: {
      totalInCents: Number(summaryRow.total_in) || 0,
      totalOutCents: Number(summaryRow.total_out) || 0,
      count: Number(summaryRow.count) || 0
    }
  };
}

export function listAll({ limit = 100 } = {}) {
  return getDb()
    .prepare("SELECT * FROM transactions ORDER BY created_at DESC, id DESC LIMIT ?")
    .all(limit)
    .map(txDto);
}

export function listByType(type) {
  return getDb()
    .prepare("SELECT * FROM transactions WHERE type = ? ORDER BY created_at DESC, id DESC LIMIT 200")
    .all(type)
    .map(txDto);
}

export function findTransaction(id) {
  return getDb().prepare("SELECT * FROM transactions WHERE id = ?").get(id) || null;
}
