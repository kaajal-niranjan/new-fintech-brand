import crypto from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(crypto.scrypt);

const SCRYPT_PARAMS = Object.freeze({ N: 32768, r: 8, p: 1, keylen: 64 });

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scrypt(password, salt, SCRYPT_PARAMS.keylen, {
    N: SCRYPT_PARAMS.N,
    r: SCRYPT_PARAMS.r,
    p: SCRYPT_PARAMS.p,
    maxmem: 128 * SCRYPT_PARAMS.N * SCRYPT_PARAMS.r * 2
  });
  return {
    salt,
    hash: `v1$${SCRYPT_PARAMS.N}$${SCRYPT_PARAMS.r}$${SCRYPT_PARAMS.p}$${derived.toString("hex")}`
  };
}

export async function verifyPassword(password, salt, encoded) {
  try {
    const [version, n, r, p, expectedHex] = String(encoded).split("$");
    if (version !== "v1" || !expectedHex) return false;
    const expected = Buffer.from(expectedHex, "hex");
    const derived = await scrypt(password, salt, expected.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
      maxmem: 128 * Number(n) * Number(r) * 2
    });
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("base64url");

export const sha256 = (value) => crypto.createHash("sha256").update(String(value)).digest("hex");

export function safeEqual(a, b) {
  const left = Buffer.from(String(a ?? ""));
  const right = Buffer.from(String(b ?? ""));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export const newId = (prefix) => `${prefix}_${crypto.randomUUID()}`;
