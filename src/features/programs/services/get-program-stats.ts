import "server-only";
import { DonationStatus, ProgramStatus } from "@prisma/client";
import { getPrayerAuthorName } from "@/features/programs/utils/program-metrics";
import { prisma } from "@/lib/db/prisma";
import { formatJakartaDateInput } from "@/lib/utils/format";

export interface DailyDonationBucket {
  dateKey: string;
  label: string;
  amount: number;
  count: number;
}

export interface OrganizerProgramDonorItem {
  id: string;
  donorName: string;
  amount: string;
  createdAt: Date;
}

export interface OwnedProgramRecord {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  coverImageUrl: string;
  categoryId: string;
  categoryName: string;
  status: ProgramStatus;
  rejectionReason: string | null;
  supportingDocUrl: string | null;
  targetAmount: { toString(): string };
  collectedAmount: { toString(): string };
  donorCount: number;
  startDate: Date;
  endDate: Date | null;
  packages?: Array<{
    id: string;
    title: string;
    description: string | null;
    unitLabel: string;
    unitAmount: { toString(): string };
    sortOrder: number;
    isActive: boolean;
  }>;
}

export interface OrganizerProgramPackageItem {
  id: string;
  title: string;
  description: string;
  unitLabel: string;
  unitAmount: number;
  sortOrder: number;
  isActive: boolean;
}

export interface OrganizerProgramEditData {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  coverImageUrl: string;
  categoryId: string;
  categoryName: string;
  status: ProgramStatus;
  rejectionReason: string | null;
  supportingDocUrl: string | null;
  targetAmount: string;
  collectedAmount: string;
  donorCount: number;
  startDate: Date;
  endDate: Date | null;
  packages: OrganizerProgramPackageItem[];
}

export interface OrganizerProgramDetailStats extends OrganizerProgramEditData {
  fundraiserAttributedAmount: string;
  fundraiserAttributedCount: number;
  dailyDonations: DailyDonationBucket[];
  recentDonors: OrganizerProgramDonorItem[];
}

export interface ProgramStatsRepository {
  findOwnedProgram(
    organizerId: string,
    programId: string,
  ): Promise<OwnedProgramRecord | null>;
  aggregateFundraiserPaid(
    organizerId: string,
    programId: string,
  ): Promise<{ amount: string; count: number }>;
  listRecentPaidDonations(
    organizerId: string,
    programId: string,
    take: number,
  ): Promise<
    Array<{
      id: string;
      donorName: string;
      isAnonymous: boolean;
      amount: { toString(): string };
      paidAt: Date | null;
      createdAt: Date;
    }>
  >;
  listPaidDonationsSince(
    organizerId: string,
    programId: string,
    since: Date,
  ): Promise<
    Array<{
      amount: { toString(): string };
      paidAt: Date | null;
      createdAt: Date;
    }>
  >;
  aggregateDailyPaidSince?(
    organizerId: string,
    programId: string,
    since: Date,
  ): Promise<Array<{ dateKey: string; amount: string; count: number }>>;
}

const prismaRepo: ProgramStatsRepository = {
  findOwnedProgram: async (organizerId, programId) => {
    const program = await prisma.program.findFirst({
      where: { id: programId, organizerId },
      select: {
        id: true,
        slug: true,
        title: true,
        summary: true,
        description: true,
        coverImageUrl: true,
        categoryId: true,
        status: true,
        rejectionReason: true,
        supportingDocUrl: true,
        targetAmount: true,
        collectedAmount: true,
        donorCount: true,
        startDate: true,
        endDate: true,
        category: { select: { name: true } },
        packages: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          select: {
            id: true,
            title: true,
            description: true,
            unitLabel: true,
            unitAmount: true,
            sortOrder: true,
            isActive: true,
          },
        },
      },
    });
    if (!program) return null;
    return {
      ...program,
      categoryName: program.category.name,
    };
  },
  aggregateFundraiserPaid: async (organizerId, programId) => {
    const agg = await prisma.donation.aggregate({
      where: {
        programId,
        status: DonationStatus.PAID,
        program: { organizerId },
        fundraiserAttribution: { isNot: null },
      },
      _sum: { amount: true },
      _count: { _all: true },
    });
    return {
      amount: agg._sum.amount?.toString() ?? "0",
      count: agg._count._all,
    };
  },
  listRecentPaidDonations: (organizerId, programId, take) =>
    prisma.donation.findMany({
      where: {
        programId,
        status: DonationStatus.PAID,
        program: { organizerId },
      },
      orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
      take,
      select: {
        id: true,
        donorName: true,
        isAnonymous: true,
        amount: true,
        paidAt: true,
        createdAt: true,
      },
    }),
  listPaidDonationsSince: (organizerId, programId, since) =>
    prisma.donation.findMany({
      where: {
        programId,
        status: DonationStatus.PAID,
        program: { organizerId },
        OR: [
          { paidAt: { gte: since } },
          { paidAt: null, createdAt: { gte: since } },
        ],
      },
      select: {
        amount: true,
        paidAt: true,
        createdAt: true,
      },
    }),
  aggregateDailyPaidSince: async (organizerId, programId, since) => {
    const rows = await prisma.$queryRaw<
      Array<{ date_key: string; total_amount: unknown; tx_count: bigint | number }>
    >`
      SELECT
        to_char(timezone('Asia/Jakarta', COALESCE(d.paid_at, d.created_at)), 'YYYY-MM-DD') AS date_key,
        COALESCE(SUM(d.amount), 0) AS total_amount,
        COUNT(*) AS tx_count
      FROM "donations" d
      INNER JOIN "programs" p ON p.id = d.program_id
      WHERE d.program_id = ${programId}
        AND p.organizer_id = ${organizerId}
        AND d.status = 'PAID'::"DonationStatus"
        AND COALESCE(d.paid_at, d.created_at) >= ${since}
      GROUP BY 1
    `;
    return rows.map((r) => ({
      dateKey: r.date_key,
      amount: String(r.total_amount ?? "0"),
      count: Number(r.tx_count ?? 0),
    }));
  },
};

