import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

const booleanString = z
  .enum(["true", "false", "1", "0"])
  .optional()
  .transform((value) => (value === undefined ? undefined : value === "true" || value === "1"));

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_PATH: z.string().optional(),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  TRUST_PROXY: booleanString,
  APP_ORIGIN: z.string().url().default("http://localhost:5173"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  SEED_DEMO: booleanString,
  RESET_DEMO_ENABLED: booleanString,
  COINGECKO_API_URL: z
    .string()
    .url()
    .default("https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=inr")
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const values = parsed.data;
const isProduction = values.NODE_ENV === "production";
const isTest = values.NODE_ENV === "test";

export const env = Object.freeze({
  ...values,
  isProduction,
  isTest,
  rootDir,
  databasePath: values.DATABASE_PATH
    ? path.resolve(values.DATABASE_PATH)
    : path.join(rootDir, "data", isTest ? "test.sqlite" : "nfb.sqlite"),
  seedDemo: values.SEED_DEMO ?? !isProduction,
  resetDemoEnabled: values.RESET_DEMO_ENABLED ?? !isProduction,
  trustProxy: values.TRUST_PROXY ?? false,
  cookieSecure: isProduction,
  sessionCookieName: "nfb_session"
});
