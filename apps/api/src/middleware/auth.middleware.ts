import type { NextFunction, Request, Response } from "express";
import type { AuthUser, RoleName } from "@hces/shared";
import { SESSION_COOKIE_NAME } from "../config/env";
import { forbidden, unauthorized } from "../lib/errors";
import { getSessionUser } from "../services/auth.service";

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (!rawToken) {
      return next(unauthorized("Authentication required"));
    }

    const user = await getSessionUser(rawToken);
    if (!user) {
      return next(unauthorized("Session expired or invalid"));
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(unauthorized("Authentication required"));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(forbidden("Insufficient permissions for this resource"));
    }
    next();
  };
}
