import "server-only";
import { AuditActorType } from "@prisma/client";
import { NextResponse } from "next/server";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import {
  buildRateLimitExceededHeaders,
  checkAccountExportRateLimit,
  extractClientIp,
  getDefaultRateLimitStore,
  type AnyRateLimitStore,
} from "@/lib/utils/rate-limit";

export interface ExportPersonalDataRecord {
  id: string;
  name: string | null;
  email: string;
  emailVerified: Date | null;
  image: string | null;
  role: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  profile: {
    phone: string | null;
    address: string | null;
    bio: string | null;
    updatedAt: Date;
  } | null;
  notificationPreference: {
    emailReceipt: boolean;
    emailProgramUpdate: boolean;
    emailReminder: boolean;
    whatsappOptIn: boolean;
    updatedAt: Date;
  } | null;
  donations: Array<{
    orderId: string;
    donorName: string;
    donorEmail: string | null;
    donorPhone: string | null;
    onBehalfOf: string | null;
    amount: { toString(): string };
    isAnonymous: boolean;
    message: string | null;
    status: string;
    paidAt: Date | null;
    createdAt: Date;
    program: { slug: string; title: string };
  }>;
  zakatTransactions: Array<{
    orderId: string;
    muzakkiName: string;
    muzakkiEmail: string | null;
    muzakkiPhone: string | null;
    zakatType: string;
    amount: { toString(): string };
    status: string;
    paidAt: Date | null;
    isAnonymous: boolean;
    createdAt: Date;
  }>;
  fidyahTransactions: Array<{
    orderId: string;
    payerName: string;
    payerEmail: string | null;
    payerPhone: string | null;
    type: string;
    amount: { toString(): string };
    status: string;
    paidAt: Date | null;
    isAnonymous: boolean;
    createdAt: Date;
  }>;
  programBookmarks: Array<{
    createdAt: Date;
    program: { slug: string; title: string };
  }>;
  worshipReminders: Array<{
    type: string;
    title: string | null;
    suggestedAmount: { toString(): string } | null;
    frequency: string;
    nextRunAt: Date;
    isActive: boolean;
    lastNotifiedAt: Date | null;
    createdAt: Date;
    program: { slug: string; title: string } | null;
  }>;
  notifications: Array<{
    type: string;
    category: string;
    title: string;
    body: string;
    actionUrl: string | null;
    readAt: Date | null;
    createdAt: Date;
  }>;
  organizerProfile: {
    type: string;
    name: string;
    description: string;
    phone: string;
    address: string;
    websiteUrl: string | null;
    verificationStatus: string;
    verifiedAt: Date | null;
    createdAt: Date;
  } | null;
  fundraiserProfile: {
    displayName: string;
    referralCode: string;
    isActive: boolean;
    createdAt: Date;
  } | null;
}

export interface ExportPersonalDataRepository {
  findUserPersonalData(userId: string): Promise<ExportPersonalDataRecord | null>;
  recordExportAudit(input: { userId: string; ip: string | null }): Promise<void>;
}

const prismaRepo: ExportPersonalDataRepository = {
  findUserPersonalData: (userId) =>
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        image: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        profile: {
          select: { phone: true, address: true, bio: true, updatedAt: true },
        },
        notificationPreference: {
          select: {
            emailReceipt: true,
            emailProgramUpdate: true,
            emailReminder: true,
            whatsappOptIn: true,
            updatedAt: true,
          },
        },
        donations: {
          orderBy: { createdAt: "desc" },
          select: {
            orderId: true,
            donorName: true,
            donorEmail: true,
            donorPhone: true,
            onBehalfOf: true,
            amount: true,
            isAnonymous: true,
            message: true,
            status: true,
            paidAt: true,
            createdAt: true,
            program: { select: { slug: true, title: true } },
          },
        },
        zakatTransactions: {
          orderBy: { createdAt: "desc" },
          select: {
            orderId: true,
            muzakkiName: true,
            muzakkiEmail: true,
            muzakkiPhone: true,
            zakatType: true,
            amount: true,
            status: true,
            paidAt: true,
            isAnonymous: true,
            createdAt: true,
          },
        },
        fidyahTransactions: {
          orderBy: { createdAt: "desc" },
          select: {
            orderId: true,
            payerName: true,
            payerEmail: true,
            payerPhone: true,
            type: true,
            amount: true,
            status: true,
            paidAt: true,
            isAnonymous: true,
            createdAt: true,
          },
        },
        programBookmarks: {
          orderBy: { createdAt: "desc" },
          select: {
            createdAt: true,
            program: { select: { slug: true, title: true } },
          },
        },
        worshipReminders: {
          orderBy: { createdAt: "desc" },
          select: {
            type: true,
            title: true,
            suggestedAmount: true,
            frequency: true,
            nextRunAt: true,
            isActive: true,
            lastNotifiedAt: true,
            createdAt: true,
            program: { select: { slug: true, title: true } },
          },
        },
        notifications: {
          orderBy: { createdAt: "desc" },
          take: 200,
          select: {
            type: true,
            category: true,
            title: true,
            body: true,
            actionUrl: true,
            readAt: true,
            createdAt: true,
          },
        },
        organizerProfile: {
          select: {
            type: true,
            name: true,
            description: true,
            phone: true,
            address: true,
            websiteUrl: true,
            verificationStatus: true,
            verifiedAt: true,
            createdAt: true,
          },
        },
        fundraiserProfile: {
          select: {
            displayName: true,
            referralCode: true,
            isActive: true,
            createdAt: true,
          },
        },
      },
    }),
  recordExportAudit: ({ userId, ip }) =>
    writeAuditLog(prisma, {
      actorId: userId,
      actorType: AuditActorType.USER,
      action: AUDIT_ACTIONS.USER_PERSONAL_DATA_EXPORTED,
      entityType: "User",
      entityId: userId,
      after: { exported: true },
      ip,
    }),
};

