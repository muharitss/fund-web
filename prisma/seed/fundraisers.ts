import { FundraiserApplicationStatus, type PrismaClient } from "@prisma/client";
import { daysAgo } from "./helpers";
import type { SeededProgramRef } from "./programs";
import type { SeededUsersResult } from "./users";

export interface SeededReferralRef {
  id: string;
  code: string;
  programId: string;
  programKey: string;
  fundraiserUserId: string;
}

export async function seedFundraisers(
  prisma: PrismaClient,
  anchor: Date,
  users: SeededUsersResult,
  programs: Record<string, SeededProgramRef>,
): Promise<Record<string, SeededReferralRef>> {
  const applications = [
    {
      id: "demo_fapp_1",
      userId: users.usersByKey.fundraiser1!.id,
      motivation:
        "Ingin membantu menyebarkan informasi program pendidikan dan Al-Qur'an di lingkungan komunitas sekitar.",
      socialMediaUrl: "https://example.com/demo-fr-1",
      status: FundraiserApplicationStatus.APPROVED,
      reviewedById: users.adminId,
      reviewedAt: daysAgo(anchor, 55),
      rejectionReason: null,
    },
    {
      id: "demo_fapp_2",
      userId: users.usersByKey.fundraiser2!.id,
      motivation:
        "Aktif di kegiatan sosial kampus dan ingin mengajak rekan berpartisipasi pada program sedekah pangan.",
      socialMediaUrl: "https://example.com/demo-fr-2",
      status: FundraiserApplicationStatus.APPROVED,
      reviewedById: users.adminId,
      reviewedAt: daysAgo(anchor, 50),
      rejectionReason: null,
    },
    {
      id: "demo_fapp_3",
      userId: users.usersByKey.fundraiser3!.id,
      motivation:
        "Ingin mendukung kampanye wakaf fasilitas air bersih bagi warga melalui jejaring keluarga.",
      socialMediaUrl: "https://example.com/demo-fr-3",
      status: FundraiserApplicationStatus.APPROVED,
      reviewedById: users.adminId,
      reviewedAt: daysAgo(anchor, 45),
      rejectionReason: null,
    },
    {
      id: "demo_fapp_4",
      userId: users.usersByKey.donatur4!.id,
      motivation:
        "Pengajuan contoh berstatus PENDING untuk menguji antrean persetujuan fundraiser di admin.",
      socialMediaUrl: "https://example.com/demo-fr-pending",
      status: FundraiserApplicationStatus.PENDING,
      reviewedById: null,
      reviewedAt: null,
      rejectionReason: null,
    },
    {
      id: "demo_fapp_5",
      userId: users.usersByKey.donatur5!.id,
      motivation:
        "Pengajuan contoh berstatus REJECTED untuk menguji tampilan riwayat penolakan fundraiser.",
      socialMediaUrl: null,
      status: FundraiserApplicationStatus.REJECTED,
      reviewedById: users.adminId,
      reviewedAt: daysAgo(anchor, 20),
      rejectionReason:
        "Contoh alasan penolakan: deskripsi rencana sosialisasi masih terlalu singkat.",
    },
  ];

  for (const app of applications) {
    await prisma.fundraiserApplication.upsert({
      where: { id: app.id },
      update: {
        motivation: app.motivation,
        socialMediaUrl: app.socialMediaUrl,
        status: app.status,
        reviewedById: app.reviewedById,
        reviewedAt: app.reviewedAt,
        rejectionReason: app.rejectionReason,
      },
      create: app,
    });
  }

  const referralSpecs: Array<{
    key: string;
    fundraiserKey: string;
    programKey: string;
    code: string;
    clickCount: number;
  }> = [
    {
      key: "ref_1",
      fundraiserKey: "fundraiser1",
      programKey: "alquran_1",
      code: "DEMOFR01-ALQ1",
      clickCount: 42,
    },
    {
      key: "ref_2",
      fundraiserKey: "fundraiser1",
      programKey: "sedekah_1",
      code: "DEMOFR01-SED1",
      clickCount: 28,
    },
    {
      key: "ref_3",
      fundraiserKey: "fundraiser2",
      programKey: "sedekah_1",
      code: "DEMOFR02-SED1",
      clickCount: 35,
    },
    {
      key: "ref_4",
      fundraiserKey: "fundraiser2",
      programKey: "wakaf_1",
      code: "DEMOFR02-WAK1",
      clickCount: 31,
    },
    {
      key: "ref_5",
      fundraiserKey: "fundraiser3",
      programKey: "wakaf_1",
      code: "DEMOFR03-WAK1",
      clickCount: 19,
    },
    {
      key: "ref_6",
      fundraiserKey: "fundraiser3",
      programKey: "alquran_1",
      code: "DEMOFR03-ALQ1",
      clickCount: 14,
    },
  ];

  const referralsByKey: Record<string, SeededReferralRef> = {};
  for (const spec of referralSpecs) {
    const fundraiser = users.fundraisersByKey[spec.fundraiserKey]!;
    const program = programs[spec.programKey]!;
    const saved = await prisma.fundraiserReferral.upsert({
      where: {
        fundraiserId_programId: {
          fundraiserId: fundraiser.id,
          programId: program.id,
        },
      },
      update: {
        code: spec.code,
        clickCount: spec.clickCount,
      },
      create: {
        fundraiserId: fundraiser.id,
        programId: program.id,
        code: spec.code,
        clickCount: spec.clickCount,
      },
      select: { id: true, code: true, programId: true },
    });

    referralsByKey[spec.key] = {
      id: saved.id,
      code: saved.code,
      programId: saved.programId,
      programKey: spec.programKey,
      fundraiserUserId: fundraiser.userId,
    };
  }

  return referralsByKey;
}
