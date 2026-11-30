import { Router } from "express";
import { requestUploadUrlSchema } from "@hces/shared";
import { prisma } from "../lib/prisma";
import { badRequest, forbidden, notFound } from "../lib/errors";
import { requireAuth } from "../middleware/auth.middleware";
import {
  buildUniqueObjectKey,
  createPresignedUploadUrl,
  createSignedDownloadUrl,
  isR2Configured,
} from "../services/storage.service";

const router = Router();
router.use(requireAuth);

router.get("/status", (_req, res) => {
  res.json({ r2Configured: isR2Configured() });
});

router.post("/presign-upload", async (req, res, next) => {
  try {
    const data = requestUploadUrlSchema.parse(req.body);
    const user = req.user!;

    if (
      data.purpose === "ASSIGNMENT_REF" &&
      user.role !== "TEACHER" &&
      user.role !== "PRINCIPAL"
    ) {
      throw forbidden("Only teachers can upload assignment reference files");
    }

    if (data.purpose === "SUBMISSION_FILE" && user.role !== "STUDENT") {
      throw forbidden("Only students can upload submission files");
    }

    const objectKey = buildUniqueObjectKey(
      data.purpose,
      user.id,
      data.fileName
    );
    const result = await createPresignedUploadUrl({
      objectKey,
      mimeType: data.mimeType,
      fileSize: data.fileSize,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get("/download-url", async (req, res, next) => {
  try {
    const objectKey =
      typeof req.query.key === "string" ? req.query.key.trim() : "";
    if (!objectKey) {
      throw badRequest("Object key is required");
    }

    const user = req.user!;

    // Check assignment reference files
    const assignmentFile = await prisma.assignmentFile.findUnique({
      where: { objectKey },
      include: {
        assignment: true,
      },
    });

    if (assignmentFile) {
      if (user.role === "PRINCIPAL") {
        // Allowed
      } else if (
        user.role === "TEACHER" &&
        user.teacherProfile?.id === assignmentFile.assignment.teacherId
      ) {
        // Allowed
      } else if (user.role === "STUDENT" && user.studentProfile) {
        const enrolled = await prisma.studentEnrollment.findFirst({
          where: {
            studentId: user.studentProfile.id,
            academicYearId: assignmentFile.assignment.academicYearId,
            classId: assignmentFile.assignment.classId,
            sectionId: assignmentFile.assignment.sectionId,
            status: "ACTIVE",
          },
        });
        if (!enrolled || assignmentFile.assignment.status !== "PUBLISHED") {
          throw forbidden("You do not have access to this file");
        }
      } else {
        throw forbidden("You do not have access to this file");
      }

      const signed = await createSignedDownloadUrl(objectKey);
      res.json(signed);
      return;
    }

    // Check student submission files
    const submissionFile = await prisma.submissionFile.findUnique({
      where: { objectKey },
      include: {
        submission: {
          include: {
            assignment: true,
          },
        },
      },
    });

    if (!submissionFile) {
      throw notFound("File not found");
    }

    if (user.role === "PRINCIPAL") {
      // Allowed
    } else if (
      user.role === "STUDENT" &&
      user.studentProfile?.id === submissionFile.submission.studentId
    ) {
      // Allowed (own submission only)
    } else if (
      user.role === "TEACHER" &&
      user.teacherProfile?.id === submissionFile.submission.assignment.teacherId
    ) {
      // Allowed (teacher of this assignment)
    } else {
      throw forbidden("You do not have access to this submission file");
    }

    const signed = await createSignedDownloadUrl(objectKey);
    res.json(signed);
  } catch (err) {
    next(err);
  }
});

export default router;