export interface PersonalDataExportPayload {
  schemaVersion: "1.0";
  exportedAt: string;
  notice: string;
  account: {
    id: string;
    name: string | null;
    email: string;
    emailVerifiedAt: string | null;
    imageUrl: string | null;
    role: string;
    createdAt: string;
    updatedAt: string;
  };
  profile: {
    phone: string | null;
    address: string | null;
    bio: string | null;
    updatedAt: string;
  } | null;
  notificationPreference: {
    emailReceipt: boolean;
    emailProgramUpdate: boolean;
    emailReminder: boolean;
    whatsappOptIn: boolean;
    updatedAt: string;
  } | null;
  donations: Array<{
    orderId: string;
    programSlug: string;
    programTitle: string;
    donorName: string;
    donorEmail: string | null;
    donorPhone: string | null;
    onBehalfOf: string | null;
    amount: string;
    isAnonymous: boolean;
    message: string | null;
    status: string;
    paidAt: string | null;
    createdAt: string;
  }>;
  zakatTransactions: Array<{
    orderId: string;
    zakatType: string;
    muzakkiName: string;
    muzakkiEmail: string | null;
    muzakkiPhone: string | null;
    amount: string;
    status: string;
    paidAt: string | null;
    isAnonymous: boolean;
    createdAt: string;
  }>;
  fidyahTransactions: Array<{
    orderId: string;
    type: string;
    payerName: string;
    payerEmail: string | null;
    payerPhone: string | null;
    amount: string;
    status: string;
    paidAt: string | null;
    isAnonymous: boolean;
    createdAt: string;
  }>;
  bookmarks: Array<{
    programSlug: string;
    programTitle: string;
    bookmarkedAt: string;
  }>;
  worshipReminders: Array<{
    type: string;
    title: string | null;
    programSlug: string | null;
    programTitle: string | null;
    suggestedAmount: string | null;
    frequency: string;
    nextRunAt: string;
    isActive: boolean;
    lastNotifiedAt: string | null;
    createdAt: string;
  }>;
  notifications: Array<{
    type: string;
    category: string;
    title: string;
    body: string;
    actionUrl: string | null;
    readAt: string | null;
    createdAt: string;
  }>;
  organizerProfile: {
    type: string;
    name: string;
    description: string;
    phone: string;
    address: string;
    websiteUrl: string | null;
    verificationStatus: string;
    verifiedAt: string | null;
    createdAt: string;
  } | null;
  fundraiserProfile: {
    displayName: string;
    referralCode: string;
    isActive: boolean;
    createdAt: string;
  } | null;
}

