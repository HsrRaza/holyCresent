import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";

const router = Router();
router.use(requireAuth, requireRole("PRINCIPAL"));

router.get("/dashboard", async (_req, res, next) => {
  try {
    const [
      totalStudents,
      totalTeachers,
      totalClasses,
      totalSubjects,
      activeAssignments,
      evaluatedSubmissions,
      submittedPendingEval,
      recentActivities,
    ] = await Promise.all([
      prisma.studentProfile.count({ where: { deletedAt: null } }),
      prisma.teacherProfile.count({ where: { deletedAt: null } }),
      prisma.class.count(),
      prisma.subject.count(),
      prisma.assignment.count({ where: { status: "PUBLISHED", deletedAt: null } }),
      prisma.submission.count({ where: { status: "EVALUATED" } }),
      prisma.submission.count({
        where: { status: { in: ["SUBMITTED", "LATE", "UNDER_REVIEW"] } },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          actor: { select: { displayName: true, email: true } },
        },
      }),
    ]);

    res.json({
      stats: {
        totalStudents,
        totalTeachers,
        totalClasses,
        totalSubjects,
        activeAssignments,
        pendingSubmissions: submittedPendingEval,
        completedAssignments: evaluatedSubmissions,
      },
      recentActivities,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/assignments", async (req, res, next) => {
  try {
    const status =
      typeof req.query.status === "string" && req.query.status !== "ALL"
        ? (req.query.status as "DRAFT" | "PUBLISHED" | "ARCHIVED")
        : undefined;
    const overdue = req.query.overdue === "true";

    const items = await prisma.assignment.findMany({
      where: {
        deletedAt: null,
        ...(status ? { status } : {}),
        ...(overdue ? { dueDate: { lt: new Date() }, status: "PUBLISHED" } : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        teacher: { select: { firstName: true, lastName: true, employeeCode: true } },
        subject: { select: { name: true, code: true } },
        class: { select: { name: true } },
        section: { select: { name: true } },
        _count: { select: { submissions: true } },
      },
    });

    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.get("/reports", async (_req, res, next) => {
  try {
    const [teacherWorkload, classStats] = await Promise.all([
      prisma.teacherProfile.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          _count: {
            select: {
              teacherAssignments: true,
              assignments: true,
              evaluations: true,
            },
          },
        },
      }),
      prisma.class.findMany({
        orderBy: { gradeNumber: "asc" },
        include: {
          _count: {
            select: {
              enrollments: true,
              assignments: true,
            },
          },
        },
      }),
    ]);

    res.json({ teacherWorkload, classStats });
  } catch (err) {
    next(err);
  }
});

router.get("/reports/export", async (_req, res, next) => {
  try {
    const assignments = await prisma.assignment.findMany({
      where: { deletedAt: null },
      include: {
        teacher: { select: { firstName: true, lastName: true } },
        subject: { select: { name: true } },
        class: { select: { name: true } },
        section: { select: { name: true } },
        _count: { select: { submissions: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const header = "Title,Subject,Class,Section,Teacher,Status,DueDate,Submissions\n";
    const rows = assignments
      .map((a) =>
        [
          `"${a.title.replace(/"/g, '""')}"`,
          `"${a.subject.name}"`,
          `"${a.class.name}"`,
          `"${a.section.name}"`,
          `"${a.teacher.firstName} ${a.teacher.lastName}"`,
          a.status,
          a.dueDate.toISOString(),
          a._count.submissions,
        ].join(",")
      )
      .join("\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="hces-assignments-report.csv"'
    );
    res.send(header + rows);
  } catch (err) {
    next(err);
  }
});

export default router;
