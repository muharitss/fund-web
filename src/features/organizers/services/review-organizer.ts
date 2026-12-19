import "server-only";
import {
  AuditActorType,
  NotificationCategory,
  OrganizerMemberStatus,
  OrganizerType,
  type Prisma,
  ProgramStatus,
  Role,
  VerificationDocumentType,
  VerificationStatus,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { createNotification } from "@/features/notifications/services/notifications";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { formatDate, parseJakartaDateBoundary } from "@/lib/utils/format";
import {
  DOC_TYPE_LABELS,
  rejectOrganizerSchema,
  requestDocumentRenewalSchema,
  updateDocumentExpirySchema,
} from "@/lib/validations/organizer";

export interface OrganizerApplicationSummary {
  id: string;
  userId: string;
  type: OrganizerType;
  name: string;
  phone: string;
  verificationStatus: VerificationStatus;
  createdAt: Date;
  updatedAt: Date;
  userEmail: string;
  userName: string | null;
  documentCount: number;
  programCount: number;
  expiringDocCount: number;
  expiredDocCount: number;
}

export interface OrganizerApplicationListResult {
  items: OrganizerApplicationSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface OrganizerApplicationDetail {
  id: string;
  userId: string;
  type: OrganizerType;
  name: string;
  description: string;
  phone: string;
  address: string;
  websiteUrl: string | null;
  verificationStatus: VerificationStatus;
  rejectionReason: string | null;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  user: {
    id: string;
    name: string | null;
    email: string;
    role: Role;
  };
  documents: Array<{
    id: string;
    docType: VerificationDocumentType;
    mimeType: string;
    sizeBytes: number;
    expiresAt: Date | null;
    createdAt: Date;
  }>;
  activeProgramCount: number;
  totalProgramCount: number;
  programs: Array<{
    id: string;
    slug: string;
    title: string;
    status: ProgramStatus;
    targetAmount: string;
    collectedAmount: string;
    createdAt: Date;
  }>;
}

export interface ReviewOrganizerRepository {
  findById(organizerId: string): Promise<{
    id: string;
    userId: string;
    name: string;
    verificationStatus: VerificationStatus;
    userRole: Role;
    activeProgramCount: number;
  } | null>;
  approveInTx(input: {
    organizerId: string;
    userId: string;
    prevStatus: VerificationStatus;
    prevUserRole: Role;
    nextUserRole: Role;
    actorId: string;
    verifiedAt: Date;
    selfVerification: boolean;
    ip?: string | null;
  }): Promise<void>;
  rejectInTx(input: {
    organizerId: string;
    userId: string;
    prevStatus: VerificationStatus;
    reason: string;
    actorId: string;
    revoked: boolean;
    activeProgramCount: number;
    ip?: string | null;
  }): Promise<void>;
}

export async function suspendOrganizerActiveProgramsInTx(
  tx: Prisma.TransactionClient,
  input: {
    organizerId: string;
    actorId: string;
    reason: string;
    ip?: string | null;
  },
): Promise<number> {
  const activePrograms = await tx.program.findMany({
    where: {
      organizerId: input.organizerId,
      status: { in: [ProgramStatus.ACTIVE, ProgramStatus.APPROVED] },
    },
    select: { id: true, status: true },
  });

  if (activePrograms.length > 0) {
    await tx.program.updateMany({
      where: { id: { in: activePrograms.map((p) => p.id) } },
      data: {
        status: ProgramStatus.SUSPENDED,
        rejectionReason: input.reason,
      },
    });
    for (const prog of activePrograms) {
      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.PROGRAM_SUSPENDED,
        entityType: "Program",
        entityId: prog.id,
        before: { status: prog.status },
        after: { status: ProgramStatus.SUSPENDED, reason: input.reason },
        ip: input.ip ?? null,
      });
    }
  }

  await tx.organizerMember.updateMany({
    where: {
      organizerId: input.organizerId,
      status: {
        in: [OrganizerMemberStatus.ACTIVE, OrganizerMemberStatus.INVITED],
      },
    },
    data: { status: OrganizerMemberStatus.REVOKED },
  });

  return activePrograms.length;
}

