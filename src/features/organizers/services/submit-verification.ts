import "server-only";
import {
  AuditActorType,
  VerificationDocumentType,
  VerificationStatus,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { isCloudinaryConfigured } from "@/lib/cloudinary/upload";
import { prisma } from "@/lib/db/prisma";
import type { OrganizerProfileRecord } from "./organizer-profile";

export interface SubmitVerificationRepository {
  findByUserId(userId: string): Promise<OrganizerProfileRecord | null>;
  markSubmitted(
    organizerId: string,
    userId: string,
    prevStatus: VerificationStatus,
    ip?: string | null,
  ): Promise<void>;
}

const prismaRepo: SubmitVerificationRepository = {
  findByUserId: (userId) =>
    prisma.organizerProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        userId: true,
        type: true,
        name: true,
        description: true,
        phone: true,
        address: true,
        websiteUrl: true,
        logoUrl: true,
        logoPublicId: true,
        verificationStatus: true,
        rejectionReason: true,
        verifiedAt: true,
        verifiedById: true,
        createdAt: true,
        updatedAt: true,
        documents: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            organizerId: true,
            docType: true,
            storageKey: true,
            resourceType: true,
            mimeType: true,
            sizeBytes: true,
            createdAt: true,
          },
        },
      },
    }),
  markSubmitted: (organizerId, userId, prevStatus, ip) =>
    prisma.$transaction(async (tx) => {
      await tx.organizerProfile.update({
        where: { id: organizerId },
        data: {
          verificationStatus: VerificationStatus.SUBMITTED,
          rejectionReason: null,
        },
      });
      await writeAuditLog(tx, {
        actorId: userId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.ORGANIZER_VERIFICATION_SUBMITTED,
        entityType: "OrganizerProfile",
        entityId: organizerId,
        before: { verificationStatus: prevStatus },
        after: { verificationStatus: VerificationStatus.SUBMITTED },
        ip: ip ?? null,
      });
    }),
};

export type SubmitVerificationResult =
  | { ok: true }
  | { ok: false; statusCode: 400 | 409 | 503; message: string };

export async function submitOrganizerVerification(
  userId: string,
  context: { ip?: string | null } = {},
  deps: {
    repo?: SubmitVerificationRepository;
    isStorageConfigured?: () => boolean;
  } = {},
): Promise<SubmitVerificationResult> {
  const storageReady = (deps.isStorageConfigured ?? isCloudinaryConfigured)();
  if (!storageReady) {
    return {
      ok: false,
      statusCode: 503,
      message:
        "Pengajuan verifikasi tidak tersedia karena penyimpanan dokumen privat belum dikonfigurasi.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const profile = await repo.findByUserId(userId);
  if (!profile) {
    return {
      ok: false,
      statusCode: 400,
      message: "Lengkapi profil organizer terlebih dahulu sebelum mengajukan verifikasi.",
    };
  }

  if (
    profile.verificationStatus !== VerificationStatus.DRAFT &&
    profile.verificationStatus !== VerificationStatus.REJECTED
  ) {
    return {
      ok: false,
      statusCode: 409,
      message:
        profile.verificationStatus === VerificationStatus.SUBMITTED
          ? "Pengajuan verifikasi Anda sudah dikirim dan sedang ditinjau."
          : "Profil organizer sudah terverifikasi.",
    };
  }

  if (
    !profile.name.trim() ||
    !profile.description.trim() ||
    !profile.phone.trim() ||
    !profile.address.trim()
  ) {
    return {
      ok: false,
      statusCode: 400,
      message: "Lengkapi seluruh kolom profil wajib sebelum mengajukan verifikasi.",
    };
  }

  const hasIdCard = profile.documents.some(
    (doc) => doc.docType === VerificationDocumentType.ID_CARD,
  );
  if (!hasIdCard) {
    return {
      ok: false,
      statusCode: 400,
      message: "Unggah minimal satu dokumen Kartu Identitas Penanggung Jawab.",
    };
  }

  await repo.markSubmitted(
    profile.id,
    userId,
    profile.verificationStatus,
    context.ip,
  );

  return { ok: true };
}
