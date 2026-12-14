import pino from "pino";
import { env } from "./env.js";

export const logger = pino({
  level: env.isTest ? "silent" : env.LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.cookie",
      "req.headers.authorization",
      "res.headers['set-cookie']",
      "password",
      "passwordHash",
      "csrfToken"
    ],
    censor: "[redacted]"
  },
  base: env.isProduction ? { service: "new-fintech-brand-api" } : undefined
});
