import { z } from "zod";

export const topUpSchema = z.object({
  amountCents: z.number().int().positive().max(1_000_000_000),
  method: z.enum(["upi", "debit", "credit"])
});

export const transferSchema = z.object({
  amountCents: z.number().int().positive().max(1_000_000_000),
  plan: z.enum(["flex", "starter", "starter7", "growth5", "growth", "locked"])
});
