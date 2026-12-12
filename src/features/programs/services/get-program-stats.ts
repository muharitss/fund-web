import "server-only";
import { DonationStatus, ProgramStatus } from "@prisma/client";
import { getPrayerAuthorName } from "@/features/programs/utils/program-metrics";
import { prisma } from "@/lib/db/prisma";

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

export interface OrganizerProgramDetailStats {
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
  startDate: Date;
  endDate: Date | null;
  collectedAmount: string;
  donorCount: number;
  fundraiserAttributedAmount: string;
  fundraiserAttributedCount: number;
  dailyDonations: DailyDonationBucket[];
  recentDonors: OrganizerProgramDonorItem[];
}

export interface ProgramStatsRepository {
  findOwnedProgram(
    organizerId: string,
    programId: string,
  ): Promise<{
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
    startDate: Date;
    endDate: Date | null;
  } | null>;
  listPaidDonationsForProgram(
    organizerId: string,
    programId: string,
  ): Promise<
    Array<{
      id: string;
      donorName: string;
      isAnonymous: boolean;
      amount: { toString(): string };
      paidAt: Date | null;
      createdAt: Date;
      hasFundraiserAttribution: boolean;
    }>
  >;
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
        startDate: true,
        endDate: true,
        category: { select: { name: true } },
      },
    });
    if (!program) return null;
    return {
      ...program,
      categoryName: program.category.name,
    };
  },
  listPaidDonationsForProgram: async (organizerId, programId) => {
    const rows = await prisma.donation.findMany({
      where: {
        programId,
        status: DonationStatus.PAID,
        program: { organizerId },
      },
      orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        donorName: true,
        isAnonymous: true,
        amount: true,
        paidAt: true,
        createdAt: true,
        fundraiserAttribution: { select: { id: true } },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      donorName: row.donorName,
      isAnonymous: row.isAnonymous,
      amount: row.amount,
      paidAt: row.paidAt,
      createdAt: row.createdAt,
      hasFundraiserAttribution: Boolean(row.fundraiserAttribution),
    }));
  },
};

function toJakartaDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function toJakartaShortLabel(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
  }).format(date);
}

function sumIntegerStrings(values: string[]): string {
  let total = 0n;
  for (const val of values) {
    const [intPart = "0"] = val.split(".");
    total += BigInt(intPart || "0");
  }
  return total.toString();
}

export async function getOrganizerProgramStats(
  organizerId: string,
  programId: string,
  deps: { repo?: ProgramStatsRepository; now?: () => Date } = {},
): Promise<OrganizerProgramDetailStats | null> {
  const repo = deps.repo ?? prismaRepo;
  const program = await repo.findOwnedProgram(organizerId, programId);
  if (!program) return null;

  const donations = await repo.listPaidDonationsForProgram(
    organizerId,
    program.id,
  );

  const now = (deps.now ?? (() => new Date()))();
  const buckets = new Map<string, DailyDonationBucket>();
  const orderedKeys: string[] = [];

  for (let offset = 29; offset >= 0; offset -= 1) {
    const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    const key = toJakartaDateKey(d);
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

  const allAmounts: string[] = [];
  const fundraiserAmounts: string[] = [];

  for (const donation of donations) {
    const amountStr = donation.amount.toString();
    allAmounts.push(amountStr);
    if (donation.hasFundraiserAttribution) {
      fundraiserAmounts.push(amountStr);
    }
    const eventDate = donation.paidAt ?? donation.createdAt;
    const bucket = buckets.get(toJakartaDateKey(eventDate));
    if (bucket) {
      bucket.amount += Number(amountStr);
      bucket.count += 1;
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
    collectedAmount: sumIntegerStrings(allAmounts),
    donorCount: donations.length,
    fundraiserAttributedAmount: sumIntegerStrings(fundraiserAmounts),
    fundraiserAttributedCount: fundraiserAmounts.length,
    dailyDonations: orderedKeys.map((key) => buckets.get(key)!),
    recentDonors: donations.slice(0, 20).map((donation) => ({
      id: donation.id,
      donorName: getPrayerAuthorName(donation.donorName, donation.isAnonymous),
      amount: donation.amount.toString(),
      createdAt: donation.paidAt ?? donation.createdAt,
    })),
  };
}
