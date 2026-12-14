import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

const migrationsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "migrations");

let database = null;

export function createDatabase(filename = env.databasePath) {
  if (filename !== ":memory:") {
    fs.mkdirSync(path.dirname(filename), { recursive: true });
  }

  const db = new DatabaseSync(filename);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  if (filename !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA synchronous = NORMAL;");
  }
  return db;
}

export function migrate(db) {
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => /^\d+_.+\.sql$/.test(file))
    .sort((a, b) => a.localeCompare(b));

  const current = Number(db.prepare("PRAGMA user_version").get().user_version);

  files.forEach((file, index) => {
    const version = index + 1;
    if (version <= current) return;
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    db.exec("BEGIN IMMEDIATE;");
    try {
      db.exec(sql);
      db.exec(`PRAGMA user_version = ${version};`);
      db.exec("COMMIT;");
      logger.info({ migration: file }, "Applied database migration");
    } catch (error) {
      db.exec("ROLLBACK;");
      throw error;
    }
  });
}

export function getDb() {
  if (!database) {
    database = createDatabase();
    migrate(database);
  }
  return database;
}

export function setDb(db) {
  database = db;
}

export function closeDb() {
  if (database) {
    database.close();
    database = null;
  }
}

/**
 * Run a write transaction with SQLite's immediate lock. Services must not nest
 * this helper; compose work inside a single callback instead.
 */
export function transaction(fn) {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE;");
  try {
    const result = fn(db);
    db.exec("COMMIT;");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK;");
    } catch {
      // The original error is more useful than a rollback failure.
    }
    throw error;
  }
}

export function nowIso() {
  return new Date().toISOString();
}
