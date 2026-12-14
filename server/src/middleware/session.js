import { env } from "../config/env.js";
import { getDb, nowIso } from "../db/index.js";
import { safeEqual, sha256 } from "../utils/crypto.js";
import { ApiError } from "../utils/http.js";

const SESSION_COOKIE = env.sessionCookieName;
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

export function parseCookies(header = "") {
  return Object.fromEntries(
    String(header)
      .split(";")
      .map((part) => part.trim().split("="))
      .filter(([key]) => key)
      .map(([key, ...rest]) => [key, decodeURIComponent(rest.join("="))])
  );
}

export function findSessionByToken(token) {
  if (!token) return null;
  const db = getDb();
  const session = db.prepare("SELECT * FROM sessions WHERE token_hash = ?").get(sha256(token));
  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    db.prepare("DELETE FROM sessions WHERE id = ?").run(session.id);
    return null;
  }
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(session.user_id);
  if (!user || user.status !== "active") {
    db.prepare("DELETE FROM sessions WHERE id = ?").run(session.id);
    return null;
  }
  if (Date.now() - new Date(session.last_seen_at).getTime() > TOUCH_INTERVAL_MS) {
    db.prepare("UPDATE sessions SET last_seen_at = ? WHERE id = ?").run(nowIso(), session.id);
  }
  return { session, user };
}

export function loadSession(req, res, next) {
  const token = req.cookies?.[SESSION_COOKIE];
  const found = findSessionByToken(token);
  if (found) {
    req.session = found.session;
    req.user = found.user;
    req.sessionToken = token;
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) return next(ApiError.unauthorized());
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) return next(ApiError.unauthorized());
  if (req.user.role !== "admin") return next(ApiError.forbidden("Administrators only."));
  next();
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: env.cookieSecure,
    path: "/",
    maxAge: env.SESSION_TTL_DAYS * 86400000
  };
}

export function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, { ...sessionCookieOptions(), maxAge: undefined });
}

export function verifyCsrf(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (!req.session) return next(ApiError.unauthorized());
  const supplied = req.get("x-csrf-token");
  if (!supplied || !safeEqual(supplied, req.session.csrf_token)) {
    return next(ApiError.forbidden("Your session token is invalid. Refresh the page and try again."));
  }
  next();
}
