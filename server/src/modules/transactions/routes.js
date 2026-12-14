import { Router } from "express";
import { z } from "zod";
import { asyncHandler, ok, pageParams } from "../../utils/http.js";
import { requireAuth } from "../../middleware/session.js";
import { listForUser } from "../transactions/service.js";

const router = Router();

const querySchema = z.object({
  type: z.enum(["all", "deposit", "interest", "withdraw", "adjustment", "wallet"]).optional().default("all"),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional()
});

router.get(
  "/transactions",
  requireAuth,
  asyncHandler((req, res) => {
    const query = querySchema.parse(req.query);
    const { limit, offset } = pageParams(req.query, { limit: 25 });
    const type = query.type === "all" ? null : query.type;
    return ok(res, listForUser(req.user.id, { limit, offset, type }));
  })
);

export default router;
