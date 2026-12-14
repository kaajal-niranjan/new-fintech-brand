import { Router } from "express";
import { asyncHandler, ok } from "../../utils/http.js";
import { requireAdmin, verifyCsrf, clearSessionCookie } from "../../middleware/session.js";
import { writeLimiter } from "../../middleware/rateLimit.js";
import { configBodySchema, adjustmentSchema, idParamSchema, statusSchema } from "./schemas.js";
import {
  adminOverview,
  adjustUserBalance,
  approveUserWithdrawal,
  confirmDeposit,
  creditUserInterest,
  rejectUserWithdrawal,
  resetPlatform,
  runAccrual,
  savePlatformConfig,
  setUserStatus
} from "./service.js";

const router = Router();

router.use("/admin", requireAdmin);

router.get("/admin/overview", asyncHandler((req, res) => ok(res, adminOverview())));

router.post(
  "/admin/users/:id/interest",
  verifyCsrf,
  writeLimiter,
  asyncHandler((req, res) => {
    const { id } = idParamSchema.parse(req.params);
    return ok(res, creditUserInterest(id), 201);
  })
);

router.post(
  "/admin/users/:id/adjustments",
  verifyCsrf,
  writeLimiter,
  asyncHandler((req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const input = adjustmentSchema.parse(req.body);
    return ok(res, adjustUserBalance(id, input.deltaCents, input.note), 201);
  })
);

router.patch(
  "/admin/users/:id/status",
  verifyCsrf,
  writeLimiter,
  asyncHandler((req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const input = statusSchema.parse(req.body);
    return ok(res, setUserStatus(id, input.status));
  })
);

router.post(
  "/admin/withdrawals/:id/approve",
  verifyCsrf,
  writeLimiter,
  asyncHandler((req, res) => {
    const { id } = idParamSchema.parse(req.params);
    return ok(res, approveUserWithdrawal(id, req.user.id, req.ip));
  })
);

router.post(
  "/admin/withdrawals/:id/reject",
  verifyCsrf,
  writeLimiter,
  asyncHandler((req, res) => {
    const { id } = idParamSchema.parse(req.params);
    return ok(res, rejectUserWithdrawal(id, req.user.id, req.ip));
  })
);

router.post(
  "/admin/deposits/:id/complete",
  verifyCsrf,
  writeLimiter,
  asyncHandler((req, res) => {
    const { id } = idParamSchema.parse(req.params);
    return ok(res, confirmDeposit(id, req.user.id));
  })
);

router.patch(
  "/admin/config",
  verifyCsrf,
  writeLimiter,
  asyncHandler((req, res) => {
    const patch = configBodySchema.parse(req.body);
    return ok(res, savePlatformConfig(patch, req.user.id, req.ip));
  })
);

router.post(
  "/admin/accrual",
  verifyCsrf,
  writeLimiter,
  asyncHandler((req, res) => ok(res, runAccrual(req.user.id, req.ip), 201))
);

router.post(
  "/admin/reset",
  verifyCsrf,
  writeLimiter,
  asyncHandler(async (req, res) => {
    const result = await resetPlatform();
    clearSessionCookie(res);
    return ok(res, result);
  })
);

export default router;
