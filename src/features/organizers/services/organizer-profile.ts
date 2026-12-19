import "server-only";
import {
  AuditActorType,
  OrganizerMemberStatus,
  OrganizerType,
  type Prisma,
  Role,
  VerificationDocumentType,
  VerificationStatus,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { CLOUDINARY_FOLDERS } from "@/lib/cloudinary/folders";
import {
  deleteCloudinaryAsset,
  generateSignedPrivateDocumentUrl,
  isCloudinaryConfigured,
  uploadPrivateDocumentToCloudinary,
  validateDocumentFile,
  type CloudinaryPrivateUploadResult,
  type DocumentMimeType,
} from "@/lib/cloudinary/upload";
import { prisma } from "@/lib/db/prisma";
import {
  documentTypeSchema,
  MAX_VERIFICATION_DOCUMENTS,
  organizerProfileSchema,
} from "@/lib/validations/organizer";

export const DOCUMENT_RENEWAL_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

export function isDocumentRenewalEligible(
  expiresAt: Date | null | undefined,
  now: Date = new Date(),
): boolean {
  return (
    expiresAt != null &&
    expiresAt.getTime() <= now.getTime() + DOCUMENT_RENEWAL_WINDOW_MS
  );
}

export const ACTIVE_VERIFIED_ORGANIZER_WHERE: Prisma.OrganizerProfileWhereInput = {
  verificationStatus: VerificationStatus.APPROVED,
  user: {
    isActive: true,
    role: { in: [Role.ORGANIZER, Role.ADMIN] },
  },
};

export function isActiveVerifiedOrganizer(
  organizer:
    | {
        verificationStatus?: VerificationStatus | null;
        user?: { isActive?: boolean | null; role?: Role | null } | null;
      }
    | null
    | undefined,
): boolean {
  if (!organizer) return false;
  return (
    organizer.verificationStatus === VerificationStatus.APPROVED &&
    organizer.user?.isActive === true &&
    (organizer.user.role === Role.ORGANIZER ||
      organizer.user.role === Role.ADMIN)
  );
}

export function isVerifiedOrganizerUser(
  role: Role | null | undefined,
  verificationStatus: VerificationStatus | null | undefined,
): boolean {
  return (
    (role === Role.ORGANIZER || role === Role.ADMIN) &&
    verificationStatus === VerificationStatus.APPROVED
  );
}

export interface VerificationDocumentRecord {
  id: string;
  organizerId: string;
  docType: VerificationDocumentType;
  storageKey: string;
  resourceType: string;
  mimeType: string;
  sizeBytes: number;
  expiresAt?: Date | null;
  createdAt: Date;
}

export interface OrganizerProfileRecord {
  id: string;
  userId: string;
  type: OrganizerType;
  name: string;
  description: string;
  phone: string;
  address: string;
  websiteUrl: string | null;
  logoUrl: string | null;
  logoPublicId: string | null;
  verificationStatus: VerificationStatus;
  rejectionReason: string | null;
  verifiedAt: Date | null;
  verifiedById: string | null;
  createdAt: Date;
  updatedAt: Date;
  documents: VerificationDocumentRecord[];
}

export interface OrganizerProfileRepository {
  findByUserId(userId: string): Promise<OrganizerProfileRecord | null>;
  hasActiveTeamMembership?(userId: string): Promise<boolean>;
  upsertProfile(
    userId: string,
    data: {
      type: OrganizerType;
      name: string;
      description: string;
      phone: string;
      address: string;
      websiteUrl: string | null;
    },
    meta: { isCreate: boolean; ip?: string | null; prevStatus?: VerificationStatus },
  ): Promise<OrganizerProfileRecord>;
  addDocument(
    organizerId: string,
    userId: string,
    doc: {
      docType: VerificationDocumentType;
      storageKey: string;
      resourceType: "image" | "raw";
      mimeType: string;
      sizeBytes: number;
    },
    ip?: string | null,
  ): Promise<VerificationDocumentRecord>;
  findDocumentWithOwner(documentId: string): Promise<
    | (VerificationDocumentRecord & {
        organizerUserId: string;
        verificationStatus: VerificationStatus;
      })
    | null
  >;
  deleteDocument(
    documentId: string,
    userId: string,
    organizerId: string,
    ip?: string | null,
  ): Promise<void>;
  logDocumentAccess(input: {
    actorId: string;
    actorType: AuditActorType;
    documentId: string;
    organizerId: string;
    ip?: string | null;
  }): Promise<void>;
}

const PROFILE_SELECT = {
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
    orderBy: { createdAt: "asc" as const },
    select: {
      id: true,
      organizerId: true,
      docType: true,
      storageKey: true,
      resourceType: true,
      mimeType: true,
      sizeBytes: true,
      expiresAt: true,
      createdAt: true,
    },
  },
} as const;

