import { getDb, closeDb } from "../db/index.js";
import { ensureSeed } from "../db/seed.js";
import { logger } from "../config/logger.js";

try {
  getDb();
  await ensureSeed({ force: true });
  logger.info("Database reset and demo data reseeded");
} catch (error) {
  logger.error({ err: error }, "Database reset failed");
  process.exitCode = 1;
} finally {
  closeDb();
}
