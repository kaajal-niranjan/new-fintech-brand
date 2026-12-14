import fs from "node:fs";
import path from "node:path";
import express from "express";
import compression from "compression";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { securityHeaders } from "./middleware/security.js";
import { loadSession } from "./middleware/session.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import { apiNotFound, errorHandler, notFoundHandler } from "./middleware/errors.js";
import authRoutes from "./modules/auth/routes.js";
import publicRoutes from "./modules/settings/routes.js";
import rateRoutes from "./modules/rate/routes.js";
import transactionRoutes from "./modules/transactions/routes.js";
import depositRoutes from "./modules/deposits/routes.js";
import withdrawalRoutes from "./modules/withdrawals/routes.js";
import walletRoutes from "./modules/wallet/routes.js";
import adminRoutes from "./modules/admin/routes.js";

const distDir = path.join(env.rootDir, "dist");

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  if (env.trustProxy) app.set("trust proxy", 1);

  app.use(
    pinoHttp({
      logger,
      autoLogging: !env.isTest,
      customLogLevel: (req, res, error) => {
        if (error || res.statusCode >= 500) return "error";
        if (res.statusCode >= 400) return "warn";
        return "info";
      }
    })
  );
  app.use(securityHeaders);
  app.use(compression());
  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: false, limit: "100kb" }));
  app.use(cookieParser());
  app.use(loadSession);

  app.get("/api/health", (req, res) =>
    res.json({ data: { status: "ok", uptime: Math.round(process.uptime()) } })
  );

  app.use("/api", apiLimiter);
  app.use("/api/auth", authRoutes);
  app.use("/api", publicRoutes);
  app.use("/api", rateRoutes);
  app.use("/api", transactionRoutes);
  app.use("/api", depositRoutes);
  app.use("/api", withdrawalRoutes);
  app.use("/api", walletRoutes);
  app.use("/api", adminRoutes);

  app.use("/api", apiNotFound);

  // Serve the built React client when it exists (production and local preview).
  if (fs.existsSync(distDir)) {
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: env.isProduction ? "7d" : 0,
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        }
      })
    );
    app.get("*", (req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export { distDir };
