import { getDb, nowIso } from "./index.js";
import { hashPassword } from "../utils/crypto.js";
import { createUser, findUserByEmail, findUserById } from "../modules/users/service.js";
import { insertTransaction } from "../modules/transactions/service.js";
import { clearConfigCache } from "../modules/settings/service.js";
import { logger } from "../config/logger.js";
import { env } from "../config/env.js";

const INR_PER_USDT = 92.38;
const toCents = (inr) => Math.round((Number(inr) / INR_PER_USDT) * 100);
const daysAgo = (days) => new Date(Date.now() - days * 86400000).toISOString();

export const DEMO_ACCOUNTS = Object.freeze({
  admin: { email: "admin@newfintechbrand.demo", password: "Admin123!" },
  investor: { email: "investor@newfintechbrand.demo", password: "Investor123!" }
});

async function createSeedUser(db, { name, email, phone, password, role, balanceCents, depositedCents, interestCents, createdAt, lastInterestAt }) {
  const { salt, hash } = await hashPassword(password);
  const row = createUser(
    { name, email, phone, role, passwordHash: hash, passwordSalt: salt },
    db
  );
  db.prepare(
    `UPDATE users SET
      balance_cents = ?, total_deposited_cents = ?, total_interest_cents = ?,
      created_at = ?, last_interest_at = ?
     WHERE id = ?`
  ).run(balanceCents, depositedCents, interestCents, createdAt, lastInterestAt, row.id);
  return findUserById(row.id, db);
}

export async function ensureSeed({ force = false } = {}) {
  const db = getDb();

  if (force) {
    db.exec("DELETE FROM transactions; DELETE FROM sessions; DELETE FROM users; DELETE FROM audit_logs; DELETE FROM settings;");
    clearConfigCache();
  }

  // Check each demo account separately. A database that only contains one of
  // them (interrupted seed, manual deletion) must repair itself on next boot
  // instead of leaving the documented login broken.
  const findByEmail = (email) => findUserByEmail(email, db);

  let admin = findByEmail(DEMO_ACCOUNTS.admin.email);
  if (!admin) {
    admin = await createSeedUser(db, {
      name: "Alex Morgan",
      email: DEMO_ACCOUNTS.admin.email,
      phone: "9876500000",
      password: DEMO_ACCOUNTS.admin.password,
      role: "admin",
      balanceCents: 0,
      depositedCents: 0,
      interestCents: 0,
      createdAt: daysAgo(240),
      lastInterestAt: nowIso()
    });
  }

  let investor = findByEmail(DEMO_ACCOUNTS.investor.email);
  let createdInvestor = false;
  if (!investor) {
    investor = await createSeedUser(db, {
      name: "Jordan Lee",
      email: DEMO_ACCOUNTS.investor.email,
      phone: "9876502244",
      password: DEMO_ACCOUNTS.investor.password,
      role: "user",
      balanceCents: toCents(65625),
      depositedCents: toCents(60000),
      interestCents: toCents(5625),
      createdAt: daysAgo(90),
      lastInterestAt: daysAgo(20)
    });
    createdInvestor = true;
  }

  const ledger = [
    { days: 90, type: "deposit", amountCents: toCents(50000), note: "Initial deposit" },
    { days: 60, type: "interest", amountCents: toCents(2500), note: "Monthly interest (5%)" },
    { days: 45, type: "deposit", amountCents: toCents(10000), note: "Deposit" },
    { days: 20, type: "interest", amountCents: toCents(3125), note: "Monthly interest (5%)" }
  ];

  if (createdInvestor) {
    ledger.forEach((entry) => {
      insertTransaction(db, {
        userId: investor.id,
        type: entry.type,
        amountCents: entry.amountCents,
        status: "completed",
        note: entry.note,
        createdAt: daysAgo(entry.days)
      });
    });
  }

  if (!env.isTest) {
    logger.info(
      { admin: admin.email, investor: investor.email },
      "Seeded demo accounts (passwords are documented in README)"
    );
  }
  return { seeded: createdInvestor, admin, investor };
}

export async function resetDemoData() {
  return ensureSeed({ force: true });
}
