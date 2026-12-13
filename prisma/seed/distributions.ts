import {
  DistributionReportStatus,
  FundType,
  type PrismaClient,
} from "@prisma/client";
import { daysAgo } from "./helpers";
import type { SeededProgramRef } from "./programs";
import type { SeededUsersResult } from "./users";

export interface DemoDistributionSpec {
  id: string;
  programKey: string;
  withdrawalId: string;
  amount: string;
  distributedDaysAgo: number;
  recipientDescription: string;
  description: string;
}

export const DEMO_DISTRIBUTIONS: DemoDistributionSpec[] = [
  {
    id: "demo_dist_1",
    programKey: "alquran_1",
    withdrawalId: "demo_wd_1",
    amount: "1800000.00",
    distributedDaysAgo: 26,
    recipientDescription: "3 rumah baca anak di kawasan pesisir (fiktif/demo)",
    description:
      "[DEMO] Pengadaan dan pengiriman 150 mushaf belajar beserta rak kayu tahap awal.",
  },
  {
    id: "demo_dist_2",
    programKey: "alquran_1",
    withdrawalId: "demo_wd_1",
    amount: "1200000.00",
    distributedDaysAgo: 18,
    recipientDescription: "2 taman belajar sore komunitas pesisir (fiktif/demo)",
    description:
      "[DEMO] Pengadaan meja lipat belajar dan paket mushaf tahap kedua.",
  },
  {
    id: "demo_dist_3",
    programKey: "sedekah_1",
    withdrawalId: "demo_wd_4",
    amount: "2000000.00",
    distributedDaysAgo: 24,
    recipientDescription: "40 keluarga rentan terdata di wilayah binaan contoh",
    description:
      "[DEMO] Penyaluran 40 paket bahan pangan pokok gelombang pertama.",
  },
  {
    id: "demo_dist_4",
    programKey: "sedekah_1",
    withdrawalId: "demo_wd_4",
    amount: "1500000.00",
    distributedDaysAgo: 15,
    recipientDescription: "30 keluarga lansia dan pekerja harian contoh",
    description:
      "[DEMO] Penyaluran 30 paket bahan pangan pokok gelombang kedua.",
  },
  {
    id: "demo_dist_5",
    programKey: "sedekah_1",
    withdrawalId: "demo_wd_4",
    amount: "500000.00",
    distributedDaysAgo: 6,
    recipientDescription: "10 keluarga prasejahtera tambahan (fiktif/demo)",
    description:
      "[DEMO] Penyaluran susulan paket pangan pokok (disiapkan untuk laporan draft).",
  },
  {
    id: "demo_dist_6",
    programKey: "wakaf_1",
    withdrawalId: "demo_wd_6",
    amount: "2500000.00",
    distributedDaysAgo: 22,
    recipientDescription: "Warga dan jamaah fasilitas umum desa contoh",
    description:
      "[DEMO] Pembelian pipa, pompa air, dan material pengeboran titik air bersih.",
  },
  {
    id: "demo_dist_7",
    programKey: "wakaf_1",
    withdrawalId: "demo_wd_6",
    amount: "1500000.00",
    distributedDaysAgo: 14,
    recipientDescription: "Pengelola sarana wudhu fasilitas umum contoh",
    description:
      "[DEMO] Instalasi tangki penampungan air dan kran tempat wudhu.",
  },
  {
    id: "demo_dist_8",
    programKey: "wakaf_1",
    withdrawalId: "demo_wd_6",
    amount: "500000.00",
    distributedDaysAgo: 8,
    recipientDescription: "Tim pemeliharaan fasilitas air bersih desa contoh",
    description:
      "[DEMO] Penyelesaian saluran drainase dan uji kualitas aliran air bersih.",
  },
];

export interface DemoDistributionReportSpec {
  id: string;
  programKey: string;
  title: string;
  summary: string;
  periodStartDaysAgo: number;
  periodEndDaysAgo: number;
  status: DistributionReportStatus;
  publishedDaysAgo: number | null;
  distributionIds: string[];
}

