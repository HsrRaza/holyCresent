import { vi, describe, expect, it, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../app";
import { prisma } from "../lib/prisma";
import { validateMagicBytes } from "../services/storage.service";

vi.mock("../services/storage.service", async importOriginal => ({
  ...await importOriginal<typeof import("../services/storage.service")>(),
  verifyAttachments: vi.fn()
}));

const app = createApp();

describe("Phases 2-5: Academic Workflow, Submissions, Grading, Notifications & File Validation", () => {
  const principalEmail =
    process.env.SEED_PRINCIPAL_EMAIL ?? "principal@holycrescentschool.co.in";
  const principalPassword =
    process.env.SEED_PRINCIPAL_PASSWORD ?? "ChangeMe@2026!";

  const suffix = Date.now();
  let principalCookie = "";
  let teacherCookie = "";
  let studentCookie = "";

  let academicYearId = "";
  let classId = "";
  let sectionId = "";
  let subjectId = "";
  let studentId = "";
  let teacherId = "";
  let assignmentId = "";
  let submissionId = "";

  beforeAll(async () => {
    await prisma.$connect();
    const login = await request(app).post("/api/auth/login").send({
      identifier: principalEmail,
      password: principalPassword,
    });
    principalCookie = (login.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!;

    const yr = await prisma.academicYear.findFirstOrThrow({
      where: { isCurrent: true },
    });
    academicYearId = yr.id;
  });

  afterAll(async () => {
    if (assignmentId) {
      await prisma.assignment.delete({ where: { id: assignmentId } }).catch(() => {});
    }
    if (sectionId) {
      await prisma.teacherAssignment.deleteMany({where:{sectionId}});
      await prisma.studentEnrollment.deleteMany({where:{sectionId}});
      await prisma.section.delete({ where: { id: sectionId } }).catch(() => {});
    }
    if (classId) {
      await prisma.class.delete({ where: { id: classId } }).catch(() => {});
    }
    if (subjectId) {
      await prisma.subject.delete({ where: { id: subjectId } }).catch(() => {});
    }
    if (studentId) {
      const s = await prisma.studentProfile.findUnique({ where: { id: studentId } });
      if (s) await prisma.user.delete({ where: { id: s.userId } }).catch(() => {});
    }
    if (teacherId) {
      const t = await prisma.teacherProfile.findUnique({ where: { id: teacherId } });
      if (t) await prisma.user.delete({ where: { id: t.userId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it("validates magic bytes for JPEG, PNG, WebP, and PDF and rejects spoofed bytes", () => {
    expect(validateMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg")).toBe(true);
    expect(validateMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47]), "image/png")).toBe(true);
    expect(validateMagicBytes(Buffer.from("RIFF1234WEBP"), "image/webp")).toBe(true);
    expect(validateMagicBytes(Buffer.from("%PDF-1.7"), "application/pdf")).toBe(true);
    expect(validateMagicBytes(Buffer.from("<script>alert(1)</script>"), "application/pdf")).toBe(false);
  });

  it("completes full academic lifecycle: setup -> assign -> publish -> submit -> evaluate -> resubmit", async () => {
    // 1. Principal creates Class, Section, Subject, Student, Teacher
    const clsRes = await request(app)
      .post("/api/principal/classes")
      .set("Cookie", principalCookie)
      .send({ name: `Class Test ${suffix}`, gradeNumber: 9, academicYearId });
    expect(clsRes.status).toBe(201);
    classId = clsRes.body.class.id;

    const secRes = await request(app)
      .post("/api/principal/sections")
      .set("Cookie", principalCookie)
      .send({ name: "A", classId });
    expect(secRes.status).toBe(201);
    sectionId = secRes.body.section.id;

    const subRes = await request(app)
      .post("/api/principal/subjects")
      .set("Cookie", principalCookie)
      .send({ name: `Physics ${suffix}`, code: `PHY${suffix}` });
    expect(subRes.status).toBe(201);
    subjectId = subRes.body.subject.id;

    const stuRes = await request(app)
      .post("/api/principal/students")
      .set("Cookie", principalCookie)
      .send({
        email: `stu.${suffix}@holycrescentschool.co.in`,
        password: "Password@123",
        admissionNumber: `ADM-${suffix}`,
        firstName: "Riya",
        lastName: "Patel",
      });
    expect(stuRes.status).toBe(201);
    studentId = stuRes.body.student.id;

    const tchRes = await request(app)
      .post("/api/principal/teachers")
      .set("Cookie", principalCookie)
      .send({
        email: `tch.${suffix}@holycrescentschool.co.in`,
        password: "Password@123",
        employeeCode: `EMP-${suffix}`,
        firstName: "Anil",
        lastName: "Rao",
      });
    expect(tchRes.status).toBe(201);
    teacherId = tchRes.body.teacher.id;

    // Enroll student & allocate teacher
    const enrollRes = await request(app)
      .post("/api/principal/enrollments")
      .set("Cookie", principalCookie)
      .send({ studentId, academicYearId, classId, sectionId, rollNumber: "1" });
    expect(enrollRes.status).toBe(201);

    const allocRes = await request(app)
      .post("/api/principal/teacher-assignments")
      .set("Cookie", principalCookie)
      .send({ teacherId, academicYearId, classId, sectionId, subjectId });
    expect(allocRes.status).toBe(201);

    // 2. Teacher & Student log in
    const tchLogin = await request(app).post("/api/auth/login").send({
      identifier: `tch.${suffix}@holycrescentschool.co.in`,
      password: "Password@123",
    });
    teacherCookie = (tchLogin.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!;

    const stuLogin = await request(app).post("/api/auth/login").send({
      identifier: `ADM-${suffix}`,
      password: "Password@123",
    });
    studentCookie = (stuLogin.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!;

    // 3. Teacher publishes an assignment
    const assignRes = await request(app)
      .post("/api/teacher/assignments")
      .set("Cookie", teacherCookie)
      .send({
        academicYearId,
        classId,
        sectionId,
        subjectId,
        title: "Newton Laws Homework",
        instructions: "Solve questions 1 to 5 in your notebook and upload photos.",
        type: "WRITTEN_HOMEWORK",
        status: "PUBLISHED",
        maxMarks: 25,
        dueDate: new Date(Date.now() + 86400000).toISOString(),
      });
    expect(assignRes.status).toBe(201);
    assignmentId = assignRes.body.assignment.id;

    // Student sees notification & assignment
    const stuNotif = await request(app)
      .get("/api/notifications")
      .set("Cookie", studentCookie);
    expect(stuNotif.status).toBe(200);
    expect(stuNotif.body.unreadCount).toBeGreaterThanOrEqual(1);

    // Student cannot request teacher upload URL
    const forbiddenPresign = await request(app)
      .post("/api/files/presign-upload")
      .set("Cookie", studentCookie)
      .send({
        fileName: "hack.pdf",
        mimeType: "application/pdf",
        fileSize: 1024,
        purpose: "ASSIGNMENT_REF",
      });
    expect(forbiddenPresign.status).toBe(403);

    // 4. Student submits assignment
    const submitRes = await request(app)
      .post(`/api/student/assignments/${assignmentId}/submit`)
      .set("Cookie", studentCookie)
      .send({
        studentNotes: "Completed all 5 questions.",
        files: [
          {
            fileName: "page1.jpg",
            mimeType: "image/jpeg",
            fileSize: 204800,
            objectKey: `submissions/test-${suffix}/page1.jpg`,
            pageOrder: 0,
          },
        ],
      });
    expect(submitRes.status).toBe(201);
    submissionId = submitRes.body.submission.id;

    // 5. Teacher requests resubmission, then student resubmits, then teacher grades
    const resubReq = await request(app)
      .post(`/api/teacher/submissions/${submissionId}/evaluate`)
      .set("Cookie", teacherCookie)
      .send({
        feedback: "Page 1 is blurry, please upload a clearer photo.",
        resubmissionRequested: true,
      });
    expect(resubReq.status).toBe(200);
    expect(resubReq.body.submission.status).toBe("RESUBMISSION_REQUESTED");

    const resubmitRes = await request(app)
      .post(`/api/student/assignments/${assignmentId}/submit`)
      .set("Cookie", studentCookie)
      .send({
        studentNotes: "Re-uploaded clearer photo.",
        files: [
          {
            fileName: "page1-clear.jpg",
            mimeType: "image/jpeg",
            fileSize: 307200,
            objectKey: `submissions/test-${suffix}/page1-clear.jpg`,
            pageOrder: 0,
          },
        ],
      });
    expect(resubmitRes.status).toBe(201);
    expect(resubmitRes.body.submission.attemptNumber).toBe(2);

    const evalRes = await request(app)
      .post(`/api/teacher/submissions/${submissionId}/evaluate`)
      .set("Cookie", teacherCookie)
      .send({
        marksObtained: 23,
        feedback: "Well written!",
        resubmissionRequested: false,
      });
    expect(evalRes.status).toBe(200);
    expect(evalRes.body.submission.status).toBe("EVALUATED");

    // 6. Principal reports & CSV export
    const reportRes = await request(app)
      .get("/api/principal/reports")
      .set("Cookie", principalCookie);
    expect(reportRes.status).toBe(200);

    const csvRes = await request(app)
      .get("/api/principal/reports/export")
      .set("Cookie", principalCookie);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers["content-type"]).toContain("text/csv");
  });
});
