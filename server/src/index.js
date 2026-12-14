import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { getDb, closeDb } from "./db/index.js";
import { ensureSeed } from "./db/seed.js";
import { accrueAllUsers } from "./modules/users/interest.js";

const ACCRUAL_INTERVAL_MS = 60 * 60 * 1000;

async function main() {
  getDb();

  if (env.seedDemo) {
    try {
      const result = await ensureSeed();
      if (result.seeded) logger.info("Demo data is ready");
    } catch (error) {
      logger.error({ err: error }, "Could not seed demo data");
    }
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, env: env.NODE_ENV, database: env.databasePath },
      "New Fintech Brand API listening"
    );
  });

  const accrue = () => {
    try {
      const totalCents = accrueAllUsers();
      if (totalCents > 0) logger.info({ totalCents }, "Accrued scheduled monthly interest");
    } catch (error) {
      logger.error({ err: error }, "Scheduled interest accrual failed");
    }
  };

  accrue();
  const timer = setInterval(accrue, ACCRUAL_INTERVAL_MS);
  timer.unref();

  const shutdown = (signal) => {
    logger.info({ signal }, "Shutting down");
    clearInterval(timer);
    server.close(() => {
      closeDb();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((error) => {
  logger.error({ err: error }, "Fatal startup error");
  process.exit(1);
});