const prismaRepo: OrganizerProfileRepository = {
  findByUserId: (userId) =>
    prisma.organizerProfile.findUnique({
      where: { userId },
      select: PROFILE_SELECT,
    }),
  hasActiveTeamMembership: async (userId) => {
    const row = await prisma.organizerMember.findFirst({
      where: {
        userId,
        status: OrganizerMemberStatus.ACTIVE,
        organizer: {
          type: OrganizerType.INSTITUTION,
          ...ACTIVE_VERIFIED_ORGANIZER_WHERE,
        },
      },
      select: { id: true },
    });
    return Boolean(row);
  },
  upsertProfile: (userId, data, meta) =>
    prisma.$transaction(async (tx) => {
      const profile = meta.isCreate
        ? await tx.organizerProfile.create({
            data: {
              userId,
              type: data.type,
              name: data.name,
              description: data.description,
              phone: data.phone,
              address: data.address,
              websiteUrl: data.websiteUrl,
              verificationStatus: VerificationStatus.DRAFT,
            },
            select: PROFILE_SELECT,
          })
        : await tx.organizerProfile.update({
            where: { userId },
            data: {
              type: data.type,
              name: data.name,
              description: data.description,
              phone: data.phone,
              address: data.address,
              websiteUrl: data.websiteUrl,
            },
            select: PROFILE_SELECT,
          });

      await writeAuditLog(tx, {
        actorId: userId,
        actorType: AuditActorType.USER,
        action: meta.isCreate
          ? AUDIT_ACTIONS.ORGANIZER_PROFILE_CREATED
          : AUDIT_ACTIONS.ORGANIZER_PROFILE_UPDATED,
        entityType: "OrganizerProfile",
        entityId: profile.id,
        after: {
          type: profile.type,
          name: profile.name,
          verificationStatus: profile.verificationStatus,
        },
        ip: meta.ip ?? null,
      });

      return profile;
    }),
  addDocument: (organizerId, userId, doc, ip) =>
    prisma.$transaction(async (tx) => {
      const created = await tx.verificationDocument.create({
        data: {
          organizerId,
          docType: doc.docType,
          storageKey: doc.storageKey,
          resourceType: doc.resourceType,
          mimeType: doc.mimeType,
          sizeBytes: doc.sizeBytes,
        },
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
      });

      await writeAuditLog(tx, {
        actorId: userId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.ORGANIZER_DOCUMENT_UPLOADED,
        entityType: "VerificationDocument",
        entityId: created.id,
        after: {
          organizerId,
          docType: created.docType,
          mimeType: created.mimeType,
          sizeBytes: created.sizeBytes,
        },
        ip: ip ?? null,
      });

      return created;
    }),
  findDocumentWithOwner: async (documentId) => {
    const doc = await prisma.verificationDocument.findUnique({
      where: { id: documentId },
      select: {
        id: true,
        organizerId: true,
        docType: true,
        storageKey: true,
        resourceType: true,
        mimeType: true,
        sizeBytes: true,
        expiresAt: true,
        createdAt: true,
        organizer: {
          select: {
            userId: true,
            verificationStatus: true,
          },
        },
      },
    });
    if (!doc) return null;
    return {
      id: doc.id,
      organizerId: doc.organizerId,
      docType: doc.docType,
      storageKey: doc.storageKey,
      resourceType: doc.resourceType,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      expiresAt: doc.expiresAt,
      createdAt: doc.createdAt,
      organizerUserId: doc.organizer.userId,
      verificationStatus: doc.organizer.verificationStatus,
    };
  },
  deleteDocument: (documentId, userId, organizerId, ip) =>
    prisma.$transaction(async (tx) => {
      await tx.verificationDocument.delete({ where: { id: documentId } });
      await writeAuditLog(tx, {
        actorId: userId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.ORGANIZER_DOCUMENT_DELETED,
        entityType: "VerificationDocument",
        entityId: documentId,
        before: { organizerId },
        ip: ip ?? null,
      });
    }),
  logDocumentAccess: (input) =>
    writeAuditLog(prisma, {
      actorId: input.actorId,
      actorType: input.actorType,
      action: AUDIT_ACTIONS.ORGANIZER_DOCUMENT_ACCESSED,
      entityType: "VerificationDocument",
      entityId: input.documentId,
      after: { organizerId: input.organizerId },
      ip: input.ip ?? null,
    }),
};

