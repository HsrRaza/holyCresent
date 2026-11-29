import crypto from "node:crypto";
import argon2 from "argon2";
import type { AuthUser, RoleName } from "@hces/shared";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { forbidden, unauthorized } from "../lib/errors";
import { recordAuditLog } from "./audit.service";

export function hashSessionToken(rawToken: string): string {
  return crypto
    .createHmac("sha256", env.SESSION_SECRET)
    .update(rawToken)
    .digest("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

export async function verifyPassword(
  hash: string,
  plain: string
): Promise<boolean> {
  return argon2.verify(hash, plain);
}

export function mapUserToAuthUser(user: {
  id: string;
  email: string;
  displayName: string;
  isActive: boolean;
  role: { name: RoleName };
  studentProfile?: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
  } | null;
  teacherProfile?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
  } | null;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role.name,
    isActive: user.isActive,
    displayName: user.displayName,
    studentProfile: user.studentProfile ?? null,
    teacherProfile: user.teacherProfile ?? null,
  };
}

export async function loginWithCredentials(params: {
  identifier: string;
  password: string;
  userAgent?: string;
  ipAddress?: string;
}): Promise<{ user: AuthUser; rawToken: string; expiresAt: Date }> {
  const normalized = params.identifier.trim();
  const normalizedLower = normalized.toLowerCase();

  // Allow login via email OR student admission number
  let user = await prisma.user.findUnique({
    where: { email: normalizedLower },
    include: {
      role: true,
      studentProfile: {
        select: {
          id: true,
          admissionNumber: true,
          firstName: true,
          lastName: true,
        },
      },
      teacherProfile: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  });

  if (!user) {
    const student = await prisma.studentProfile.findUnique({
      where: { admissionNumber: normalized },
      include: {
        user: {
          include: {
            role: true,
            studentProfile: {
              select: {
                id: true,
                admissionNumber: true,
                firstName: true,
                lastName: true,
              },
            },
            teacherProfile: {
              select: {
                id: true,
                employeeCode: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });
    if (student) {
      user = student.user;
    }
  }

  if (!user || user.deletedAt) {
    throw unauthorized("Invalid credentials");
  }

  if (!user.isActive) {
    throw forbidden("Your account has been deactivated. Contact the school office.");
  }

  const valid = await verifyPassword(user.passwordHash, params.password);
  if (!valid) {
    await recordAuditLog({
      actorId: user.id,
      action: "LOGIN_FAILED",
      entityType: "User",
      entityId: user.id,
      ipAddress: params.ipAddress,
    });
    throw unauthorized("Invalid credentials");
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(
    Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000
  );

  await prisma.$transaction([
    prisma.session.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
        userAgent: params.userAgent?.slice(0, 255) ?? null,
        ipAddress: params.ipAddress ?? null,
      },
    }),
    prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    actorId: user.id,
    action: "LOGIN_SUCCESS",
    entityType: "User",
    entityId: user.id,
    ipAddress: params.ipAddress,
  });

  return {
    user: mapUserToAuthUser(user),
    rawToken,
    expiresAt,
  };
}

export async function getSessionUser(rawToken: string): Promise<AuthUser | null> {
  const tokenHash = hashSessionToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          role: true,
          studentProfile: {
            select: {
              id: true,
              admissionNumber: true,
              firstName: true,
              lastName: true,
            },
          },
          teacherProfile: {
            select: {
              id: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      },
    },
  });

  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  if (!session.user.isActive || session.user.deletedAt) {
    return null;
  }

  return mapUserToAuthUser(session.user);
}

export async function revokeSession(
  rawToken: string,
  actorId?: string,
  ipAddress?: string
): Promise<void> {
  const tokenHash = hashSessionToken(rawToken);
  await prisma.session.deleteMany({ where: { tokenHash } });
  if (actorId) {
    await recordAuditLog({
      actorId,
      action: "LOGOUT",
      entityType: "User",
      entityId: actorId,
      ipAddress,
    });
  }
}
