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
        ].join(","),
      )
      .join("\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="hces-assignments-report.csv"');
    res.send(header + rows);
  } catch (err) {
    next(err);
  }
});

router.get("/completion", async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const since = from ? new Date(from + "T00:00:00+05:30") : undefined;
    const until = to ? new Date(to + "T23:59:59.999+05:30") : undefined;
    if (
      (since && !Number.isFinite(+since)) ||
      (until && !Number.isFinite(+until)) ||
      (since && until && since > until)
    ) {
      res.status(400).json({ error: { code: "DATES", message: "Choose a valid date range" } });
      return;
    }
    const assignments = await prisma.assignment.findMany({
      where: { deletedAt: null, status: "PUBLISHED", dueDate: { gte: since, lte: until } },
      select: {
        id: true,
        title: true,
        dueDate: true,
        subject: { select: { name: true } },
        class: { select: { name: true } },
        section: {
          select: {
            name: true,
            enrollments: { where: { status: "ACTIVE" }, select: { studentId: true } },
          },
        },
        submissions: {
          where: { status: { notIn: ["PENDING", "RESUBMISSION_REQUESTED"] } },
          select: { studentId: true, submittedAt: true },
        },
      },
      orderBy: { publishedAt: "desc" },
    });
    const rows = assignments.map((a) => {
      const roster = new Set(a.section.enrollments.map((e) => e.studentId));
      const completed = a.submissions.filter((s) => roster.has(s.studentId));
      return {
        id: a.id,
        title: a.title,
        group: a.class.name + " · " + a.section.name,
        subject: a.subject.name,
        due: a.dueDate,
        total: roster.size,
        done: completed.length,
        dates: completed.map((s) => s.submittedAt),
      };
    });
    res.json({ rows });
  } catch (error) {
    next(error);
  }
});
export default router;
