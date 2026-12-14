import { getDb } from "../../db/index.js";
import { hashPassword, newId, randomToken, sha256, verifyPassword } from "../../utils/crypto.js";
import { ApiError } from "../../utils/http.js";
import { createUser, findUserByEmail } from "../users/service.js";
import { userDto } from "../users/dto.js";
import { getConfig } from "../settings/service.js";
import { env } from "../../config/env.js";

export function createSession(userId, { ip, userAgent } = {}) {
  const token = randomToken(32);
  const csrfToken = randomToken(24);
  const id = newId("ses");
  const now = new Date();
  const expires = new Date(now.getTime() + env.SESSION_TTL_DAYS * 86400000);
  getDb()
    .prepare(
      `INSERT INTO sessions (id, token_hash, user_id, csrf_token, expires_at, created_at, last_seen_at, ip, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      sha256(token),
      userId,
      csrfToken,
      expires.toISOString(),
      now.toISOString(),
      now.toISOString(),
      ip || null,
      String(userAgent || "").slice(0, 300)
    );
  return { token, csrfToken, expiresAt: expires.toISOString() };
}

export function destroySession(token) {
  if (!token) return;
  getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
}

export function destroyUserSessions(userId) {
  getDb().prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
}

export async function registerUser(input, meta) {
  const email = input.email;
  if (findUserByEmail(email)) {
    throw ApiError.conflict("An account with this email already exists.");
  }
  const { salt, hash } = await hashPassword(input.password);
  const row = createUser({
    name: input.name,
    email,
    phone: input.phone,
    role: "user",
    passwordHash: hash,
    passwordSalt: salt
  });
  const session = createSession(row.id, meta);
  return { user: userDto(row, getConfig()), session };
}

export async function loginUser(input, meta) {
  const row = findUserByEmail(input.email);
  const passwordOk = row
    ? await verifyPassword(input.password, row.password_salt, row.password_hash)
    : false;
  if (!row || !passwordOk) {
    throw ApiError.unauthorized("Incorrect email or password.");
  }
  if (row.status !== "active") {
    throw ApiError.forbidden("This account is suspended. Contact support.");
  }
  const session = createSession(row.id, meta);
  return { user: userDto(row, getConfig()), session };
}

export function sessionPayload(row) {
  if (!row) return { user: null, csrfToken: null };
  return { user: userDto(row, getConfig()), csrfToken: null };
}
