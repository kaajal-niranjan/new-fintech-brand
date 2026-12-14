import { Router } from "express";
import { asyncHandler, ok } from "../../utils/http.js";
import { requireAuth, verifyCsrf } from "../../middleware/session.js";
import { writeLimiter } from "../../middleware/rateLimit.js";
import { withdrawalSchema } from "./schemas.js";
import { requestWithdrawal } from "./service.js";

const router = Router();

router.post(
  "/withdrawals",
  requireAuth,
  verifyCsrf,
  writeLimiter,
  asyncHandler((req, res) => {
    const input = withdrawalSchema.parse(req.body);
    return ok(res, requestWithdrawal(req.user, input), 201);
  })
);

export default router;
