import {
  OrganizerType,
  ProgramCategoryType,
  ProgramStatus,
  Role,
  VerificationStatus,
  type PrismaClient,
} from "@prisma/client";
import { hashPassword } from "@/lib/auth/password";

let counter = 1;
function nextSeq(): number {
  counter += 1;
  return counter;
}

export async function createTestUser(
  prisma: PrismaClient,
  overrides: Partial<{
    email: string;
    name: string;
    role: Role;
    password: string;
    isActive: boolean;
  }> = {},
) {
  const seq = nextSeq();
  const passwordHash = await hashPassword(overrides.password ?? "TestPass123!");
  return prisma.user.create({
    data: {
      email: overrides.email ?? `user${seq}@test.fundzakat.local`,
      name: overrides.name ?? `Pengguna Uji ${seq}`,
      role: overrides.role ?? Role.USER,
      passwordHash,
      isActive: overrides.isActive ?? true,
    },
  });
}

export async function createTestOrganizer(
  prisma: PrismaClient,
  userId: string,
  status: VerificationStatus = VerificationStatus.APPROVED,
) {
  const seq = nextSeq();
  return prisma.organizerProfile.create({
    data: {
      userId,
      type: OrganizerType.INSTITUTION,
      name: `Organizer Uji ${seq}`,
      description: "Deskripsi organizer uji untuk integration test terisolasi.",
      phone: "081200009999",
      address: "Jl. Uji Integrasi No. 10, Kota Test",
      verificationStatus: status,
      verifiedAt: status === VerificationStatus.APPROVED ? new Date() : null,
    },
  });
}

export async function createTestCategory(
  prisma: PrismaClient,
  type: ProgramCategoryType = ProgramCategoryType.SEDEKAH,
) {
  const slug = type.toLowerCase().replace("_", "-");
  return prisma.programCategory.upsert({
    where: { slug },
    update: {},
    create: { slug, name: type, type, sortOrder: 1 },
  });
}

export async function createTestProgram(
  prisma: PrismaClient,
  params: {
    categoryId: string;
    organizerId?: string;
    status?: ProgramStatus;
    targetAmount?: string;
    slug?: string;
  },
) {
  const seq = nextSeq();
  return prisma.program.create({
    data: {
      slug: params.slug ?? `program-uji-${seq}`,
      title: `Program Uji Integrasi ${seq}`,
      summary: "Ringkasan program uji integrasi minimal dua puluh karakter.",
      description: `<p>${"Deskripsi program uji integrasi untuk memverifikasi alur penuh database. ".repeat(3)}</p>`,
      coverImageUrl: "/images/seed/program-sedekah.svg",
      targetAmount: params.targetAmount ?? "10000000.00",
      status: params.status ?? ProgramStatus.ACTIVE,
      categoryId: params.categoryId,
      organizerId: params.organizerId ?? null,
      publishedAt: params.status === ProgramStatus.ACTIVE ? new Date() : null,
    },
  });
}

export async function createTestZakatConfig(
  prisma: PrismaClient,
  createdById?: string,
) {
  return prisma.zakatCalculationConfig.create({
    data: {
      isActive: true,
      goldPricePerGram: "1500000.00",
      nisabGoldGrams: "85.0000",
      nisabIncomeMonthly: "10625000.00",
      nisabMaal: "127500000.00",
      rateIncome: "0.02500",
      rateMaal: "0.02500",
      fitrahAmountPerPerson: "45000.00",
      fitrahRiceKgPerPerson: "2.500",
      hijriYear: 1447,
      sourceNote: "Konfigurasi Uji Integrasi",
      createdById: createdById ?? null,
    },
  });
}