const prismaRepo: ReviewOrganizerRepository = {
  findById: async (organizerId) => {
    const record = await prisma.organizerProfile.findUnique({
      where: { id: organizerId },
      select: {
        id: true,
        userId: true,
        name: true,
        verificationStatus: true,
        user: { select: { role: true } },
        _count: {
          select: {
            programs: {
              where: { status: { in: [ProgramStatus.ACTIVE, ProgramStatus.APPROVED] } },
            },
          },
        },
      },
    });
    if (!record) return null;
    return {
      id: record.id,
      userId: record.userId,
      name: record.name,
      verificationStatus: record.verificationStatus,
      userRole: record.user.role,
      activeProgramCount: record._count.programs,
    };
  },
  approveInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.organizerProfile.update({
        where: { id: input.organizerId },
        data: {
          verificationStatus: VerificationStatus.APPROVED,
          verifiedAt: input.verifiedAt,
          verifiedById: input.actorId,
          rejectionReason: null,
        },
      });

      if (input.prevUserRole !== input.nextUserRole) {
        await tx.user.update({
          where: { id: input.userId },
          data: { role: input.nextUserRole },
        });
      }

      await tx.organizerMember.updateMany({
        where: {
          userId: input.userId,
          organizerId: { not: input.organizerId },
          status: {
            in: [OrganizerMemberStatus.ACTIVE, OrganizerMemberStatus.INVITED],
          },
        },
        data: { status: OrganizerMemberStatus.REVOKED },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.ORGANIZER_VERIFICATION_APPROVED,
        entityType: "OrganizerProfile",
        entityId: input.organizerId,
        before: {
          verificationStatus: input.prevStatus,
          userRole: input.prevUserRole,
        },
        after: {
          verificationStatus: VerificationStatus.APPROVED,
          userRole: input.nextUserRole,
          selfVerification: input.selfVerification,
        },
        ip: input.ip ?? null,
      });

      await createNotification(tx, {
        userId: input.userId,
        type: "ORGANIZER_APPROVED",
        title: "Verifikasi Organizer Disetujui",
        body: "Selamat, profil organizer Anda telah terverifikasi. Anda kini dapat membuat dan mengajukan program donasi.",
      });
    }),
  rejectInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.organizerProfile.update({
        where: { id: input.organizerId },
        data: {
          verificationStatus: VerificationStatus.REJECTED,
          rejectionReason: input.reason,
        },
      });

      let prevUserRole: Role | undefined;
      let nextUserRole: Role | undefined;
      let suspendedProgramCount = input.activeProgramCount;
      if (input.revoked) {
        const owner = await tx.user.findUnique({
          where: { id: input.userId },
          select: {
            role: true,
            fundraiserProfile: { select: { isActive: true } },
          },
        });
        if (owner && owner.role === Role.ORGANIZER) {
          prevUserRole = owner.role;
          nextUserRole = owner.fundraiserProfile?.isActive
            ? Role.FUNDRAISER
            : Role.USER;
          await tx.user.update({
            where: { id: input.userId },
            data: {
              role: nextUserRole,
              tokenVersion: { increment: 1 },
            },
          });
        }
        suspendedProgramCount = await suspendOrganizerActiveProgramsInTx(tx, {
          organizerId: input.organizerId,
          actorId: input.actorId,
          reason: `Verifikasi organizer dicabut: ${input.reason}`,
          ip: input.ip,
        });
      }

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: input.revoked
          ? AUDIT_ACTIONS.ORGANIZER_VERIFICATION_REVOKED
          : AUDIT_ACTIONS.ORGANIZER_VERIFICATION_REJECTED,
        entityType: "OrganizerProfile",
        entityId: input.organizerId,
        before: {
          verificationStatus: input.prevStatus,
          ...(prevUserRole ? { userRole: prevUserRole } : {}),
        },
        after: {
          verificationStatus: VerificationStatus.REJECTED,
          rejectionReason: input.reason,
          activeProgramCount: input.activeProgramCount,
          ...(input.revoked ? { suspendedProgramCount } : {}),
          ...(nextUserRole ? { userRole: nextUserRole } : {}),
        },
        ip: input.ip ?? null,
      });

      await createNotification(tx, {
        userId: input.userId,
        type: input.revoked ? "ORGANIZER_REVOKED" : "ORGANIZER_REJECTED",
        title: input.revoked
          ? "Verifikasi Organizer Dicabut"
          : "Verifikasi Organizer Ditolak",
        body: `Catatan admin: ${input.reason}. Anda dapat memperbarui profil/dokumen dan mengajukan ulang.`,
      });
    }),
};

