import { PrismaClient, RoleName } from "@prisma/client";
import argon2 from "argon2";
import "dotenv/config";

const prisma = new PrismaClient();

async function main() {
  const roles: Array<{ name: RoleName; description: string }> = [
    { name: "PRINCIPAL", description: "School Principal / System Administrator" },
    { name: "TEACHER", description: "Subject / Class Teacher" },
    { name: "STUDENT", description: "Enrolled Student" },
  ];

  for (const r of roles) {
    await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: r,
    });
  }

  const principalRole = await prisma.role.findUniqueOrThrow({
    where: { name: "PRINCIPAL" },
  });

  const email = (
    process.env.SEED_PRINCIPAL_EMAIL ?? "principal@holycrescentschool.co.in"
  )
    .trim()
    .toLowerCase();
  const password = process.env.SEED_PRINCIPAL_PASSWORD ?? "ChangeMe@2026!";
  const displayName =
    process.env.SEED_PRINCIPAL_NAME ?? "Principal, Holy Crescent English School";

  const existingPrincipal = await prisma.user.findUnique({ where: { email } });
  if (!existingPrincipal) {
    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });
    await prisma.user.create({
      data: {
        email,
        passwordHash,
        displayName,
        roleId: principalRole.id,
        isActive: true,
      },
    });
    console.log(`Seeded Principal account: ${email}`);
  } else {
    console.log(`Principal account already exists: ${email}`);
  }

  // Ensure a default current Academic Year exists if none is present
  const existingYear = await prisma.academicYear.findFirst();
  if (!existingYear) {
    await prisma.academicYear.create({
      data: {
        name: "2026-2027",
        startDate: new Date("2026-06-01T00:00:00.000Z"),
        endDate: new Date("2027-04-30T23:59:59.000Z"),
        isCurrent: true,
      },
    });
    console.log("Seeded default Academic Year: 2026-2027");
  }
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
