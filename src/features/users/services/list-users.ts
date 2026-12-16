import "server-only";
import { DonationStatus, Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function listAdminUsers(params: {
  q?: string;
  role?: Role;
  status?: "active" | "inactive";
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const where: Prisma.UserWhereInput = {};

  if (params.role) where.role = params.role;
  if (params.status === "active") where.isActive = true;
  if (params.status === "inactive") where.isActive = false;
  if (params.q?.trim()) {
    const q = params.q.trim();
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
    ];
  }

  const [total, items] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        adminSubRole: true,
        isActive: true,
        createdAt: true,
        organizerProfile: { select: { verificationStatus: true } },
        fundraiserProfile: { select: { isActive: true } },
      },
    }),
  ]);

  return {
    items,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getAdminUserDetail(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      adminSubRole: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      profile: {
        select: { phone: true, address: true, bio: true },
      },
      organizerProfile: {
        select: {
          id: true,
          name: true,
          verificationStatus: true,
        },
      },
      fundraiserProfile: {
        select: {
          id: true,
          displayName: true,
          referralCode: true,
          isActive: true,
        },
      },
    },
  });

  if (!user) return null;

  const [donationPaid, zakatPaid, auditLogs] = await Promise.all([
    prisma.donation.aggregate({
      where: { userId, status: DonationStatus.PAID },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.zakatTransaction.aggregate({
      where: { userId, status: DonationStatus.PAID },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.auditLog.findMany({
      where: { entityType: "User", entityId: userId },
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
    ...user,
    donationStats: {
      count: donationPaid._count._all,
      totalAmount: donationPaid._sum.amount?.toString() ?? "0",
    },
    zakatStats: {
      count: zakatPaid._count._all,
      totalAmount: zakatPaid._sum.amount?.toString() ?? "0",
    },
    auditLogs,
  };
}