export interface OrganizerProfileDeps {
  repo?: OrganizerProfileRepository;
  isStorageConfigured?: () => boolean;
  uploadDocument?: (input: {
    bytes: Uint8Array;
    mimeType: DocumentMimeType;
    folder: string;
  }) => Promise<CloudinaryPrivateUploadResult>;
  deleteAsset?: (
    publicId: string,
    opts: { resourceType: "image" | "raw"; deliveryType: "authenticated" },
  ) => Promise<void>;
  signDocumentUrl?: (input: {
    publicId: string;
    resourceType: "image" | "raw";
    expiresInSeconds: number;
  }) => string;
  now?: () => Date;
}

export async function getOrganizerProfileByUserId(
  userId: string,
  repo: OrganizerProfileRepository = prismaRepo,
): Promise<OrganizerProfileRecord | null> {
  return repo.findByUserId(userId);
}

export type SaveOrganizerProfileResult =
  | { ok: true; profile: OrganizerProfileRecord }
  | {
      ok: false;
      statusCode: 400 | 409;
      message: string;
      fieldErrors?: Record<string, string>;
    };

export async function upsertOrganizerProfile(
  userId: string,
  rawInput: unknown,
  context: { ip?: string | null } = {},
  deps: OrganizerProfileDeps = {},
): Promise<SaveOrganizerProfileResult> {
  const repo = deps.repo ?? prismaRepo;
  const parsed = organizerProfileSchema.safeParse(rawInput);

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      statusCode: 400,
      message: "Data profil organizer tidak valid.",
      fieldErrors,
    };
  }

  const existing = await repo.findByUserId(userId);
  if (
    !existing &&
    repo.hasActiveTeamMembership &&
    (await repo.hasActiveTeamMembership(userId))
  ) {
    return {
      ok: false,
      statusCode: 409,
      message:
        "Anda masih tergabung sebagai operator aktif pada lembaga lain. Keluar dari tim terlebih dahulu sebelum mendaftar organizer sendiri.",
    };
  }
  if (existing && existing.verificationStatus === VerificationStatus.SUBMITTED) {
    return {
      ok: false,
      statusCode: 409,
      message:
        "Profil sedang dalam proses verifikasi dan tidak dapat diubah sampai tinjauan selesai.",
    };
  }
  if (
    existing &&
    existing.verificationStatus === VerificationStatus.APPROVED &&
    (parsed.data.type !== existing.type || parsed.data.name !== existing.name)
  ) {
    return {
      ok: false,
      statusCode: 409,
      message:
        "Jenis dan nama organizer yang sudah terverifikasi tidak dapat diubah tanpa peninjauan ulang admin.",
    };
  }

  const profile = await repo.upsertProfile(
    userId,
    {
      type: parsed.data.type,
      name: parsed.data.name,
      description: parsed.data.description,
      phone: parsed.data.phone,
      address: parsed.data.address,
      websiteUrl: parsed.data.websiteUrl ?? null,
    },
    {
      isCreate: !existing,
      ip: context.ip,
      prevStatus: existing?.verificationStatus,
    },
  );

  return { ok: true, profile };
}