function toJakartaShortLabel(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
  }).format(date);
}

export async function getOwnedProgramForEdit(
  organizerId: string,
  programId: string,
  deps: { repo?: Pick<ProgramStatsRepository, "findOwnedProgram"> } = {},
): Promise<OrganizerProgramEditData | null> {
  const repo = deps.repo ?? prismaRepo;
  const program = await repo.findOwnedProgram(organizerId, programId);
  if (!program) return null;

  return {
    id: program.id,
    slug: program.slug,
    title: program.title,
    summary: program.summary,
    description: program.description,
    coverImageUrl: program.coverImageUrl,
    categoryId: program.categoryId,
    categoryName: program.categoryName,
    status: program.status,
    rejectionReason: program.rejectionReason,
    supportingDocUrl: program.supportingDocUrl,
    targetAmount: program.targetAmount.toString(),
    collectedAmount: program.collectedAmount.toString(),
    donorCount: program.donorCount,
    startDate: program.startDate,
    endDate: program.endDate,
    packages: mapProgramPackages(program.packages),
  };
}

function mapProgramPackages(
  packages?: OwnedProgramRecord["packages"],
): OrganizerProgramPackageItem[] {
  return (packages ?? []).map((pkg) => ({
    id: pkg.id,
    title: pkg.title,
    description: pkg.description ?? "",
    unitLabel: pkg.unitLabel,
    unitAmount: Number(pkg.unitAmount.toString()),
    sortOrder: pkg.sortOrder,
    isActive: pkg.isActive,
  }));
}

export async function getOrganizerProgramStats(
  organizerId: string,
  programId: string,
  deps: { repo?: ProgramStatsRepository; now?: () => Date } = {},
): Promise<OrganizerProgramDetailStats | null> {
  const repo = deps.repo ?? prismaRepo;
  const program = await repo.findOwnedProgram(organizerId, programId);
  if (!program) return null;

  const now = (deps.now ?? (() => new Date()))();
  const since = new Date(now.getTime() - 31 * 24 * 60 * 60 * 1000);

  const [fundraiserAgg, recentDonations, dailyRows] = await Promise.all([
    repo.aggregateFundraiserPaid(organizerId, program.id),
    repo.listRecentPaidDonations(organizerId, program.id, 20),
    repo.aggregateDailyPaidSince
      ? repo.aggregateDailyPaidSince(organizerId, program.id, since)
      : repo
          .listPaidDonationsSince(organizerId, program.id, since)
          .then((list) =>
            list.map((donation) => ({
              dateKey: formatJakartaDateInput(
                donation.paidAt ?? donation.createdAt,
              ),
              amount: donation.amount.toString(),
              count: 1,
            })),
          ),
  ]);

  const buckets = new Map<string, DailyDonationBucket>();
  const orderedKeys: string[] = [];

  for (let offset = 29; offset >= 0; offset -= 1) {
    const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    const key = formatJakartaDateInput(d);
    if (!buckets.has(key)) {
      orderedKeys.push(key);
      buckets.set(key, {
        dateKey: key,
        label: toJakartaShortLabel(d),
        amount: 0,
        count: 0,
      });
    }
  }

  for (const row of dailyRows) {
    const bucket = buckets.get(row.dateKey);
    if (bucket) {
      bucket.amount += Number(row.amount);
      bucket.count += row.count;
    }
  }

  return {
    id: program.id,
    slug: program.slug,
    title: program.title,
    summary: program.summary,
    description: program.description,
    coverImageUrl: program.coverImageUrl,
    categoryId: program.categoryId,
    categoryName: program.categoryName,
    status: program.status,
    rejectionReason: program.rejectionReason,
    supportingDocUrl: program.supportingDocUrl,
    targetAmount: program.targetAmount.toString(),
    startDate: program.startDate,
    endDate: program.endDate,
    packages: mapProgramPackages(program.packages),
    collectedAmount: program.collectedAmount.toString(),
    donorCount: program.donorCount,
    fundraiserAttributedAmount: fundraiserAgg.amount,
    fundraiserAttributedCount: fundraiserAgg.count,
    dailyDonations: orderedKeys.map((key) => buckets.get(key)!),
    recentDonors: recentDonations.map((donation) => ({
      id: donation.id,
      donorName: getPrayerAuthorName(donation.donorName, donation.isAnonymous),
      amount: donation.amount.toString(),
      createdAt: donation.paidAt ?? donation.createdAt,
    })),
  };
}