export async function listOrganizerApplications(options: {
  status?: VerificationStatus;
  docStatus?: "EXPIRING" | "EXPIRED";
  page?: number;
  pageSize?: number;
} = {}): Promise<OrganizerApplicationListResult> {
  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, options.pageSize ?? 20));
  const where = {
    ...(options.status ? { verificationStatus: options.status } : {}),
    ...(options.docStatus === "EXPIRED"
      ? { documents: { some: { expiresAt: { lt: now } } } }
      : options.docStatus === "EXPIRING"
        ? { documents: { some: { expiresAt: { gte: now, lte: in30Days } } } }
        : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.organizerProfile.count({ where }),
    prisma.organizerProfile.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        userId: true,
        type: true,
        name: true,
        phone: true,
        verificationStatus: true,
        createdAt: true,
        updatedAt: true,
        user: { select: { email: true, name: true } },
        documents: { select: { expiresAt: true } },
        _count: { select: { programs: true } },
      },
    }),
  ]);

  return {
    items: rows.map((row) => {
      let expiringDocCount = 0;
      let expiredDocCount = 0;
      for (const doc of row.documents) {
        if (!doc.expiresAt) continue;
        if (doc.expiresAt < now) expiredDocCount += 1;
        else if (doc.expiresAt <= in30Days) expiringDocCount += 1;
      }
      return {
        id: row.id,
        userId: row.userId,
        type: row.type,
        name: row.name,
        phone: row.phone,
        verificationStatus: row.verificationStatus,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        userEmail: row.user.email,
        userName: row.user.name,
        documentCount: row.documents.length,
        programCount: row._count.programs,
        expiringDocCount,
        expiredDocCount,
      };
    }),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getOrganizerApplicationDetail(
  organizerId: string,
): Promise<OrganizerApplicationDetail | null> {
  const [row, activeProgramCount] = await Promise.all([
    prisma.organizerProfile.findUnique({
      where: { id: organizerId },
      select: {
        id: true,
        userId: true,
        type: true,
        name: true,
        description: true,
        phone: true,
        address: true,
        websiteUrl: true,
        verificationStatus: true,
        rejectionReason: true,
        verifiedAt: true,
        createdAt: true,
        updatedAt: true,
        user: {
          select: { id: true, name: true, email: true, role: true },
        },
        documents: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            docType: true,
            mimeType: true,
            sizeBytes: true,
            expiresAt: true,
            createdAt: true,
          },
        },
        programs: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            slug: true,
            title: true,
            status: true,
            targetAmount: true,
            collectedAmount: true,
            createdAt: true,
          },
        },
        _count: {
          select: {
            programs: true,
          },
        },
      },
    }),
    prisma.program.count({
      where: {
        organizerId,
        status: { in: [ProgramStatus.ACTIVE, ProgramStatus.APPROVED] },
      },
    }),
  ]);

  if (!row) return null;

  return {
    id: row.id,
    userId: row.userId,
    type: row.type,
    name: row.name,
    description: row.description,
    phone: row.phone,
    address: row.address,
    websiteUrl: row.websiteUrl,
    verificationStatus: row.verificationStatus,
    rejectionReason: row.rejectionReason,
    verifiedAt: row.verifiedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    user: row.user,
    documents: row.documents,
    activeProgramCount,
    totalProgramCount: row._count.programs,
    programs: row.programs.map((program) => ({
      id: program.id,
      slug: program.slug,
      title: program.title,
      status: program.status,
      targetAmount: program.targetAmount.toString(),
      collectedAmount: program.collectedAmount.toString(),
      createdAt: program.createdAt,
    })),
  };
}

export type ReviewOrganizerResult =
  | { ok: true; warning?: string }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string };

