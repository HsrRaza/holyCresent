import { describe, expect, it, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../app";
import { prisma } from "../lib/prisma";

const app = createApp();

describe("Phase 1: Auth, RBAC, and Principal User Management", () => {
  const principalEmail =
    process.env.SEED_PRINCIPAL_EMAIL ?? "principal@holycrescentschool.co.in";
  const principalPassword =
    process.env.SEED_PRINCIPAL_PASSWORD ?? "ChangeMe@2026!";

  let principalCookie = "";
  let createdStudentId = "";
  let createdTeacherId = "";
  const testSuffix = Date.now();
  const studentEmail = `student.${testSuffix}@holycrescentschool.co.in`;
  const studentAdm = `HCES-TEST-${testSuffix}`;
  const teacherEmail = `teacher.${testSuffix}@holycrescentschool.co.in`;
  const teacherCode = `TCH-TEST-${testSuffix}`;

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    if (createdStudentId) {
      const s = await prisma.studentProfile.findUnique({
        where: { id: createdStudentId },
      });
      if (s) {
        await prisma.user.delete({ where: { id: s.userId } }).catch(() => {});
      }
    }
    if (createdTeacherId) {
      const t = await prisma.teacherProfile.findUnique({
        where: { id: createdTeacherId },
      });
      if (t) {
        await prisma.user.delete({ where: { id: t.userId } }).catch(() => {});
      }
    }
    await prisma.$disconnect();
  });

  it("GET /api/health returns connected database", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.database).toBe("connected");
  });

  it("rejects unauthenticated access to /api/auth/me and /api/principal/students", async () => {
    const meRes = await request(app).get("/api/auth/me");
    expect(meRes.status).toBe(401);

    const studentsRes = await request(app).get("/api/principal/students");
    expect(studentsRes.status).toBe(401);
  });

  it("allows Principal login with HTTP-only session cookie", async () => {
    const res = await request(app).post("/api/auth/login").send({
      identifier: principalEmail,
      password: principalPassword,
    });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe("PRINCIPAL");

    const setCookie = res.headers["set-cookie"] as unknown as string[] | undefined;
    expect(setCookie).toBeDefined();
    expect(setCookie![0]).toContain("HttpOnly");
    principalCookie = setCookie![0]!.split(";")[0]!;

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", principalCookie);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe(principalEmail);
  });

  it("allows Principal to create student and teacher, and enforces RBAC", async () => {
    const createStudent = await request(app)
      .post("/api/principal/students")
      .set("Cookie", principalCookie)
      .send({
        email: studentEmail,
        password: "StudentPass@123",
        admissionNumber: studentAdm,
        firstName: "Aarav",
        lastName: "Kumar",
      });
    expect(createStudent.status).toBe(201);
    createdStudentId = createStudent.body.student.id;

    const createTeacher = await request(app)
      .post("/api/principal/teachers")
      .set("Cookie", principalCookie)
      .send({
        email: teacherEmail,
        password: "TeacherPass@123",
        employeeCode: teacherCode,
        firstName: "Meena",
        lastName: "Sharma",
        specialization: "Mathematics",
      });
    expect(createTeacher.status).toBe(201);
    createdTeacherId = createTeacher.body.teacher.id;

    // Student logs in via admissionNumber
    const studentLogin = await request(app).post("/api/auth/login").send({
      identifier: studentAdm,
      password: "StudentPass@123",
    });
    expect(studentLogin.status).toBe(200);
    expect(studentLogin.body.user.role).toBe("STUDENT");
    const studentCookie = (studentLogin.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!;

    // Student must be blocked from Principal routes (403)
    const forbiddenRes = await request(app)
      .get("/api/principal/students")
      .set("Cookie", studentCookie);
    expect(forbiddenRes.status).toBe(403);

    // Deactivate student -> session revoked and login blocked
    const deactivateRes = await request(app)
      .patch(`/api/principal/students/${createdStudentId}`)
      .set("Cookie", principalCookie)
      .send({ isActive: false });
    expect(deactivateRes.status).toBe(200);

    const revokedMe = await request(app)
      .get("/api/auth/me")
      .set("Cookie", studentCookie);
    expect(revokedMe.status).toBe(401);

    const blockedLogin = await request(app).post("/api/auth/login").send({
      identifier: studentEmail,
      password: "StudentPass@123",
    });
    expect(blockedLogin.status).toBe(403);
  });
});
