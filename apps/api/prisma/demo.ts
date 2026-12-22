import "dotenv/config";
import { PrismaClient, RoleName } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();
const day = 86400000;
const now = Date.now();
const offset = (days: number) => new Date(now + days * day);
const names = "Anya Mira Rohan Zoya Kiran Arjun Isha Tara Dev Neha".split(" ");
function item<T>(items: readonly T[], index: number): T {
  const value = items[index];
  if (value === undefined) throw new Error("Missing demo fixture at position " + index);
  return value;
}
const topics: [string, string, string][] = [
  ["Mathematics", "Equivalent fractions", "Solve five fraction pairs and show each step."],
  ["English", "A letter to my future self", "Write a personal letter in 150 words."],
  ["Science", "The water cycle", "Draw and label evaporation, condensation and precipitation."],
  ["History", "A local monument", "Describe a monument and explain its historical importance."],
  ["Geography", "River systems", "Label five rivers on an outline map of India."],
  ["Art", "Patterns in nature", "Sketch three examples of symmetry in leaves."],
];

async function seed() {
  const password = process.env.DEMO_PASSWORD;
  if (process.env.DEMO_ONLY !== "yes" || !password || password.length < 12)
    throw Error("Set DEMO_ONLY=yes and a private DEMO_PASSWORD of at least 12 characters.");
  const passwordHash = await argon2.hash(password);
  await prisma.$transaction(
    async (db) => {
      if ((await db.role.count()) || (await db.academicYear.count()) || (await db.subject.count()))
        throw Error("Use an empty dedicated demo database.");
      for (const name of Object.values(RoleName)) await db.role.create({ data: { name } });
      const account = (name: RoleName, login: string, displayName: string) => ({
        email: login + "@demo.example",
        displayName,
        passwordHash,
        role: { connect: { name } },
      });
      await db.user.create({ data: account("PRINCIPAL", "principal", "Nadia Sen") });
      const year = await db.academicYear.create({
        data: {
          name: "Demo " + new Date().getFullYear(),
          startDate: offset(-120),
          endDate: offset(245),
          isCurrent: true,
        },
      });
      const teachers = [];
      for (const [i, firstName] of ["Reva", "Kabir", "Meera", "Samir", "Leena"].entries()) {
        teachers.push(
          await db.teacherProfile.create({
            data: {
              employeeCode: "DT" + (i + 1),
              firstName,
              lastName: "Rao",
              user: { create: account("TEACHER", "teacher" + (i + 1), firstName + " Rao") },
            },
          }),
        );
      }
      const subjects = [];
      for (const [i, [name]] of topics.entries())
        subjects.push(await db.subject.create({ data: { name, code: "DS" + i } }));
      for (let c = 0; c < 3; c++) {
        const gradeNumber = 6 + c;
        const group = await db.class.create({
          data: { academicYearId: year.id, name: "Class " + gradeNumber, gradeNumber },
        });
        const section = await db.section.create({
          data: { classId: group.id, name: "A", classTeacherId: item(teachers, c).id },
        });
        const scope = { academicYearId: year.id, classId: group.id, sectionId: section.id };
        const students = [];
        for (const [i, firstName] of names.entries()) {
          const n = c * 10 + i + 1,
            lastName = item(["Das", "Roy", "Ali"], c);
          const student = await db.studentProfile.create({
            data: {
              admissionNumber: "DEMO" + n,
              firstName,
              lastName,
              user: { create: account("STUDENT", "student" + n, firstName + " " + lastName) },
            },
          });
          students.push(student);
          await db.studentEnrollment.create({
            data: { ...scope, studentId: student.id, rollNumber: String(i + 1) },
          });
        }
        for (let i = 0; i < 5; i++) {
          const k = (i + c) % 6,
            teacherId = item(teachers, i).id;
          const allocation = { ...scope, teacherId, subjectId: item(subjects, k).id };
          await db.teacherAssignment.create({ data: allocation });
          const dueDate = offset(item([-2, 1, 3, 5, 7], i));
          const published = i !== 4;
          const a = await db.assignment.create({
            data: {
              ...allocation,
              title: item(topics, k)[1],
              instructions: item(topics, k)[2],
              createdAt: offset(-10 + i),
              publishedAt: published ? offset(-10 + i) : null,
              status: published ? "PUBLISHED" : c === 2 ? "ARCHIVED" : "DRAFT",
              dueDate,
              maxMarks: 20,
            },
          });
          if (!published) continue;
          for (let j = 0; j < (i === 1 && c < 2 ? 5 : 4); j++) {
            const submittedAt = offset(-((j + i + c) % 7) - 0.01);
            const isLate = submittedAt > dueDate;
            await db.submission.create({
              data: {
                assignmentId: a.id,
                studentId: item(students, j).id,
                submittedAt,
                createdAt: submittedAt,
                isLate,
                studentNotes: "Practice response for " + a.title + ". I checked my work twice.",
                status: j === 0 ? "EVALUATED" : isLate ? "LATE" : "SUBMITTED",
                ...(j === 0
                  ? {
                      evaluation: {
                        create: {
                          evaluatorId: teacherId,
                          marksObtained: 17,
                          feedback: "Good work. Include one more example next time.",
                        },
                      },
                    }
                  : {}),
              },
            });
          }
        }
      }
    },
    { timeout: 120000 },
  );
}
seed().finally(() => prisma.$disconnect());
