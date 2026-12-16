import "server-only";
import {
  OrganizerMemberRole,
  OrganizerMemberStatus,
  OrganizerType,
  Role,
  VerificationStatus,
} from "@prisma/client";
import type { z } from "zod";
import { PROGRAM_COVER_MAX_BYTES } from "@/config/program";
import { CLOUDINARY_FOLDERS } from "@/lib/cloudinary/folders";
import {
  isCloudinaryConfigured,
  uploadImageToCloudinary,
  validateImageFile,
  type CloudinaryUploadResult,
} from "@/lib/cloudinary/upload";
import { prisma } from "@/lib/db/prisma";

export class ProgramStatusConflictError extends Error {
  constructor(message = "Status program sudah berubah.") {
    super(message);
    this.name = "ProgramStatusConflictError";
  }
}

export interface CoverUploadInput {
  type: string;
  size: number;
  bytes: Uint8Array;
}

export function extractZodFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

export function isPrismaUniqueViolation(
  error: unknown,
  targetField: string,
): boolean {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002" &&
    "meta" in error
  ) {
    const meta = (error as { meta?: { target?: unknown } }).meta;
    if (Array.isArray(meta?.target)) {
      return meta.target.some((item) => String(item) === targetField);
    }
  }
  return false;
}

export async function findVerifiedOrganizerByUserId(userId: string): Promise<{
  id: string;
  userRole: Role;
  verificationStatus: VerificationStatus;
  memberRole?: OrganizerMemberRole;
} | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      organizerProfile: {
        select: { id: true, verificationStatus: true },
      },
      organizerMemberships: {
        where: {
          status: OrganizerMemberStatus.ACTIVE,
          organizer: {
            type: OrganizerType.INSTITUTION,
            verificationStatus: VerificationStatus.APPROVED,
          },
        },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: {
          memberRole: true,
          organizer: { select: { id: true, verificationStatus: true } },
        },
      },
    },
  });
  if (!user) return null;
  if (user.organizerProfile) {
    return {
      id: user.organizerProfile.id,
      userRole: user.role,
      verificationStatus: user.organizerProfile.verificationStatus,
      memberRole: OrganizerMemberRole.OWNER,
    };
  }
  const membership = user.organizerMemberships[0];
  if (!membership) return null;
  return {
    id: membership.organizer.id,
    userRole: Role.ORGANIZER,
    verificationStatus: membership.organizer.verificationStatus,
    memberRole: membership.memberRole,
  };
}

export type UploadProgramCoverResult =
  | { ok: true; secureUrl: string; publicId: string }
  | {
      ok: false;
      statusCode: 400 | 503;
      message: string;
      fieldErrors?: Record<string, string>;
    };

export async function uploadProgramCover(
  coverFile: CoverUploadInput,
  organizerId: string,
  deps: {
    isStorageConfigured?: () => boolean;
    uploadCover?: (input: {
      bytes: Uint8Array;
      mimeType: string;
      folder: string;
    }) => Promise<CloudinaryUploadResult>;
  } = {},
): Promise<UploadProgramCoverResult> {
  if (!(deps.isStorageConfigured ?? isCloudinaryConfigured)()) {
    return {
      ok: false,
      statusCode: 503,
      message: "Layanan unggah gambar belum dikonfigurasi.",
    };
  }
  const imgCheck = validateImageFile(
    coverFile,
    PROGRAM_COVER_MAX_BYTES,
    "gambar sampul",
  );
  if (!imgCheck.ok) {
    return {
      ok: false,
      statusCode: 400,
      message: imgCheck.message,
      fieldErrors: { cover: imgCheck.message },
    };
  }
  const uploadFn = deps.uploadCover ?? uploadImageToCloudinary;
  const uploaded = await uploadFn({
    bytes: coverFile.bytes,
    mimeType: imgCheck.mimeType,
    folder: `${CLOUDINARY_FOLDERS.programs}/${organizerId}`,
  });
  return {
    ok: true,
    secureUrl: uploaded.secureUrl,
    publicId: uploaded.publicId,
  };
}