export async function approveOrganizer(
  actor: CurrentUser | null,
  organizerId: string,
  context: { ip?: string | null } = {},
  deps: { repo?: ReviewOrganizerRepository; now?: () => Date } = {},
): Promise<ReviewOrganizerResult> {
  if (!hasAdminPermission(actor, "VERIFIER_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Hanya verifikator admin yang dapat menyetujui verifikasi." };
  }

  const repo = deps.repo ?? prismaRepo;
  const target = await repo.findById(organizerId);
  if (!target) {
    return { ok: false, statusCode: 404, message: "Profil organizer tidak ditemukan." };
  }

  if (target.verificationStatus !== VerificationStatus.SUBMITTED) {
    return {
      ok: false,
      statusCode: 409,
      message: "Hanya pengajuan berstatus Menunggu Verifikasi yang dapat disetujui.",
    };
  }

  const nextRole =
    target.userRole === Role.ADMIN ? Role.ADMIN : Role.ORGANIZER;

  await repo.approveInTx({
    organizerId: target.id,
    userId: target.userId,
    prevStatus: target.verificationStatus,
    prevUserRole: target.userRole,
    nextUserRole: nextRole,
    actorId: actor!.id,
    verifiedAt: (deps.now ?? (() => new Date()))(),
    selfVerification: actor!.id === target.userId,
    ip: context.ip,
  });

  return { ok: true };
}

export async function rejectOrganizer(
  actor: CurrentUser | null,
  organizerId: string,
  rawReason: unknown,
  context: { ip?: string | null } = {},
  deps: { repo?: ReviewOrganizerRepository } = {},
): Promise<ReviewOrganizerResult> {
  if (!hasAdminPermission(actor, "VERIFIER_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Hanya verifikator admin yang dapat menolak verifikasi." };
  }

  const parsed = rejectOrganizerSchema.safeParse({ rejectionReason: rawReason });
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message:
        parsed.error.issues[0]?.message ?? "Alasan penolakan minimal 10 karakter.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const target = await repo.findById(organizerId);
  if (!target) {
    return { ok: false, statusCode: 404, message: "Profil organizer tidak ditemukan." };
  }

  if (
    target.verificationStatus !== VerificationStatus.SUBMITTED &&
    target.verificationStatus !== VerificationStatus.APPROVED
  ) {
    return {
      ok: false,
      statusCode: 409,
      message: "Status organizer saat ini tidak dapat ditolak atau dicabut.",
    };
  }

  const revoked = target.verificationStatus === VerificationStatus.APPROVED;
  await repo.rejectInTx({
    organizerId: target.id,
    userId: target.userId,
    prevStatus: target.verificationStatus,
    reason: parsed.data.rejectionReason,
    actorId: actor.id,
    revoked,
    activeProgramCount: target.activeProgramCount,
    ip: context.ip,
  });

  return {
    ok: true,
    warning:
      revoked && target.activeProgramCount > 0
        ? `Verifikasi dicabut. ${target.activeProgramCount} program aktif/disetujui otomatis ditangguhkan agar tidak menerima donasi baru.`
        : undefined,
  };
}

export interface DocumentExpiryRepository {
  findDocument(documentId: string): Promise<{
    id: string;
    organizerId: string;
    docType: VerificationDocumentType;
    expiresAt: Date | null;
  } | null>;
  updateDocumentExpiryInTx(input: {
    documentId: string;
    organizerId: string;
    prevExpiresAt: Date | null;
    nextExpiresAt: Date | null;
    actorId: string;
    ip?: string | null;
  }): Promise<void>;
  findOrganizerForRenewal(organizerId: string): Promise<{
    id: string;
    userId: string;
    name: string;
  } | null>;
  sendRenewalNotificationInTx(input: {
    organizerId: string;
    userId: string;
    documentId?: string;
    note: string;
    actorId: string;
    ip?: string | null;
  }): Promise<void>;
}

