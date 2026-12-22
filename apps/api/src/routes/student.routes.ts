import { verifyAttachments } from "../services/storage.service";
import { Router } from "express";
import { submitAssignmentSchema } from "@hces/shared";
import { prisma } from "../lib/prisma";
import { badRequest, forbidden, notFound } from "../lib/errors";
import { requireAuth, requireRole } from "../middleware/auth.middleware";
import { recordAuditLog } from "../services/audit.service";
import { createNotification } from "../services/notification.service";

const router = Router();
router.use(requireAuth, requireRole("STUDENT"));

async function getStudentContext(userId: string, studentId?: string) {
  if (!studentId) throw forbidden("Student profile not found");
  const enrollment = await prisma.studentEnrollment.findFirst({
    where: { studentId, status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
    include: {
      academicYear: { select: { id: true, name: true } },
      class: { select: { id: true, name: true } },
      section: { select: { id: true, name: true } },
    },
  });
  const profile = await prisma.studentProfile.findUniqueOrThrow({
    where: { id: studentId },
  });
  return { profile, enrollment, userId };
}

router.get("/dashboard", async (req, res, next) => {
  try {
    const { profile, enrollment } = await getStudentContext(
      req.user!.id,
      req.user?.studentProfile?.id,
    );

    if (!enrollment) {
      res.json({
        profile,
        enrollment: null,
        stats: { assignedSubjects: 0, pendingAssignments: 0, completedAssignments: 0 },
        recentAssignments: [],
        upcoming: [],
        overdue: 0,
      });
      return;
    }

    const [subjectsCount, assignments] = await Promise.all([
      prisma.teacherAssignment.count({
        where: {
          academicYearId: enrollment.academicYearId,
          classId: enrollment.classId,
          sectionId: enrollment.sectionId,
        },
      }),
      prisma.assignment.findMany({
        where: {
          academicYearId: enrollment.academicYearId,
          classId: enrollment.classId,
          sectionId: enrollment.sectionId,
          status: "PUBLISHED",
          deletedAt: null,
        },
        orderBy: { publishedAt: "desc" },
        include: {
          subject: { select: { name: true, code: true } },
          teacher: { select: { firstName: true, lastName: true } },
          submissions: {
            where: { studentId: profile.id },
            include: { evaluation: true },
            take: 1,
          },
        },
      }),
    ]);

    const completed = assignments.filter((a) => {
      const s = a.submissions[0];
      return s && s.status !== "PENDING" && s.status !== "RESUBMISSION_REQUESTED";
    }).length;

    const pending = assignments.filter(
      (a) =>
        !a.submissions[0] ||
        ["PENDING", "RESUBMISSION_REQUESTED"].includes(a.submissions[0].status),
    );
    res.json({
      overdue: pending.filter((a) => a.dueDate < new Date()).length,
      upcoming: pending
        .filter((a) => a.dueDate >= new Date())
        .sort((a, b) => +a.dueDate - +b.dueDate)
        .slice(0, 5),
      profile,
      enrollment,
      stats: {
        assignedSubjects: subjectsCount,
        pendingAssignments: assignments.length - completed,
        completedAssignments: completed,
      },
      recentAssignments: assignments.slice(0, 6),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/assignments", async (req, res, next) => {
  try {
    const { profile, enrollment } = await getStudentContext(
      req.user!.id,
      req.user?.studentProfile?.id,
    );

    if (!enrollment) {
      res.json({ items: [] });
      return;
    }

    const items = await prisma.assignment.findMany({
      where: {
        academicYearId: enrollment.academicYearId,
        classId: enrollment.classId,
        sectionId: enrollment.sectionId,
        status: "PUBLISHED",
        deletedAt: null,
      },
      orderBy: [{ dueDate: "asc" }],
      include: {
        subject: { select: { id: true, name: true, code: true } },
        teacher: { select: { firstName: true, lastName: true } },
        submissions: {
          where: { studentId: profile.id },
          include: { evaluation: true, files: true },
          take: 1,
        },
      },
    });

    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.get("/assignments/:id", async (req, res, next) => {
  try {
    const { profile, enrollment } = await getStudentContext(
      req.user!.id,
      req.user?.studentProfile?.id,
    );

    const assignment = await prisma.assignment.findUnique({
      where: { id: req.params.id },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        teacher: { select: { firstName: true, lastName: true } },
        class: { select: { name: true } },
        section: { select: { name: true } },
        files: true,
      },
    });

    if (!assignment || assignment.deletedAt || assignment.status !== "PUBLISHED") {
      throw notFound("Assignment not found");
    }

    if (
      !enrollment ||
      enrollment.academicYearId !== assignment.academicYearId ||
      enrollment.classId !== assignment.classId ||
      enrollment.sectionId !== assignment.sectionId
    ) {
      throw forbidden("You do not have access to this assignment");
    }

    const submission = await prisma.submission.findUnique({
      where: {
        assignmentId_studentId: {
          assignmentId: assignment.id,
          studentId: profile.id,
        },
      },
      include: {
        files: { orderBy: { pageOrder: "asc" } },
        evaluation: true,
      },
    });

    res.json({ assignment, submission });
  } catch (err) {
    next(err);
  }
});

router.post("/assignments/:id/submit", async (req, res, next) => {
  try {
    const { profile, enrollment } = await getStudentContext(
      req.user!.id,
      req.user?.studentProfile?.id,
    );
    const data = submitAssignmentSchema.parse(req.body);

    const assignment = await prisma.assignment.findUnique({
      where: { id: req.params.id },
      include: { teacher: { select: { userId: true } } },
    });

    if (!assignment || assignment.deletedAt || assignment.status !== "PUBLISHED") {
      throw notFound("Assignment not found");
    }

    if (
      !enrollment ||
      enrollment.academicYearId !== assignment.academicYearId ||
      enrollment.classId !== assignment.classId ||
      enrollment.sectionId !== assignment.sectionId
    ) {
      throw forbidden("You are not enrolled in this assignment's class");
    }

    const existing = await prisma.submission.findUnique({
      where: {
        assignmentId_studentId: {
          assignmentId: assignment.id,
          studentId: profile.id,
        },
      },
    });

    if (existing && existing.status !== "PENDING" && existing.status !== "RESUBMISSION_REQUESTED") {
      throw badRequest(
        "Assignment already submitted. Resubmission is only allowed when requested by the teacher.",
      );
    }

    await verifyAttachments(data.files, "submissions", req.user!.id);
    const now = new Date();
    const isLate = now > assignment.dueDate;
    const status = isLate ? "LATE" : "SUBMITTED";
    const isResubmission = existing?.status === "RESUBMISSION_REQUESTED";

    const submission = await prisma.$transaction(async (tx) => {
      if (existing) {
        const claimed = await tx.submission.updateMany({
          where: {
            id: existing.id,
            status: existing.status,
            attemptNumber: existing.attemptNumber,
          },
          data: { status },
        });
        if (!claimed.count) throw badRequest("Submission already updated.");
        await tx.evaluation.deleteMany({ where: { submissionId: existing.id } });
        await tx.submissionFile.deleteMany({
          where: { submissionId: existing.id },
        });
        return tx.submission.update({
          where: { id: existing.id },
          data: {
            status,
            submittedAt: now,
            isLate,
            attemptNumber: existing.attemptNumber + 1,
            studentNotes: data.studentNotes ?? null,
            files: {
              create: data.files.map((f, idx) => ({
                fileName: f.fileName,
                mimeType: f.mimeType,
                fileSize: f.fileSize,
                objectKey: f.objectKey,
                pageOrder: f.pageOrder ?? idx,
              })),
            },
          },
          include: { files: true, evaluation: true },
        });
      }

      return tx.submission.create({
        data: {
          assignmentId: assignment.id,
          studentId: profile.id,
          status,
          submittedAt: now,
          isLate,
          attemptNumber: 1,
          studentNotes: data.studentNotes ?? null,
          files: {
            create: data.files.map((f, idx) => ({
              fileName: f.fileName,
              mimeType: f.mimeType,
              fileSize: f.fileSize,
              objectKey: f.objectKey,
              pageOrder: f.pageOrder ?? idx,
            })),
          },
        },
        include: { files: true, evaluation: true },
      });
    });

    await createNotification({
      userId: assignment.teacher.userId,
      title: isResubmission
        ? "Resubmission Received"
        : isLate
          ? "Late Submission Received"
          : "New Submission Received",
      message: `${profile.firstName} ${profile.lastName} (${profile.admissionNumber}) submitted "${assignment.title}".`,
      type: isResubmission
        ? "RESUBMISSION_RECEIVED"
        : isLate
          ? "LATE_SUBMISSION"
          : "SUBMISSION_RECEIVED",
      entityType: "Assignment",
      entityId: assignment.id,
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: isResubmission ? "RESUBMIT_ASSIGNMENT" : "SUBMIT_ASSIGNMENT",
      entityType: "Submission",
      entityId: submission.id,
      ipAddress: req.ip,
    });

    res.status(201).json({ submission });
  } catch (err) {
    next(err);
  }
});

export default router;
