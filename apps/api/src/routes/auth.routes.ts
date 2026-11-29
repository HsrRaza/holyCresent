import { Router, type CookieOptions } from "express";
import rateLimit from "express-rate-limit";
import { loginSchema } from "@hces/shared";
import { env, SESSION_COOKIE_NAME } from "../config/env";
import { requireAuth } from "../middleware/auth.middleware";
import {
  loginWithCredentials,
  revokeSession,
} from "../services/auth.service";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMITED",
      message: "Too many login attempts. Please try again in 15 minutes.",
    },
  },
});

function buildCookieOptions(expiresAt?: Date): CookieOptions {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE || env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
    ...(expiresAt ? { expires: expiresAt } : {}),
  };
}

router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const { user, rawToken, expiresAt } = await loginWithCredentials({
      identifier: parsed.identifier,
      password: parsed.password,
      userAgent: req.headers["user-agent"],
      ipAddress: req.ip,
    });

    res.cookie(SESSION_COOKIE_NAME, rawToken, buildCookieOptions(expiresAt));
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.post("/logout", async (req, res, next) => {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (rawToken) {
      await revokeSession(rawToken, req.user?.id, req.ip);
    }
    res.clearCookie(SESSION_COOKIE_NAME, buildCookieOptions());
    res.json({ message: "Logged out successfully" });
  } catch (err) {
    next(err);
  }
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
