import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { ApiError } from "../utils/http.js";

const build = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: () => env.isTest,
    handler: (req, res, next) => next(new ApiError(429, "RATE_LIMITED", message))
  });

export const apiLimiter = build(15 * 60 * 1000, 600, "Too many requests. Please wait and try again.");
export const authLimiter = build(15 * 60 * 1000, 12, "Too many sign-in attempts. Please wait 15 minutes.");
export const writeLimiter = build(15 * 60 * 1000, 120, "Too many account changes. Please slow down.");
