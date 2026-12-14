import { Router } from "express";
import { asyncHandler, ok } from "../../utils/http.js";
import { authLimiter, writeLimiter } from "../../middleware/rateLimit.js";
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
  verifyCsrf
} from "../../middleware/session.js";
import { destroySession, loginUser, registerUser } from "./service.js";
import { loginSchema, registerSchema } from "./schemas.js";
import { userDto } from "../users/dto.js";
import { getConfig } from "../settings/service.js";

const router = Router();

const meta = (req) => ({ ip: req.ip, userAgent: req.get("user-agent") });

router.get(
  "/session",
  asyncHandler((req, res) => {
    if (!req.user || !req.session) return ok(res, { user: null, csrfToken: null });
    return ok(res, {
      user: userDto(req.user, getConfig()),
      csrfToken: req.session.csrf_token
    });
  })
);

router.post(
  "/register",
  authLimiter,
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const { user, session } = await registerUser(input, meta(req));
    setSessionCookie(res, session.token);
    return ok(res, { user, csrfToken: session.csrfToken }, 201);
  })
);

router.post(
  "/login",
  authLimiter,
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const { user, session } = await loginUser(input, meta(req));
    setSessionCookie(res, session.token);
    return ok(res, { user, csrfToken: session.csrfToken });
  })
);

router.post(
  "/logout",
  requireAuth,
  verifyCsrf,
  writeLimiter,
  asyncHandler((req, res) => {
    destroySession(req.sessionToken);
    clearSessionCookie(res);
    return ok(res, { loggedOut: true });
  })
);

router.get(
  "/me",
  requireAuth,
  asyncHandler((req, res) => ok(res, { user: userDto(req.user, getConfig()) }))
);

export default router;
