import { verifyAttachments } from "../services/storage.service";
import { Router } from "express";
import {
  createAssignmentSchema,
  evaluateSubmissionSchema,
  updateAssignmentSchema,
} from "@hces/shared";
import { prisma } from "../lib/prisma";
import { badRequest, forbidden, notFound } from "../lib/errors";
import { requireAuth, requireRole } from "../middleware/auth.middleware";
import { recordAuditLog } from "../services/audit.service";
import { createNotification, createNotificationsBulk } from "../services/notification.service";

const router = Router();
router.use(requireAuth, requireRole("TEACHER"));

function getTeacherId(req: Express.Request): string {
  const id = req.user?.teacherProfile?.id;
  if (!id) throw forbidden("Teacher profile not found");
  return id;
}

async function notifyStudentsOnPublish(assignment: {
  id: string;
  title: string;
  academicYearId: string;
  classId: string;
  sectionId: string;
}) {
  const enrollments = await prisma.studentEnrollment.findMany({
    where: {
      academicYearId: assignment.academicYearId,
      classId: assignment.classId,
      sectionId: assignment.sectionId,
      status: "ACTIVE",
    },
    include: {
      student: { select: { userId: true } },
    },
  });

  await createNotificationsBulk(
    enrollments.map((e) => ({
      userId: e.student.userId,
      title: "New Assignment Published",
      message: `A new assignment "${assignment.title}" has been published.`,
      type: "ASSIGNMENT_PUBLISHED",
      entityType: "Assignment",
      entityId: assignment.id,
    })),
  );
}