export type UploadDocumentResult =
  | { ok: true; document: VerificationDocumentRecord }
  | { ok: false; statusCode: 400 | 409 | 503; message: string };

export async function uploadOrganizerDocument(
  userId: string,
  rawDocType: unknown,
  file: { type: string; size: number; bytes: Uint8Array },
  context: { ip?: string | null } = {},
  deps: OrganizerProfileDeps = {},
): Promise<UploadDocumentResult> {
  const storageReady = (deps.isStorageConfigured ?? isCloudinaryConfigured)();
  if (!storageReady) {
    return {
      ok: false,
      statusCode: 503,
      message:
        "Penyimpanan dokumen privat belum dikonfigurasi. Hubungi admin platform.",
    };
  }

  const docTypeParsed = documentTypeSchema.safeParse(rawDocType);
  if (!docTypeParsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: "Jenis dokumen verifikasi tidak valid.",
    };
  }

  const fileCheck = validateDocumentFile(file);
  if (!fileCheck.ok) {
    return { ok: false, statusCode: 400, message: fileCheck.message };
  }

  const repo = deps.repo ?? prismaRepo;
  const profile = await repo.findByUserId(userId);
  if (!profile) {
    return {
      ok: false,
      statusCode: 400,
      message: "Lengkapi dan simpan profil organizer terlebih dahulu.",
    };
  }

  const now = (deps.now ?? (() => new Date()))();
  const canEditStatus =
    profile.verificationStatus === VerificationStatus.DRAFT ||
    profile.verificationStatus === VerificationStatus.REJECTED;
  const canRenewApproved =
    profile.verificationStatus === VerificationStatus.APPROVED &&
    profile.documents.some((doc) => isDocumentRenewalEligible(doc.expiresAt, now));

  if (!canEditStatus && !canRenewApproved) {
    return {
      ok: false,
      statusCode: 409,
      message:
        "Dokumen tidak dapat diubah saat status verifikasi sedang diajukan atau sudah disetujui.",
    };
  }

  if (profile.documents.length >= MAX_VERIFICATION_DOCUMENTS) {
    return {
      ok: false,
      statusCode: 400,
      message: `Maksimal ${MAX_VERIFICATION_DOCUMENTS} dokumen verifikasi dapat diunggah.`,
    };
  }

  const uploadFn = deps.uploadDocument ?? uploadPrivateDocumentToCloudinary;
  const uploaded = await uploadFn({
    bytes: file.bytes,
    mimeType: fileCheck.mimeType,
    folder: `${CLOUDINARY_FOLDERS.privateVerification}/${profile.id}`,
  });

  try {
    const document = await repo.addDocument(
      profile.id,
      userId,
      {
        docType: docTypeParsed.data,
        storageKey: uploaded.publicId,
        resourceType: uploaded.resourceType,
        mimeType: fileCheck.mimeType,
        sizeBytes: file.size,
      },
      context.ip,
    );

    return { ok: true, document };
  } catch (error) {
    const delFn =
      deps.deleteAsset ?? ((id, opts) => deleteCloudinaryAsset(id, opts));
    try {
      await delFn(uploaded.publicId, {
        resourceType: uploaded.resourceType,
        deliveryType: "authenticated",
      });
    } catch {
      // Abaikan kegagalan cleanup aset orphan agar error DB asli tetap dilaporkan.
    }
    throw error;
  }
}