export async function exportPersonalData(
  userId: string,
  options: { ip?: string | null; now?: Date } = {},
  deps: { repo?: ExportPersonalDataRepository } = {},
): Promise<PersonalDataExportPayload | null> {
  const repo = deps.repo ?? prismaRepo;
  const record = await repo.findUserPersonalData(userId);
  if (!record || !record.isActive) {
    return null;
  }

  const now = options.now ?? new Date();
  await repo.recordExportAudit({ userId, ip: options.ip ?? null });

  return {
    schemaVersion: "1.0",
    exportedAt: now.toISOString(),
    notice:
      "Salinan data pribadi Anda sesuai hak portabilitas UU Perlindungan Data Pribadi (UU PDP). Kredensial autentikasi dan kunci rahasia tidak disertakan.",
    account: {
      id: record.id,
      name: record.name,
      email: record.email,
      emailVerifiedAt: record.emailVerified?.toISOString() ?? null,
      imageUrl: record.image,
      role: record.role,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    },
    profile: record.profile
      ? {
          phone: record.profile.phone,
          address: record.profile.address,
          bio: record.profile.bio,
          updatedAt: record.profile.updatedAt.toISOString(),
        }
      : null,
    notificationPreference: record.notificationPreference
      ? {
          emailReceipt: record.notificationPreference.emailReceipt,
          emailProgramUpdate: record.notificationPreference.emailProgramUpdate,
          emailReminder: record.notificationPreference.emailReminder,
          whatsappOptIn: record.notificationPreference.whatsappOptIn,
          updatedAt: record.notificationPreference.updatedAt.toISOString(),
        }
      : null,
    donations: record.donations.map((d) => ({
      orderId: d.orderId,
      programSlug: d.program.slug,
      programTitle: d.program.title,
      donorName: d.donorName,
      donorEmail: d.donorEmail,
      donorPhone: d.donorPhone,
      onBehalfOf: d.onBehalfOf,
      amount: d.amount.toString(),
      isAnonymous: d.isAnonymous,
      message: d.message,
      status: d.status,
      paidAt: d.paidAt?.toISOString() ?? null,
      createdAt: d.createdAt.toISOString(),
    })),
    zakatTransactions: record.zakatTransactions.map((z) => ({
      orderId: z.orderId,
      zakatType: z.zakatType,
      muzakkiName: z.muzakkiName,
      muzakkiEmail: z.muzakkiEmail,
      muzakkiPhone: z.muzakkiPhone,
      amount: z.amount.toString(),
      status: z.status,
      paidAt: z.paidAt?.toISOString() ?? null,
      isAnonymous: z.isAnonymous,
      createdAt: z.createdAt.toISOString(),
    })),
    fidyahTransactions: record.fidyahTransactions.map((f) => ({
      orderId: f.orderId,
      type: f.type,
      payerName: f.payerName,
      payerEmail: f.payerEmail,
      payerPhone: f.payerPhone,
      amount: f.amount.toString(),
      status: f.status,
      paidAt: f.paidAt?.toISOString() ?? null,
      isAnonymous: f.isAnonymous,
      createdAt: f.createdAt.toISOString(),
    })),
    bookmarks: record.programBookmarks.map((b) => ({
      programSlug: b.program.slug,
      programTitle: b.program.title,
      bookmarkedAt: b.createdAt.toISOString(),
    })),
    worshipReminders: record.worshipReminders.map((r) => ({
      type: r.type,
      title: r.title,
      programSlug: r.program?.slug ?? null,
      programTitle: r.program?.title ?? null,
      suggestedAmount: r.suggestedAmount?.toString() ?? null,
      frequency: r.frequency,
      nextRunAt: r.nextRunAt.toISOString(),
      isActive: r.isActive,
      lastNotifiedAt: r.lastNotifiedAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    })),
    notifications: record.notifications.map((n) => ({
      type: n.type,
      category: n.category,
      title: n.title,
      body: n.body,
      actionUrl: n.actionUrl,
      readAt: n.readAt?.toISOString() ?? null,
      createdAt: n.createdAt.toISOString(),
    })),
    organizerProfile: record.organizerProfile
      ? {
          type: record.organizerProfile.type,
          name: record.organizerProfile.name,
          description: record.organizerProfile.description,
          phone: record.organizerProfile.phone,
          address: record.organizerProfile.address,
          websiteUrl: record.organizerProfile.websiteUrl,
          verificationStatus: record.organizerProfile.verificationStatus,
          verifiedAt: record.organizerProfile.verifiedAt?.toISOString() ?? null,
          createdAt: record.organizerProfile.createdAt.toISOString(),
        }
      : null,
    fundraiserProfile: record.fundraiserProfile
      ? {
          displayName: record.fundraiserProfile.displayName,
          referralCode: record.fundraiserProfile.referralCode,
          isActive: record.fundraiserProfile.isActive,
          createdAt: record.fundraiserProfile.createdAt.toISOString(),
        }
      : null,
  };
}

export interface ExportDataRouteDeps {
  getCurrentUser?: () => Promise<CurrentUser | null>;
  rateLimitStore?: AnyRateLimitStore;
  exportData?: (
    userId: string,
    options?: { ip?: string | null },
  ) => Promise<PersonalDataExportPayload | null>;
}

export async function handleExportPersonalDataRequest(
  request: Request,
  deps: ExportDataRouteDeps = {},
): Promise<NextResponse> {
  const user = await (deps.getCurrentUser ?? getCurrentUser)();
  if (!user) {
    return NextResponse.json(
      { error: "Autentikasi diperlukan untuk mengunduh data pribadi." },
      { status: 401 },
    );
  }

  const ip = extractClientIp(request.headers);
  const store = deps.rateLimitStore ?? getDefaultRateLimitStore();
  const limit = await checkAccountExportRateLimit(user.id, ip, store);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak permintaan ekspor data. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      },
      {
        status: 429,
        headers: buildRateLimitExceededHeaders(limit.retryAfterSeconds),
      },
    );
  }

  const payload = await (deps.exportData ?? exportPersonalData)(user.id, {
    ip,
  });
  if (!payload) {
    return NextResponse.json(
      { error: "Akun tidak ditemukan atau sudah tidak aktif." },
      { status: 404 },
    );
  }

  const dateSlug = payload.exportedAt.slice(0, 10);
  const filename = `data-pribadi-fund-zakat-${dateSlug}.json`;

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
