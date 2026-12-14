/*
 * Vitest global setup: every server test runs against an isolated in-memory
 * SQLite database so developer data is never touched.
 */
process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "silent";

const { createDatabase, migrate, setDb } = await import("../server/src/db/index.js");

const db = createDatabase(":memory:");
migrate(db);
setDb(db);