export type DeleteDocumentResult =
  | { ok: true }
  | { ok: false; statusCode: 403 | 404 | 409; message: string };

export async function deleteOrganizerDocument(
  userId: string,
  documentId: string,
  context: { ip?: string | null } = {},
  deps: OrganizerProfileDeps = {},
): Promise<DeleteDocumentResult> {
  const repo = deps.repo ?? prismaRepo;
  const doc = await repo.findDocumentWithOwner(documentId);
  if (!doc) {
    return { ok: false, statusCode: 404, message: "Dokumen tidak ditemukan." };
  }
  if (doc.organizerUserId !== userId) {
    return {
      ok: false,
      statusCode: 403,
      message: "Anda tidak berhak menghapus dokumen ini.",
    };
  }
  const now = (deps.now ?? (() => new Date()))();
  const canEditStatus =
    doc.verificationStatus === VerificationStatus.DRAFT ||
    doc.verificationStatus === VerificationStatus.REJECTED;
  const canDeleteExpiredApproved =
    doc.verificationStatus === VerificationStatus.APPROVED &&
    isDocumentRenewalEligible(doc.expiresAt, now);

  if (!canEditStatus && !canDeleteExpiredApproved) {
    return {
      ok: false,
      statusCode: 409,
      message: "Dokumen terkunci dan tidak dapat dihapus pada status ini.",
    };
  }

  await repo.deleteDocument(doc.id, userId, doc.organizerId, context.ip);
  const delFn = deps.deleteAsset ?? ((id, opts) => deleteCloudinaryAsset(id, opts));
  try {
    await delFn(doc.storageKey, {
      resourceType: doc.resourceType === "raw" ? "raw" : "image",
      deliveryType: "authenticated",
    });
  } catch {
    // Abaikan kegagalan penghapusan aset eksternal agar transaksi lokal tetap konsisten.
  }

  return { ok: true };
}

export type DocumentSignedUrlResult =
  | { ok: true; url: string; expiresInSeconds: number }
  | { ok: false; statusCode: 403 | 404 | 503; message: string };

export async function getOrganizerDocumentSignedUrl(
  actor: CurrentUser,
  documentId: string,
  context: { ip?: string | null } = {},
  deps: OrganizerProfileDeps = {},
): Promise<DocumentSignedUrlResult> {
  const repo = deps.repo ?? prismaRepo;
  const doc = await repo.findDocumentWithOwner(documentId);
  if (!doc) {
    return { ok: false, statusCode: 404, message: "Dokumen tidak ditemukan." };
  }

  const isOwner = doc.organizerUserId === actor.id;
  const isVerifierAdmin = hasAdminPermission(actor, "VERIFIER_MANAGE");
  if (!isOwner && !isVerifierAdmin) {
    return {
      ok: false,
      statusCode: 403,
      message: "Anda tidak memiliki izin mengakses dokumen privat ini.",
    };
  }

  const storageReady = (deps.isStorageConfigured ?? isCloudinaryConfigured)();
  if (!storageReady) {
    return {
      ok: false,
      statusCode: 503,
      message: "Penyimpanan dokumen privat belum dikonfigurasi.",
    };
  }

  const expiresInSeconds = 120;
  const signFn = deps.signDocumentUrl ?? generateSignedPrivateDocumentUrl;
  const url = signFn({
    publicId: doc.storageKey,
    resourceType: doc.resourceType === "raw" ? "raw" : "image",
    expiresInSeconds,
  });

  await repo.logDocumentAccess({
    actorId: actor.id,
    actorType: isVerifierAdmin ? AuditActorType.ADMIN : AuditActorType.USER,
    documentId: doc.id,
    organizerId: doc.organizerId,
    ip: context.ip,
  });

  return { ok: true, url, expiresInSeconds };
}
