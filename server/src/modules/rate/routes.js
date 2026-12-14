import { Router } from "express";
import { asyncHandler, ok } from "../../utils/http.js";
import { getRate } from "./service.js";

const router = Router();

router.get(
  "/rate",
  asyncHandler(async (req, res) => {
    const force = req.query.refresh === "1" || req.query.force === "1";
    const rate = await getRate({ force });
    return ok(res, rate);
  })
);

export default router;
