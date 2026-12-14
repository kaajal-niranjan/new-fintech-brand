import { DEFAULT_CONFIG } from "../../../../shared/constants.js";
import { getDb, nowIso, transaction } from "../../db/index.js";
import { newId } from "../../utils/crypto.js";
import { configSchema } from "./schemas.js";
import { ApiError } from "../../utils/http.js";

let cached = null;

export function getConfig() {
  if (cached) return cached;
  const row = getDb().prepare("SELECT value FROM settings WHERE key = 'config'").get();
  if (!row) {
    cached = { ...DEFAULT_CONFIG };
    return cached;
  }
  try {
    cached = { ...DEFAULT_CONFIG, ...JSON.parse(row.value) };
  } catch {
    cached = { ...DEFAULT_CONFIG };
  }
  return cached;
}

export function saveConfig(patch) {
  const next = configSchema.parse({ ...getConfig(), ...patch });
  transaction((db) => {
    db.prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES ('config', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    ).run(JSON.stringify(next), nowIso());
  });
  cached = next;
  return next;
}

export function updateConfig(patch, actorId, ip) {
  const current = getConfig();
  const merged = { ...current, ...patch };
  if (merged.minDepositCents > merged.maxDepositCents) {
    throw ApiError.badRequest("Maximum deposit must be at least the minimum deposit.");
  }
  const next = saveConfig(merged);
  transaction((db) => {
    db.prepare(
      "INSERT INTO audit_logs (id, actor_user_id, action, target, metadata_json, ip, created_at) VALUES (?, ?, 'settings.update', 'config', ?, ?, ?)"
    ).run(newId("aud"), actorId, JSON.stringify(patch), ip || null, nowIso());
  });
  return next;
}

export function clearConfigCache() {
  cached = null;
}
