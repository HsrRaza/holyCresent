import { Router } from "express";
import {
  createStudentSchema,
  createTeacherSchema,
  updateStudentSchema,
  updateTeacherSchema,
} from "@hces/shared";
import { prisma } from "../../lib/prisma";
import { conflict, notFound } from "../../lib/errors";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";
import { hashPassword } from "../../services/auth.service";
import { recordAuditLog } from "../../services/audit.service";

const router = Router();

router.use(requireAuth, requireRole("PRINCIPAL"));

function parsePagination(query: Record<string, unknown>) {
  const page = Math.max(1, Number(query.page ?? 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize ?? 20) || 20));
  const search = typeof query.search === "string" ? query.search.trim() : "";
  return { page, pageSize, skip: (page - 1) * pageSize, search };
}

// ==================== STUDENTS ====================

router.get("/students", async (req, res, next) => {
  try {
    const { page, pageSize, skip, search } = parsePagination(req.query);
    const status = typeof req.query.status === "string" ? req.query.status : "all";

    const where = {
      ...(typeof req.query.sectionId === "string" && req.query.sectionId
        ? { enrollments: { some: { status: "ACTIVE" as const, sectionId: req.query.sectionId } } }
        : {}),
      deletedAt: null,
      user: {
        deletedAt: null,
        ...(status === "active"
          ? { isActive: true }
          : status === "inactive"
            ? { isActive: false }
            : {}),
      },
      ...(search
        ? {
            OR: [
              { admissionNumber: { contains: search, mode: "insensitive" as const } },
              { firstName: { contains: search, mode: "insensitive" as const } },
              { lastName: { contains: search, mode: "insensitive" as const } },
              { user: { email: { contains: search, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      prisma.studentProfile.count({ where }),
      prisma.studentProfile.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: [{ createdAt: "desc" }],
        include: {
          user: {
            select: {
              id: true,
              email: true,
              isActive: true,
              lastLoginAt: true,
              createdAt: true,
            },
          },
          enrollments: {
            where: { status: "ACTIVE" },
            include: {
              academicYear: { select: { id: true, name: true } },
              class: { select: { id: true, name: true } },
              section: { select: { id: true, name: true } },
            },
            take: 1,
          },
        },
      }),
    ]);

    res.json({
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/students", async (req, res, next) => {
  try {
    const data = createStudentSchema.parse(req.body);
    const email = data.email.toLowerCase();

    const [existingEmail, existingAdm, studentRole] = await Promise.all([
      prisma.user.findUnique({ where: { email } }),
      prisma.studentProfile.findUnique({
        where: { admissionNumber: data.admissionNumber },
      }),
      prisma.role.findUniqueOrThrow({ where: { name: "STUDENT" } }),
    ]);

    if (existingEmail) throw conflict("A user with this email already exists");
    if (existingAdm) throw conflict("Admission number is already assigned");

    const passwordHash = await hashPassword(data.password);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          roleId: studentRole.id,
          displayName: `${data.firstName} ${data.lastName}`.trim(),
          isActive: true,
        },
      });

      const student = await tx.studentProfile.create({
        data: {
          userId: user.id,
          admissionNumber: data.admissionNumber,
          firstName: data.firstName,
          lastName: data.lastName,
          dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
          gender: data.gender ?? null,
          guardianName: data.guardianName ?? null,
          guardianPhone: data.guardianPhone ?? null,
          address: data.address ?? null,
        },
      });

      if (data.academicYearId && data.classId && data.sectionId) {
        await tx.studentEnrollment.create({
          data: {
            studentId: student.id,
            academicYearId: data.academicYearId,
            classId: data.classId,
            sectionId: data.sectionId,
            rollNumber: data.rollNumber ?? null,
            status: "ACTIVE",
          },
        });
      }

      return { user, student };
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: "CREATE_STUDENT",
      entityType: "StudentProfile",
      entityId: created.student.id,
      metadata: { admissionNumber: data.admissionNumber },
      ipAddress: req.ip,
    });

    res.status(201).json({ student: created.student });
  } catch (err) {
    next(err);
  }
});

router.patch("/students/:id", async (req, res, next) => {
  try {
    const id = req.params.id;
    const data = updateStudentSchema.parse(req.body);

    const existing = await prisma.studentProfile.findUnique({
      where: { id },
      include: { user: true },
    });
    if (!existing || existing.deletedAt) {
      throw notFound("Student not found");
    }

    const passwordHash = data.password ? await hashPassword(data.password) : undefined;

    const updated = await prisma.$transaction(async (tx) => {
      const firstName = data.firstName ?? existing.firstName;
      const lastName = data.lastName ?? existing.lastName;

      await tx.user.update({
        where: { id: existing.userId },
        data: {
          ...(data.email ? { email: data.email.toLowerCase() } : {}),
          ...(passwordHash ? { passwordHash } : {}),
          ...(typeof data.isActive === "boolean" ? { isActive: data.isActive } : {}),
          displayName: `${firstName} ${lastName}`.trim(),
        },
      });

      if (data.isActive === false) {
        await tx.session.deleteMany({ where: { userId: existing.userId } });
      }

      return tx.studentProfile.update({
        where: { id },
        data: {
          ...(data.admissionNumber ? { admissionNumber: data.admissionNumber } : {}),
          firstName,
          lastName,
          ...(data.dateOfBirth !== undefined
            ? { dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null }
            : {}),
          ...(data.gender !== undefined ? { gender: data.gender } : {}),
          ...(data.guardianName !== undefined ? { guardianName: data.guardianName } : {}),
          ...(data.guardianPhone !== undefined ? { guardianPhone: data.guardianPhone } : {}),
          ...(data.address !== undefined ? { address: data.address } : {}),
        },
        include: {
          user: { select: { id: true, email: true, isActive: true } },
        },
      });
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: "UPDATE_STUDENT",
      entityType: "StudentProfile",
      entityId: id,
      ipAddress: req.ip,
    });

    res.json({ student: updated });
  } catch (err) {
    next(err);
  }
});

router.delete("/students/:id", async (req, res, next) => {
  try {
    const id = req.params.id;
    const existing = await prisma.studentProfile.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) throw notFound("Student not found");

    const now = new Date();
    await prisma.$transaction([
      prisma.studentProfile.update({ where: { id }, data: { deletedAt: now } }),
      prisma.user.update({
        where: { id: existing.userId },
        data: { deletedAt: now, isActive: false },
      }),
      prisma.session.deleteMany({ where: { userId: existing.userId } }),
    ]);

    await recordAuditLog({
      actorId: req.user!.id,
      action: "DELETE_STUDENT",
      entityType: "StudentProfile",
      entityId: id,
      ipAddress: req.ip,
    });

    res.json({ message: "Student deactivated and archived" });
  } catch (err) {
    next(err);
  }
});

