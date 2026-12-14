import { z } from "zod";
import { configPatchSchema } from "../settings/schemas.js";

export const idParamSchema = z.object({
  id: z.string().min(3).max(64).regex(/^[A-Za-z0-9_-]+$/, "Invalid identifier.")
});

export const adjustmentSchema = z.object({
  deltaCents: z
    .number()
    .int()
    .min(-1_000_000_000)
    .max(1_000_000_000)
    .refine((value) => value !== 0, "Enter a non-zero amount."),
  note: z.string().trim().max(200).optional().default("Manual admin adjustment")
});

export const statusSchema = z.object({
  status: z.enum(["active", "suspended"])
});

export const configBodySchema = configPatchSchema;