router.get("/dashboard", async (req, res, next) => {
  try {
    const teacherId = getTeacherId(req);

    const [allocations, totalAssignments, totalSubmissions, pendingEvaluations, recentAssignments] =
      await Promise.all([
        prisma.teacherAssignment.findMany({
          where: { teacherId },
          include: {
            class: { select: { id: true, name: true } },
            section: { select: { id: true, name: true } },
            subject: { select: { id: true, name: true, code: true } },
          },
        }),
        prisma.assignment.count({ where: { teacherId, deletedAt: null } }),
        prisma.submission.count({
          where: {
            assignment: { teacherId, deletedAt: null },
            status: { not: "PENDING" },
          },
        }),
        prisma.submission.count({
          where: {
            assignment: { teacherId, deletedAt: null },
            status: { in: ["SUBMITTED", "LATE", "UNDER_REVIEW"] },
          },
        }),
        prisma.assignment.findMany({
          where: { teacherId, deletedAt: null },
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            subject: { select: { name: true, code: true } },
            class: { select: { name: true } },
            section: { select: { name: true } },
            _count: { select: { submissions: true } },
          },
        }),
      ]);

    const uniqueClasses = new Set(allocations.map((a) => `${a.classId}-${a.sectionId}`));
    const uniqueSubjects = new Set(allocations.map((a) => a.subjectId));

    res.json({
      stats: {
        assignedClasses: uniqueClasses.size,
        assignedSubjects: uniqueSubjects.size,
        totalAssignments,
        pendingEvaluations,
        totalSubmissions,
      },
      recentAssignments,
      recent: await prisma.submission.findMany({
        where: { assignment: { teacherId, deletedAt: null }, submittedAt: { not: null } },
        orderBy: { submittedAt: "desc" },
        take: 4,
        select: {
          id: true,
          student: { select: { firstName: true, lastName: true } },
          assignment: { select: { id: true, title: true } },
        },
      }),
      today: await prisma.assignment.findMany({
        where: {
          teacherId,
          deletedAt: null,
          status: "PUBLISHED",
          dueDate: {
            gte: new Date(Math.floor((Date.now() + 19800000) / 86400000) * 86400000 - 19800000),
            lt: new Date(Math.floor((Date.now() + 19800000) / 86400000) * 86400000 + 66600000),
          },
        },
        select: { id: true, title: true },
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/subjects", async (req, res, next) => {
  try {
    const teacherId = getTeacherId(req);
    const allocations = await prisma.teacherAssignment.findMany({
      where: { teacherId },
      include: {
        academicYear: { select: { id: true, name: true, isCurrent: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
      },
      orderBy: [{ class: { gradeNumber: "asc" } }, { subject: { name: "asc" } }],
    });

    const enriched = await Promise.all(
      allocations.map(async (alloc) => {
        const [studentCount, activeAssignments] = await Promise.all([
          prisma.studentEnrollment.count({
            where: {
              academicYearId: alloc.academicYearId,
              classId: alloc.classId,
              sectionId: alloc.sectionId,
              status: "ACTIVE",
            },
          }),
          prisma.assignment.count({
            where: {
              teacherId,
              academicYearId: alloc.academicYearId,
              classId: alloc.classId,
              sectionId: alloc.sectionId,
              subjectId: alloc.subjectId,
              status: "PUBLISHED",
              deletedAt: null,
            },
          }),
        ]);

        return {
          ...alloc,
          studentCount,
          activeAssignments,
        };
      }),
    );

    res.json({ items: enriched });
  } catch (err) {
    next(err);
  }
});

router.get("/assignments", async (req, res, next) => {
  try {
    const teacherId = getTeacherId(req);
    const status =
      typeof req.query.status === "string" && req.query.status !== "ALL"
        ? (req.query.status as "DRAFT" | "PUBLISHED" | "ARCHIVED")
        : undefined;

    const items = await prisma.assignment.findMany({
      where: {
        teacherId,
        deletedAt: null,
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        files: true,
        _count: { select: { submissions: true } },
      },
    });

    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post("/assignments", async (req, res, next) => {
  try {
    const teacherId = getTeacherId(req);
    const data = createAssignmentSchema.parse(req.body);

    const allocation = await prisma.teacherAssignment.findFirst({
      where: {
        teacherId,
        academicYearId: data.academicYearId,
        classId: data.classId,
        sectionId: data.sectionId,
        subjectId: data.subjectId,
      },
    });

    if (!allocation) {
      throw forbidden(
        "You are not assigned to teach this subject for the selected class and section",
      );
    }

    if (Date.parse(data.dueDate) <= Date.now()) throw badRequest("Choose a future deadline.");
    await verifyAttachments(data.files, "assignments", req.user!.id);
    const assignment = await prisma.assignment.create({
      data: {
        teacherId,
        academicYearId: data.academicYearId,
        classId: data.classId,
        sectionId: data.sectionId,
        subjectId: data.subjectId,
        title: data.title,
        instructions: data.instructions,
        type: data.type,
        status: data.status,
        maxMarks: data.maxMarks,
        dueDate: new Date(data.dueDate),
        publishedAt: data.status === "PUBLISHED" ? new Date() : null,
        files: {
          create: data.files.map((f) => ({
            fileName: f.fileName,
            mimeType: f.mimeType,
            fileSize: f.fileSize,
            objectKey: f.objectKey,
          })),
        },
      },
      include: {
        files: true,
        subject: { select: { name: true, code: true } },
        class: { select: { name: true } },
        section: { select: { name: true } },
      },
    });

    if (assignment.status === "PUBLISHED") {
      await notifyStudentsOnPublish(assignment);
    }

    await recordAuditLog({
      actorId: req.user!.id,
      action: "CREATE_ASSIGNMENT",
      entityType: "Assignment",
      entityId: assignment.id,
      ipAddress: req.ip,
    });

    res.status(201).json({ assignment });
  } catch (err) {
    next(err);
  }
});

router.patch("/assignments/:id", async (req, res, next) => {
  try {
    const teacherId = getTeacherId(req);
    const id = req.params.id;
    const data = updateAssignmentSchema.parse(req.body);

    const existing = await prisma.assignment.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) throw notFound("Assignment not found");
    if (existing.teacherId !== teacherId) {
      throw forbidden("You do not own this assignment");
    }

    const publishingNow = existing.status !== "PUBLISHED" && data.status === "PUBLISHED";

    if (publishingNow) {
      const { academicYearId, classId, sectionId, subjectId } = existing;
      const allocation = await prisma.teacherAssignment.findFirst({
        where: { teacherId, academicYearId, classId, sectionId, subjectId },
      });
      if (!allocation) throw forbidden("This teaching allocation is no longer active.");
    }
    if ((publishingNow || data.dueDate) && new Date(data.dueDate ?? existing.dueDate) <= new Date())
      throw badRequest("Choose a future deadline before publishing.");
    const updated = await prisma.assignment.update({
      where: { id },
      data: {
        ...(data.title ? { title: data.title } : {}),
        ...(data.instructions ? { instructions: data.instructions } : {}),
        ...(data.type ? { type: data.type } : {}),
        ...(data.status ? { status: data.status } : {}),
        ...(data.maxMarks ? { maxMarks: data.maxMarks } : {}),
        ...(data.dueDate ? { dueDate: new Date(data.dueDate) } : {}),
        ...(publishingNow ? { publishedAt: new Date() } : {}),
      },
    });

    if (publishingNow) {
      await notifyStudentsOnPublish(updated);
    }

    res.json({ assignment: updated });
  } catch (err) {
    next(err);
  }
});

router.get("/assignments/:id/submissions", async (req, res, next) => {
  try {
    const teacherId = getTeacherId(req);
    const assignment = await prisma.assignment.findUnique({
      where: { id: req.params.id },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        files: true,
      },
    });

    if (!assignment || assignment.deletedAt) {
      throw notFound("Assignment not found");
    }
    if (assignment.teacherId !== teacherId) {
      throw forbidden("You can only view submissions for your own assignments");
    }

    const [enrollments, submissions] = await Promise.all([
      prisma.studentEnrollment.findMany({
        where: {
          academicYearId: assignment.academicYearId,
          classId: assignment.classId,
          sectionId: assignment.sectionId,
          status: "ACTIVE",
        },
        include: {
          student: {
            select: {
              id: true,
              admissionNumber: true,
              firstName: true,
              lastName: true,
            },
          },
        },
        orderBy: [{ rollNumber: "asc" }, { student: { firstName: "asc" } }],
      }),
      prisma.submission.findMany({
        where: { assignmentId: assignment.id },
        include: {
          files: { orderBy: { pageOrder: "asc" } },
          evaluation: true,
        },
      }),
    ]);

    const subByStudent = new Map(submissions.map((s) => [s.studentId, s]));

    const rows = enrollments.map((e) => {
      const sub = subByStudent.get(e.studentId) ?? null;
      return {
        student: e.student,
        rollNumber: e.rollNumber,
        submission: sub,
      };
    });

    const totalStudents = enrollments.length;
    const submittedCount = rows.filter(
      (r) => r.submission && !["PENDING", "RESUBMISSION_REQUESTED"].includes(r.submission.status),
    ).length;
    const lateCount = rows.filter((r) => r.submission?.isLate).length;
    const pendingCount = totalStudents - submittedCount;
    const completionPercent =
      totalStudents > 0 ? Math.round((submittedCount / totalStudents) * 100) : 0;

    res.json({
      assignment,
      stats: {
        totalStudents,
        submittedCount,
        pendingCount,
        lateCount,
        completionPercent,
      },
      rows,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/submissions/:submissionId/evaluate", async (req, res, next) => {
  try {
    const teacherId = getTeacherId(req);
    const data = evaluateSubmissionSchema.parse(req.body);

    const submission = await prisma.submission.findUnique({
      where: { id: req.params.submissionId },
      include: {
        assignment: true,
        student: { select: { userId: true } },
      },
    });

    if (!submission) throw notFound("Submission not found");
    if (submission.assignment.teacherId !== teacherId) {
      throw forbidden("You can only evaluate submissions for your own assignments");
    }

    if (
      data.marksObtained !== undefined &&
      data.marksObtained !== null &&
      data.marksObtained > submission.assignment.maxMarks
    ) {
      throw badRequest(`Marks cannot exceed maximum marks (${submission.assignment.maxMarks})`);
    }

    if (
      submission.assignment.deletedAt ||
      submission.status === "PENDING" ||
      submission.status === "RESUBMISSION_REQUESTED"
    )
      throw badRequest("Wait for the student to submit work.");
    const newStatus = data.resubmissionRequested ? "RESUBMISSION_REQUESTED" : "EVALUATED";

    const result = await prisma.$transaction(async (tx) => {
      const evaluation = await tx.evaluation.upsert({
        where: { submissionId: submission.id },
        update: {
          evaluatorId: teacherId,
          marksObtained: data.resubmissionRequested ? null : (data.marksObtained ?? null),
          feedback: data.feedback ?? null,
          resubmissionRequested: data.resubmissionRequested,
          evaluatedAt: new Date(),
        },
        create: {
          submissionId: submission.id,
          evaluatorId: teacherId,
          marksObtained: data.resubmissionRequested ? null : (data.marksObtained ?? null),
          feedback: data.feedback ?? null,
          resubmissionRequested: data.resubmissionRequested,
        },
      });

      const updatedSubmission = await tx.submission.update({
        where: { id: submission.id },
        data: { status: newStatus },
      });

      return { evaluation, submission: updatedSubmission };
    });

    await createNotification({
      userId: submission.student.userId,
      title: data.resubmissionRequested ? "Resubmission Requested" : "Assignment Evaluated",
      message: data.resubmissionRequested
        ? `Your teacher requested a resubmission for "${submission.assignment.title}".`
        : `Your submission for "${submission.assignment.title}" has been evaluated.${
            data.marksObtained !== null && data.marksObtained !== undefined
              ? ` Marks: ${data.marksObtained}/${submission.assignment.maxMarks}`
              : ""
          }`,
      type: data.resubmissionRequested ? "RESUBMISSION_REQUESTED" : "EVALUATION_COMPLETED",
      entityType: "Assignment",
      entityId: submission.assignmentId,
    });

    await recordAuditLog({
      actorId: req.user!.id,
      action: data.resubmissionRequested ? "REQUEST_RESUBMISSION" : "EVALUATE_SUBMISSION",
      entityType: "Submission",
      entityId: submission.id,
      ipAddress: req.ip,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
