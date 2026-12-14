import { z } from "zod";
import { normaliseEmail, normaliseMobile } from "../../utils/text.js";

const email = z
  .string()
  .trim()
  .max(254)
  .email("Enter a valid email address.")
  .transform((value) => normaliseEmail(value));

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(80),
  email,
  phone: z
    .string()
    .trim()
    .max(24)
    .optional()
    .default("")
    .transform((value) => normaliseMobile(value)),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password is too long.")
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(128)
});
