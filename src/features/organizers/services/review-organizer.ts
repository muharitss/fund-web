import "server-only";
import {
  AuditActorType,
  OrganizerType,
  ProgramStatus,
  Role,
  VerificationDocumentType,
  VerificationStatus,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { createNotification } from "@/features/notifications/services/notifications";
import type { CurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { rejectOrganizerSchema } from "@/lib/validations/organizer";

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
    createdAt: Date;
  }>;
  activeProgramCount: number;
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

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: input.revoked
          ? AUDIT_ACTIONS.ORGANIZER_VERIFICATION_REVOKED
          : AUDIT_ACTIONS.ORGANIZER_VERIFICATION_REJECTED,
        entityType: "OrganizerProfile",
        entityId: input.organizerId,
        before: { verificationStatus: input.prevStatus },
        after: {
          verificationStatus: VerificationStatus.REJECTED,
          rejectionReason: input.reason,
          activeProgramCount: input.activeProgramCount,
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

export async function listOrganizerApplications(
  status?: VerificationStatus,
): Promise<OrganizerApplicationSummary[]> {
  const rows = await prisma.organizerProfile.findMany({
    where: status ? { verificationStatus: status } : undefined,
    orderBy: [{ updatedAt: "desc" }],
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
      _count: { select: { documents: true } },
    },
  });

  return rows.map((row) => ({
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
    documentCount: row._count.documents,
  }));
}

export async function getOrganizerApplicationDetail(
  organizerId: string,
): Promise<OrganizerApplicationDetail | null> {
  const row = await prisma.organizerProfile.findUnique({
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
          createdAt: true,
        },
      },
      _count: {
        select: {
          programs: {
            where: { status: { in: [ProgramStatus.ACTIVE, ProgramStatus.APPROVED] } },
          },
        },
      },
    },
  });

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
    activeProgramCount: row._count.programs,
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
  if (!actor || actor.role !== Role.ADMIN) {
    return { ok: false, statusCode: 403, message: "Hanya admin yang dapat menyetujui verifikasi." };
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
    actorId: actor.id,
    verifiedAt: (deps.now ?? (() => new Date()))(),
    selfVerification: actor.id === target.userId,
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
  if (!actor || actor.role !== Role.ADMIN) {
    return { ok: false, statusCode: 403, message: "Hanya admin yang dapat menolak verifikasi." };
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
        ? `Verifikasi dicabut. Organizer masih memiliki ${target.activeProgramCount} program aktif yang tidak otomatis dihapus.`
        : undefined,
  };
}
