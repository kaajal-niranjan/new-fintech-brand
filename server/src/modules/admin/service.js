import { transaction } from "../../db/index.js";
import { ApiError } from "../../utils/http.js";
import { newId } from "../../utils/crypto.js";
import { env } from "../../config/env.js";
import { getConfig, updateConfig } from "../settings/service.js";
import { listInvestors, updateUserStatus, adjustBalance, getUser } from "../users/service.js";
import { userDto } from "../users/dto.js";
import { accrueAllUsers, creditInterestNow } from "../users/interest.js";
import { listAll, listByType } from "../transactions/service.js";
import { approveWithdrawal, rejectWithdrawal } from "../withdrawals/service.js";
import { completePendingDeposit } from "../deposits/service.js";
import { resetDemoData } from "../../db/seed.js";

export function adminOverview() {
  const config = getConfig();
  const users = listInvestors().map((row) => userDto(row, config));
  const transactions = listAll({ limit: 100 });
  const withdrawals = listByType("withdraw");
  const deposits = listByType("deposit");
  const pending = [...withdrawals, ...deposits].filter((tx) => tx.status === "pending").length;

  return {
    users,
    transactions,
    withdrawals,
    deposits,
    config,
    stats: {
      investors: users.length,
      totalBalanceCents: users.reduce((sum, user) => sum + user.balanceCents, 0),
      totalInterestCents: users.reduce((sum, user) => sum + user.totalInterestCents, 0),
      totalWalletCents: users.reduce((sum, user) => sum + user.walletBalanceCents, 0),
      pendingCount: pending
    }
  };
}

export function creditUserInterest(userId) {
  const credited = creditInterestNow(userId);
  if (credited <= 0) throw ApiError.badRequest("Nothing to credit (zero balance).");
  return { creditedCents: credited, user: userDto(getUser(userId), getConfig()) };
}

export function adjustUserBalance(userId, deltaCents, note) {
  const user = transaction((db) => adjustBalance(userId, deltaCents, note || "Manual admin adjustment", db));
  return { user: userDto(user, getConfig()) };
}

export function setUserStatus(userId, status) {
  const row = updateUserStatus(userId, status);
  return { user: userDto(row, getConfig()) };
}

export function runAccrual(actorId, ip) {
  const totalCents = accrueAllUsers();
  transaction((db) => {
    db.prepare(
      "INSERT INTO audit_logs (id, actor_user_id, action, target, metadata_json, ip, created_at) VALUES (?, ?, 'interest.accrue_all', NULL, ?, ?, ?)"
    ).run(newId("aud"), actorId, JSON.stringify({ totalCents }), ip || null, new Date().toISOString());
  });
  return { totalCents };
}

export function approveUserWithdrawal(txId, actorId, ip) {
  return approveWithdrawal(txId, actorId, ip);
}

export function rejectUserWithdrawal(txId, actorId, ip) {
  return rejectWithdrawal(txId, actorId, ip);
}

export function confirmDeposit(txId, actorId) {
  return { user: completePendingDeposit(txId, actorId) };
}

export function savePlatformConfig(patch, actorId, ip) {
  return { config: updateConfig(patch, actorId, ip) };
}

export async function resetPlatform() {
  if (!env.resetDemoEnabled) throw ApiError.notFound("Not found.");
  await resetDemoData();
  return { reset: true };
}
