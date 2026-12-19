import "server-only";
import { DonationStatus, Prisma, ProgramStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export const ADMIN_ORGANIZER_FILTER_LIMIT = 100;

export async function listAdminPrograms(params: {
  q?: string;
  status?: ProgramStatus;
  categoryId?: string;
  organizerId?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const where: Prisma.ProgramWhereInput = {};

  if (params.status) where.status = params.status;
  if (params.categoryId) where.categoryId = params.categoryId;
  if (params.organizerId) where.organizerId = params.organizerId;
  if (params.q?.trim()) {
    const q = params.q.trim();
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
      { organizer: { name: { contains: q, mode: "insensitive" } } },
    ];
  }

  const [total, items, categories, organizers] = await Promise.all([
    prisma.program.count({ where }),
    prisma.program.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        slug: true,
        title: true,
        status: true,
        isFeatured: true,
        isUrgent: true,
        heroOrder: true,
        targetAmount: true,
        collectedAmount: true,
        donorCount: true,
        createdAt: true,
        category: { select: { id: true, name: true } },
        organizer: { select: { id: true, name: true } },
      },
    }),
    prisma.programCategory.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true },
    }),
    prisma.organizerProfile.findMany({
      orderBy: { name: "asc" },
      take: ADMIN_ORGANIZER_FILTER_LIMIT,
      select: { id: true, name: true },
    }),
  ]);

  let mergedOrganizers = organizers;
  if (
    params.organizerId &&
    !organizers.some((o) => o.id === params.organizerId)
  ) {
    const selectedOrganizer = await prisma.organizerProfile.findUnique({
      where: { id: params.organizerId },
      select: { id: true, name: true },
    });
    if (selectedOrganizer) {
      mergedOrganizers = [selectedOrganizer, ...organizers];
    }
  }

  return {
    items: items.map((item) => ({
      ...item,
      targetAmount: item.targetAmount.toString(),
      collectedAmount: item.collectedAmount.toString(),
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    categories,
    organizers: mergedOrganizers,
  };
}

export async function getAdminProgramDetail(programId: string) {
  const program = await prisma.program.findUnique({
    where: { id: programId },
    include: {
      category: { select: { id: true, name: true, type: true } },
      organizer: {
        select: {
          id: true,
          name: true,
          type: true,
          phone: true,
          verificationStatus: true,
          user: { select: { id: true, name: true, email: true, isActive: true, role: true } },
          documents: {
            select: {
              id: true,
              docType: true,
              mimeType: true,
              sizeBytes: true,
              createdAt: true,
            },
          },
        },
      },
      updates: {
        orderBy: { publishedAt: "desc" },
        select: {
          id: true,
          title: true,
          content: true,
          isHidden: true,
          publishedAt: true,
        },
      },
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
      campaignTags: {
        select: { tagId: true },
      },
    },
  });

  if (!program) return null;

  const [paidStats, statusLogs] = await Promise.all([
    prisma.donation.aggregate({
      where: { programId, status: DonationStatus.PAID },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.auditLog.findMany({
      where: { entityType: "Program", entityId: programId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        action: true,
        actorId: true,
        before: true,
        after: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    ...program,
    targetAmount: program.targetAmount.toString(),
    collectedAmount: program.collectedAmount.toString(),
    packages: program.packages.map((pkg) => ({
      id: pkg.id,
      title: pkg.title,
      description: pkg.description ?? "",
      unitLabel: pkg.unitLabel,
      unitAmount: Number(pkg.unitAmount.toString()),
      sortOrder: pkg.sortOrder,
      isActive: pkg.isActive,
    })),
    campaignTagIds: program.campaignTags.map((t) => t.tagId),
    paidSum: paidStats._sum.amount?.toString() ?? "0",
    paidCount: paidStats._count._all,
    statusLogs,
  };
}