// ==================== TEACHERS ====================

router.get("/teachers", async (req, res, next) => {
  try {
    const { page, pageSize, skip, search } = parsePagination(req.query);
    const status = typeof req.query.status === "string" ? req.query.status : "all";

    const where = {
      deletedAt: null,
      user: {
        deletedAt: null,
        ...(status === "active"
          ? { isActive: true }
          : status === "inactive"
            ? { isActive: false }
            : {}),
      },
      ...(search
        ? {
            OR: [
              { employeeCode: { contains: search, mode: "insensitive" as const } },
              { firstName: { contains: search, mode: "insensitive" as const } },
              { lastName: { contains: search, mode: "insensitive" as const } },
              { user: { email: { contains: search, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      prisma.teacherProfile.count({ where }),
      prisma.teacherProfile.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: [{ createdAt: "desc" }],
        include: {
          user: {
            select: {
              id: true,
              email: true,
              isActive: true,
              lastLoginAt: true,
              createdAt: true,
            },
          },
          teacherAssignments: {
            select: {
              id: true,
              class: { select: { name: true } },
              section: { select: { name: true } },
              subject: { select: { name: true } },
            },
          },
          _count: {
            select: {
              teacherAssignments: true,
              assignments: true,
            },
          },
        },
      }),
    ]);

    res.json({
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/teachers", async (req, res, next) => {
  try {
    const data = createTeacherSchema.parse(req.body);
    const email = data.email.toLowerCase();

    const [existingEmail, existingCode, teacherRole] = await Promise.all([
      prisma.user.findUnique({ where: { email } }),
      prisma.teacherProfile.findUnique({
        where: { employeeCode: data.employeeCode },
      }),
      prisma.role.findUniqueOrThrow({ where: { name: "TEACHER" } }),
    ]);

    if (existingEmail) throw conflict("A user with this email already exists");
    if (existingCode) throw conflict("Employee code is already assigned");

    const passwordHash = await hashPassword(data.password);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          roleId: teacherRole.id,
          displayName: `${data.firstName} ${data.lastName}`.trim(),
          isActive: true,
        },
      });

      const teacher = await tx.teacherProfile.create({
        data: {
          userId: user.id,
          employeeCode: data.employeeCode,
          firstName: data.firstName,
          lastName: data.lastName,
          phone: data.phone ?? null,
          qualification: data.qualification ?? null,
          specialization: data.specialization ?? null,
        },
      });

      return { user, teacher };
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: "CREATE_TEACHER",
      entityType: "TeacherProfile",
      entityId: created.teacher.id,
      metadata: { employeeCode: data.employeeCode },
      ipAddress: req.ip,
    });

    res.status(201).json({ teacher: created.teacher });
  } catch (err) {
    next(err);
  }
});

router.patch("/teachers/:id", async (req, res, next) => {
  try {
    const id = req.params.id;
    const data = updateTeacherSchema.parse(req.body);

    const existing = await prisma.teacherProfile.findUnique({
      where: { id },
      include: { user: true },
    });
    if (!existing || existing.deletedAt) {
      throw notFound("Teacher not found");
    }

    const passwordHash = data.password ? await hashPassword(data.password) : undefined;

    const updated = await prisma.$transaction(async (tx) => {
      const firstName = data.firstName ?? existing.firstName;
      const lastName = data.lastName ?? existing.lastName;

      await tx.user.update({
        where: { id: existing.userId },
        data: {
          ...(data.email ? { email: data.email.toLowerCase() } : {}),
          ...(passwordHash ? { passwordHash } : {}),
          ...(typeof data.isActive === "boolean" ? { isActive: data.isActive } : {}),
          displayName: `${firstName} ${lastName}`.trim(),
        },
      });

      if (data.isActive === false) {
        await tx.session.deleteMany({ where: { userId: existing.userId } });
      }

      return tx.teacherProfile.update({
        where: { id },
        data: {
          ...(data.employeeCode ? { employeeCode: data.employeeCode } : {}),
          firstName,
          lastName,
          ...(data.phone !== undefined ? { phone: data.phone } : {}),
          ...(data.qualification !== undefined ? { qualification: data.qualification } : {}),
          ...(data.specialization !== undefined ? { specialization: data.specialization } : {}),
        },
        include: {
          user: { select: { id: true, email: true, isActive: true } },
        },
      });
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: "UPDATE_TEACHER",
      entityType: "TeacherProfile",
      entityId: id,
      ipAddress: req.ip,
    });

    res.json({ teacher: updated });
  } catch (err) {
    next(err);
  }
});

router.delete("/teachers/:id", async (req, res, next) => {
  try {
    const id = req.params.id;
    const existing = await prisma.teacherProfile.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) throw notFound("Teacher not found");

    const now = new Date();
    await prisma.$transaction([
      prisma.teacherProfile.update({ where: { id }, data: { deletedAt: now } }),
      prisma.user.update({
        where: { id: existing.userId },
        data: { deletedAt: now, isActive: false },
      }),
      prisma.session.deleteMany({ where: { userId: existing.userId } }),
    ]);

    await recordAuditLog({
      actorId: req.user!.id,
      action: "DELETE_TEACHER",
      entityType: "TeacherProfile",
      entityId: id,
      ipAddress: req.ip,
    });

    res.json({ message: "Teacher deactivated and archived" });
  } catch (err) {
    next(err);
  }
});

export default router;