export const DEMO_DISTRIBUTION_REPORTS: DemoDistributionReportSpec[] = [
  {
    id: "demo_drep_1",
    programKey: "alquran_1",
    title: "[DEMO] Laporan Penyaluran Mushaf Belajar Tahap 1",
    summary:
      "Ringkasan contoh penyaluran pengadaan 150 mushaf belajar dan rak penyimpanan untuk rumah baca pesisir.",
    periodStartDaysAgo: 32,
    periodEndDaysAgo: 24,
    status: DistributionReportStatus.PUBLISHED,
    publishedDaysAgo: 23,
    distributionIds: ["demo_dist_1"],
  },
  {
    id: "demo_drep_2",
    programKey: "alquran_1",
    title: "[DEMO] Laporan Penyaluran Perlengkapan Belajar Tahap 2",
    summary:
      "Ringkasan contoh penyaluran meja lipat belajar dan mushaf lanjutan ke dua taman belajar sore.",
    periodStartDaysAgo: 22,
    periodEndDaysAgo: 15,
    status: DistributionReportStatus.PUBLISHED,
    publishedDaysAgo: 14,
    distributionIds: ["demo_dist_2"],
  },
  {
    id: "demo_drep_3",
    programKey: "sedekah_1",
    title: "[DEMO] Laporan Penyaluran Paket Pangan Gelombang 1 & 2",
    summary:
      "Ringkasan contoh penyaluran total 70 paket pangan pokok bagi keluarga rentan dan lansia.",
    periodStartDaysAgo: 28,
    periodEndDaysAgo: 12,
    status: DistributionReportStatus.PUBLISHED,
    publishedDaysAgo: 11,
    distributionIds: ["demo_dist_3", "demo_dist_4"],
  },
  {
    id: "demo_drep_4",
    programKey: "sedekah_1",
    title: "[DEMO DRAFT] Rancangan Laporan Penyaluran Paket Pangan Susulan",
    summary:
      "Contoh laporan penyaluran berstatus DRAFT yang tidak boleh tampil pada halaman detail program publik.",
    periodStartDaysAgo: 10,
    periodEndDaysAgo: 3,
    status: DistributionReportStatus.DRAFT,
    publishedDaysAgo: null,
    distributionIds: ["demo_dist_5"],
  },
  {
    id: "demo_drep_5",
    programKey: "wakaf_1",
    title: "[DEMO] Laporan Penyaluran Pengeboran Sumber Air Bersih",
    summary:
      "Ringkasan contoh penyaluran dana untuk material pengeboran dan pompa air fasilitas umum.",
    periodStartDaysAgo: 25,
    periodEndDaysAgo: 19,
    status: DistributionReportStatus.PUBLISHED,
    publishedDaysAgo: 18,
    distributionIds: ["demo_dist_6"],
  },
  {
    id: "demo_drep_6",
    programKey: "wakaf_1",
    title: "[DEMO] Laporan Penyelesaian Instalasi Tangki & Tempat Wudhu",
    summary:
      "Ringkasan contoh penyaluran instalasi tangki air, kran wudhu, dan saluran drainase.",
    periodStartDaysAgo: 16,
    periodEndDaysAgo: 5,
    status: DistributionReportStatus.PUBLISHED,
    publishedDaysAgo: 4,
    distributionIds: ["demo_dist_7", "demo_dist_8"],
  },
];

export async function seedDistributionsAndReports(
  prisma: PrismaClient,
  anchor: Date,
  users: SeededUsersResult,
  programs: Record<string, SeededProgramRef>,
  withdrawals: Record<string, { id: string; programId: string; amount: string }>,
): Promise<void> {
  const distAmountById = new Map<string, bigint>();

  for (const spec of DEMO_DISTRIBUTIONS) {
    const program = programs[spec.programKey]!;
    const wd = withdrawals[spec.withdrawalId]!;
    const distributedAt = daysAgo(anchor, spec.distributedDaysAgo);

    await prisma.distribution.upsert({
      where: { id: spec.id },
      update: {
        programId: program.id,
        withdrawalId: wd.id,
        amount: spec.amount,
        distributedAt,
        recipientDescription: spec.recipientDescription,
        description: spec.description,
        fundType: FundType.DONATION,
        isDemo: true,
      },
      create: {
        id: spec.id,
        programId: program.id,
        withdrawalId: wd.id,
        amount: spec.amount,
        distributedAt,
        recipientDescription: spec.recipientDescription,
        description: spec.description,
        fundType: FundType.DONATION,
        createdById: users.adminId,
        isDemo: true,
      },
    });

    distAmountById.set(spec.id, BigInt(Math.round(Number(spec.amount) * 100)));
  }

  for (const spec of DEMO_DISTRIBUTION_REPORTS) {
    const program = programs[spec.programKey]!;
    const periodStart = daysAgo(anchor, spec.periodStartDaysAgo);
    const periodEnd = daysAgo(anchor, spec.periodEndDaysAgo);
    const publishedAt =
      spec.publishedDaysAgo !== null
        ? daysAgo(anchor, spec.publishedDaysAgo)
        : null;

    let totalCents = 0n;
    for (const distId of spec.distributionIds) {
      totalCents += distAmountById.get(distId) ?? 0n;
    }
    const totalDistributed = `${(totalCents / 100n).toString()}.${String(totalCents % 100n).padStart(2, "0")}`;

    await prisma.$transaction(async (tx) => {
      await tx.distributionReport.upsert({
        where: { id: spec.id },
        update: {
          programId: program.id,
          title: spec.title,
          summary: spec.summary,
          periodStart,
          periodEnd,
          totalDistributed,
          status: spec.status,
          publishedAt,
          attachmentUrls: [],
          isDemo: true,
        },
        create: {
          id: spec.id,
          programId: program.id,
          title: spec.title,
          summary: spec.summary,
          periodStart,
          periodEnd,
          totalDistributed,
          status: spec.status,
          publishedAt,
          attachmentUrls: [],
          createdById: users.adminId,
          isDemo: true,
        },
      });

      await tx.distributionReportItem.deleteMany({
        where: { reportId: spec.id },
      });
      await tx.distributionReportItem.createMany({
        data: spec.distributionIds.map((distributionId) => ({
          reportId: spec.id,
          distributionId,
        })),
      });
    });
  }
}