const docExpiryPrismaRepo: DocumentExpiryRepository = {
  findDocument: (documentId) =>
    prisma.verificationDocument.findUnique({
      where: { id: documentId },
      select: { id: true, organizerId: true, docType: true, expiresAt: true },
    }),
  updateDocumentExpiryInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.verificationDocument.update({
        where: { id: input.documentId },
        data: { expiresAt: input.nextExpiresAt },
      });
      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.ORGANIZER_DOCUMENT_EXPIRY_UPDATED,
        entityType: "VerificationDocument",
        entityId: input.documentId,
        before: { expiresAt: input.prevExpiresAt?.toISOString() ?? null },
        after: { expiresAt: input.nextExpiresAt?.toISOString() ?? null },
        ip: input.ip ?? null,
      });
    }),
  findOrganizerForRenewal: (organizerId) =>
    prisma.organizerProfile.findUnique({
      where: { id: organizerId },
      select: { id: true, userId: true, name: true },
    }),
  sendRenewalNotificationInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await createNotification(tx, {
        userId: input.userId,
        type: "DOCUMENT_RENEWAL_REQUIRED",
        category: NotificationCategory.SYSTEM,
        title: "Pembaruan Dokumen Legalitas Diperlukan",
        body: input.note,
        actionUrl: "/organizer/profil",
      });
      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.ORGANIZER_DOCUMENT_RENEWAL_REQUESTED,
        entityType: "OrganizerProfile",
        entityId: input.organizerId,
        after: {
          documentId: input.documentId ?? null,
          note: input.note,
        },
        ip: input.ip ?? null,
      });
    }),
};

export async function updateVerificationDocumentExpiry(
  actor: CurrentUser | null,
  rawInput: unknown,
  context: { ip?: string | null } = {},
  deps: { repo?: DocumentExpiryRepository } = {},
): Promise<
  | { ok: true; expiresAt: Date | null }
  | { ok: false; statusCode: 400 | 403 | 404; message: string }
> {
  if (!hasAdminPermission(actor, "VERIFIER_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya verifikator admin yang dapat memperbarui masa berlaku dokumen.",
    };
  }

  const parsed = updateDocumentExpirySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Tanggal kedaluwarsa tidak valid.",
    };
  }

  const repo = deps.repo ?? docExpiryPrismaRepo;
  const doc = await repo.findDocument(parsed.data.documentId);
  if (!doc) {
    return { ok: false, statusCode: 404, message: "Dokumen tidak ditemukan." };
  }

  const nextExpiresAt = parsed.data.expiresAt
    ? parseJakartaDateBoundary(parsed.data.expiresAt, "end")
    : null;

  await repo.updateDocumentExpiryInTx({
    documentId: doc.id,
    organizerId: doc.organizerId,
    prevExpiresAt: doc.expiresAt,
    nextExpiresAt,
    actorId: actor.id,
    ip: context.ip,
  });

  return { ok: true, expiresAt: nextExpiresAt };
}

export async function requestOrganizerDocumentRenewal(
  actor: CurrentUser | null,
  rawInput: unknown,
  context: { ip?: string | null } = {},
  deps: { repo?: DocumentExpiryRepository } = {},
): Promise<
  | { ok: true }
  | { ok: false; statusCode: 400 | 403 | 404; message: string }
> {
  if (!hasAdminPermission(actor, "VERIFIER_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya verifikator admin yang dapat mengirim permintaan pembaruan dokumen.",
    };
  }

  const parsed = requestDocumentRenewalSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Permintaan pembaruan tidak valid.",
    };
  }

  const repo = deps.repo ?? docExpiryPrismaRepo;
  const organizer = await repo.findOrganizerForRenewal(parsed.data.organizerId);
  if (!organizer) {
    return { ok: false, statusCode: 404, message: "Organizer tidak ditemukan." };
  }

  let body = parsed.data.note;
  if (parsed.data.documentId) {
    const doc = await repo.findDocument(parsed.data.documentId);
    if (doc && doc.organizerId === organizer.id) {
      const label = DOC_TYPE_LABELS[doc.docType] ?? doc.docType;
      const expiryInfo = doc.expiresAt
        ? ` (berlaku s.d. ${formatDate(doc.expiresAt, "short")} WIB)`
        : "";
      body = `${label}${expiryInfo}: ${parsed.data.note}`;
    }
  }

  await repo.sendRenewalNotificationInTx({
    organizerId: organizer.id,
    userId: organizer.userId,
    documentId: parsed.data.documentId,
    note: body,
    actorId: actor.id,
    ip: context.ip,
  });

  return { ok: true };
}
