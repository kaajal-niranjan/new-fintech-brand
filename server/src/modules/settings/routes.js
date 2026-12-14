import { Router } from "express";
import { asyncHandler, ok } from "../../utils/http.js";
import { publicConfig } from "./schemas.js";
import { getConfig } from "./service.js";

const router = Router();

router.get(
  "/config",
  asyncHandler((req, res) => ok(res, publicConfig(getConfig())))
);

export default router;
