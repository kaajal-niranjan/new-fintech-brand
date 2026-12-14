import { Router } from "express";
import { asyncHandler, ok } from "../../utils/http.js";
import { requireAuth, verifyCsrf } from "../../middleware/session.js";
import { writeLimiter } from "../../middleware/rateLimit.js";
import { createDeposit, depositSummary } from "./service.js";
import { depositSchema } from "./schemas.js";
import { getConfig } from "../settings/service.js";

const router = Router();

router.post(
  "/deposits",
  requireAuth,
  verifyCsrf,
  writeLimiter,
  asyncHandler((req, res) => {
    const input = depositSchema.parse(req.body);
    const result = createDeposit(req.user, input);
    return ok(res, result, 201);
  })
);

router.get(
  "/deposits/quote",
  requireAuth,
  asyncHandler((req, res) => {
    const amount = Math.max(0, Number(req.query.amountCents) || 0);
    const method = req.query.method === "stripe" ? "stripe" : "demo";
    return ok(res, depositSummary(amount, method, getConfig()));
  })
);

export default router;
