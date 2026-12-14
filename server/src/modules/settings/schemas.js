import { z } from "zod";
import { DEFAULT_CONFIG, PUBLIC_CONFIG_KEYS } from "../../../../shared/constants.js";

const money = z.coerce.number().int().min(0).max(1_000_000_000_000);

const baseConfigSchema = z.object({
  brand: z.string().trim().min(1).max(60),
  monthlyRatePct: z.coerce.number().min(0).max(25),
  lockedRatePct: z.coerce.number().min(0).max(25),
  lockPeriodDays: z.coerce.number().int().min(1).max(3650),
  starterRatePct: z.coerce.number().min(0).max(25),
  starter7RatePct: z.coerce.number().min(0).max(25),
  starterMinCents: money,
  starterMaxCents: money,
  growth5RatePct: z.coerce.number().min(0).max(25),
  growthRatePct: z.coerce.number().min(0).max(25),
  growthMinCents: money,
  growthMaxCents: money,
  minDepositCents: money,
  minWithdrawCents: money,
  maxDepositCents: money,
  cardFeePct: z.coerce.number().min(0).max(25),
  minWalletTopUpCents: money,
  paymentMode: z.enum(["demo", "stripe"]),
  stripeLink: z
    .string()
    .trim()
    .max(500)
    .refine((value) => value === "" || /^https:\/\//i.test(value), "Stripe links must use https://"),
  supportEmail: z.string().trim().email().max(254),
  locale: z.string().trim().min(2).max(20)
});

export const configSchema = baseConfigSchema.superRefine((value, ctx) => {
  if (value.starterMinCents >= value.starterMaxCents) {
    ctx.addIssue({ code: "custom", path: ["starterMaxCents"], message: "Starter minimum must be below the maximum." });
  }
  if (value.growthMinCents >= value.growthMaxCents) {
    ctx.addIssue({ code: "custom", path: ["growthMaxCents"], message: "Growth minimum must be below the maximum." });
  }
  if (value.minDepositCents > value.maxDepositCents) {
    ctx.addIssue({ code: "custom", path: ["maxDepositCents"], message: "Maximum deposit must be at least the minimum." });
  }
});

export const configPatchSchema = baseConfigSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: "No settings provided." });

export const publicConfig = (config) =>
  Object.fromEntries(PUBLIC_CONFIG_KEYS.map((key) => [key, config[key] ?? DEFAULT_CONFIG[key]]));
