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

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (!rawToken) {
      next(unauthorized("Authentication required"));
      return;
    }

    const user = await getSessionUser(rawToken);
    if (!user) {
      next(unauthorized("Session expired or invalid"));
      return;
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
      next(unauthorized("Authentication required"));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(forbidden("Insufficient permissions for this resource"));
      return;
    }
    next();
  };
}
