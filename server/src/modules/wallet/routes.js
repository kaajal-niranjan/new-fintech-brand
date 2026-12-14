import { Router } from "express";
import { asyncHandler, ok } from "../../utils/http.js";
import { requireAuth, verifyCsrf } from "../../middleware/session.js";
import { writeLimiter } from "../../middleware/rateLimit.js";
import { topUpSchema, transferSchema } from "./schemas.js";
import { topUpWallet, transferToPlan } from "./service.js";

const router = Router();

router.post(
  "/wallet/topups",
  requireAuth,
  verifyCsrf,
  writeLimiter,
  asyncHandler((req, res) => {
    const input = topUpSchema.parse(req.body);
    return ok(res, topUpWallet(req.user, input), 201);
  })
);

router.post(
  "/wallet/transfers",
  requireAuth,
  verifyCsrf,
  writeLimiter,
  asyncHandler((req, res) => {
    const input = transferSchema.parse(req.body);
    return ok(res, transferToPlan(req.user, input), 201);
  })
);

export default router;
