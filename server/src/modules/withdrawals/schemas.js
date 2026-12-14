import { z } from "zod";
import { normaliseAccount, normaliseIfsc, normaliseMobile } from "../../utils/text.js";

export const payoutSchema = z.object({
  name: z.string().trim().min(2, "Enter the account holder's full name.").max(80),
  mobile: z
    .string()
    .trim()
    .transform((value) => normaliseMobile(value))
    .refine((value) => /^[6-9]\d{9}$/.test(value), "Enter a valid 10-digit mobile number."),
  bank: z.string().trim().min(2, "Enter the bank name.").max(80),
  account: z
    .string()
    .trim()
    .transform((value) => normaliseAccount(value))
    .refine((value) => /^\d{9,18}$/.test(value), "Enter a valid bank account number (9-18 digits)."),
  ifsc: z
    .string()
    .trim()
    .transform((value) => normaliseIfsc(value))
    .refine((value) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value), "Enter a valid 11-character IFSC code.")
});

export const withdrawalSchema = z.object({
  amountCents: z.number().int().positive().max(1_000_000_000),
  payout: payoutSchema
});
