import { Router } from "express";
import {
  createAcademicYearSchema,
  createClassSchema,
  createSectionSchema,
  createSubjectSchema,
  createTeacherAssignmentSchema,
  enrollStudentSchema,
} from "@hces/shared";
import { prisma } from "../../lib/prisma";
import { badRequest, notFound } from "../../lib/errors";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";
import { recordAuditLog } from "../../services/audit.service";

const router = Router();
router.use(requireAuth, requireRole("PRINCIPAL"));

// ==================== ACADEMIC YEARS ====================

router.get("/academic-years", async (_req, res, next) => {
  try {
    const items = await prisma.academicYear.findMany({
      orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }],
      include: {
        _count: { select: { classes: true, enrollments: true } },
      },
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post("/academic-years", async (req, res, next) => {
  try {
    const data = createAcademicYearSchema.parse(req.body);
    const created = await prisma.$transaction(async (tx) => {
      if (data.isCurrent) {
        await tx.academicYear.updateMany({ data: { isCurrent: false } });
      }
      return tx.academicYear.create({
        data: {
          name: data.name,
          startDate: new Date(data.startDate),
          endDate: new Date(data.endDate),
          isCurrent: data.isCurrent,
        },
      });
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: "CREATE_ACADEMIC_YEAR",
      entityType: "AcademicYear",
      entityId: created.id,
      ipAddress: req.ip,
    });

    res.status(201).json({ academicYear: created });
  } catch (err) {
    next(err);
  }
});

router.patch("/academic-years/:id/set-current", async (req, res, next) => {
  try {
    const id = req.params.id;
    const existing = await prisma.academicYear.findUnique({ where: { id } });
    if (!existing) throw notFound("Academic year not found");

    const updated = await prisma.$transaction(async (tx) => {
      await tx.academicYear.updateMany({ data: { isCurrent: false } });
      return tx.academicYear.update({
        where: { id },
        data: { isCurrent: true },
      });
    });

    res.json({ academicYear: updated });
  } catch (err) {
    next(err);
  }
});

// ==================== CLASSES & SECTIONS ====================

router.get("/classes", async (req, res, next) => {
  try {
    const academicYearId =
      typeof req.query.academicYearId === "string"
        ? req.query.academicYearId
        : undefined;

    const items = await prisma.class.findMany({
      where: academicYearId ? { academicYearId } : undefined,
      orderBy: [{ gradeNumber: "asc" }, { name: "asc" }],
      include: {
        academicYear: { select: { id: true, name: true, isCurrent: true } },
        sections: {
          orderBy: { name: "asc" },
          include: {
            classTeacher: {
              select: { id: true, firstName: true, lastName: true, employeeCode: true },
            },
            _count: { select: { enrollments: true } },
          },
        },
      },
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post("/classes", async (req, res, next) => {
  try {
    const data = createClassSchema.parse(req.body);
    const created = await prisma.class.create({ data });

    await recordAuditLog({
      actorId: req.user!.id,
      action: "CREATE_CLASS",
      entityType: "Class",
      entityId: created.id,
      ipAddress: req.ip,
    });

    res.status(201).json({ class: created });
  } catch (err) {
    next(err);
  }
});

router.post("/sections", async (req, res, next) => {
  try {
    const data = createSectionSchema.parse(req.body);
    const created = await prisma.section.create({
      data: {
        name: data.name,
        classId: data.classId,
        classTeacherId: data.classTeacherId ?? null,
      },
    });
    res.status(201).json({ section: created });
  } catch (err) {
    next(err);
  }
});

router.patch("/sections/:id/class-teacher", async (req, res, next) => {
  try {
    const id = req.params.id;
    const classTeacherId =
      typeof req.body?.classTeacherId === "string" ? req.body.classTeacherId : null;
    const updated = await prisma.section.update({
      where: { id },
      data: { classTeacherId },
    });
    res.json({ section: updated });
  } catch (err) {
    next(err);
  }
});

// ==================== SUBJECTS ====================

router.get("/subjects", async (_req, res, next) => {
  try {
    const items = await prisma.subject.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: { select: { teacherAssignments: true, assignments: true } },
      },
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post("/subjects", async (req, res, next) => {
  try {
    const data = createSubjectSchema.parse(req.body);
    const created = await prisma.subject.create({
      data: {
        name: data.name,
        code: data.code.toUpperCase(),
        description: data.description ?? null,
      },
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: "CREATE_SUBJECT",
      entityType: "Subject",
      entityId: created.id,
      ipAddress: req.ip,
    });

    res.status(201).json({ subject: created });
  } catch (err) {
    next(err);
  }
});

router.patch("/subjects/:id", async (req, res, next) => {
  try {
    const id = req.params.id;
    const data = createSubjectSchema.partial().parse(req.body);
    const updated = await prisma.subject.update({
      where: { id },
      data: {
        ...(data.name ? { name: data.name } : {}),
        ...(data.code ? { code: data.code.toUpperCase() } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
      },
    });
    res.json({ subject: updated });
  } catch (err) {
    next(err);
  }
});

// ==================== ENROLLMENTS ====================

router.get("/enrollments", async (req, res, next) => {
  try {
    const academicYearId =
      typeof req.query.academicYearId === "string"
        ? req.query.academicYearId
        : undefined;
    const classId =
      typeof req.query.classId === "string" ? req.query.classId : undefined;
    const sectionId =
      typeof req.query.sectionId === "string" ? req.query.sectionId : undefined;

    const items = await prisma.studentEnrollment.findMany({
      where: {
        ...(academicYearId ? { academicYearId } : {}),
        ...(classId ? { classId } : {}),
        ...(sectionId ? { sectionId } : {}),
      },
      orderBy: [{ rollNumber: "asc" }, { createdAt: "desc" }],
      include: {
        student: {
          select: {
            id: true,
            admissionNumber: true,
            firstName: true,
            lastName: true,
          },
        },
        academicYear: { select: { id: true, name: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
      },
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post("/enrollments", async (req, res, next) => {
  try {
    const data = enrollStudentSchema.parse(req.body);

    const section = await prisma.section.findUnique({
      where: { id: data.sectionId },
      select:{classId:true,class:{select:{academicYearId:true}}},
    });
    if (!section || section.classId !== data.classId || section.class.academicYearId !== data.academicYearId) {
      throw badRequest("Selected section does not belong to the selected class");
    }

    const enrollment = await prisma.studentEnrollment.upsert({
      where: {
        studentId_academicYearId: {
          studentId: data.studentId,
          academicYearId: data.academicYearId,
        },
      },
      update: {
        classId: data.classId,
        sectionId: data.sectionId,
        rollNumber: data.rollNumber ?? null,
        status: "ACTIVE",
      },
      create: {
        studentId: data.studentId,
        academicYearId: data.academicYearId,
        classId: data.classId,
        sectionId: data.sectionId,
        rollNumber: data.rollNumber ?? null,
        status: "ACTIVE",
      },
      include: {
        student: { select: { id: true, admissionNumber: true, firstName: true, lastName: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
      },
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: "ENROLL_STUDENT",
      entityType: "StudentEnrollment",
      entityId: enrollment.id,
      ipAddress: req.ip,
    });

    res.status(201).json({ enrollment });
  } catch (err) {
    next(err);
  }
});

// ==================== TEACHER ALLOCATIONS ====================

router.get("/teacher-assignments", async (req, res, next) => {
  try {
    const academicYearId =
      typeof req.query.academicYearId === "string"
        ? req.query.academicYearId
        : undefined;

    const items = await prisma.teacherAssignment.findMany({
      where: academicYearId ? { academicYearId } : undefined,
      orderBy: [{ createdAt: "desc" }],
      include: {
        teacher: {
          select: { id: true, employeeCode: true, firstName: true, lastName: true },
        },
        academicYear: { select: { id: true, name: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
      },
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post("/teacher-assignments", async (req, res, next) => {
  try {
    const data = createTeacherAssignmentSchema.parse(req.body);
    const section = await prisma.section.findUnique({
      where: { id: data.sectionId },
      select:{classId:true,class:{select:{academicYearId:true}}},
    });
    if (!section || section.classId !== data.classId || section.class.academicYearId !== data.academicYearId) {
      throw badRequest("Selected section does not belong to the selected class");
    }

    const assignment = await prisma.teacherAssignment.create({
      data,
      include: {
        teacher: { select: { id: true, firstName: true, lastName: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
      },
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: "ASSIGN_TEACHER_SUBJECT",
      entityType: "TeacherAssignment",
      entityId: assignment.id,
      ipAddress: req.ip,
    });

    res.status(201).json({ teacherAssignment: assignment });
  } catch (err) {
    next(err);
  }
});

router.delete("/teacher-assignments/:id", async (req, res, next) => {
  try {
    await prisma.teacherAssignment.delete({ where: { id: req.params.id } });
    res.json({ message: "Teacher allocation removed" });
  } catch (err) {
    next(err);
  }
});

export default router;
