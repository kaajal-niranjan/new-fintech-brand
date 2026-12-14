import { z } from "zod";

const plan = z.enum(["flex", "starter", "starter7", "growth5", "growth", "locked"]);

export const depositSchema = z.object({
  amountCents: z.number().int().positive().max(1_000_000_000),
  plan,
  method: z.enum(["demo", "stripe"]).default("demo")
});
