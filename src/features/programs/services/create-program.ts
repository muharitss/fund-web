import "server-only";
import {
  AuditActorType,
  ProgramStatus,
  Role,
  VerificationStatus,
} from "@prisma/client";
import { PROGRAM_COVER_MAX_BYTES } from "@/config/program";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { isVerifiedOrganizerUser } from "@/features/organizers/services/organizer-profile";
import { CLOUDINARY_FOLDERS } from "@/lib/cloudinary/folders";
import {
  isCloudinaryConfigured,
  uploadImageToCloudinary,
  validateImageFile,
  type CloudinaryUploadResult,
} from "@/lib/cloudinary/upload";
import { prisma } from "@/lib/db/prisma";
import { sanitizeHtml } from "@/lib/utils/sanitize";
import { generateUniqueSlug } from "@/lib/utils/slug";
import { saveProgramSchema } from "@/lib/validations/program";

export interface CreateProgramRepository {
  findVerifiedOrganizerByUserId(userId: string): Promise<{
    id: string;
    userRole: Role;
    verificationStatus: VerificationStatus;
  } | null>;
  categoryExists(categoryId: string): Promise<boolean>;
  slugExists(slug: string): Promise<boolean>;
  createDraftProgram(input: {
    organizerId: string;
    userId: string;
    slug: string;
    title: string;
    categoryId: string;
    summary: string;
    description: string;
    coverImageUrl: string;
    coverImagePublicId: string | null;
    targetAmount: number;
    startDate: Date;
    endDate: Date | null;
    supportingDocUrl: string | null;
    ip?: string | null;
  }): Promise<{ id: string; slug: string }>;
}

const prismaRepo: CreateProgramRepository = {
  findVerifiedOrganizerByUserId: async (userId) => {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        organizerProfile: {
          select: { id: true, verificationStatus: true },
        },
      },
    });
    if (!user?.organizerProfile) return null;
    return {
      id: user.organizerProfile.id,
      userRole: user.role,
      verificationStatus: user.organizerProfile.verificationStatus,
    };
  },
  categoryExists: async (categoryId) => {
    const found = await prisma.programCategory.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    return Boolean(found);
  },
  slugExists: async (slug) => {
    const found = await prisma.program.findUnique({
      where: { slug },
      select: { id: true },
    });
    return Boolean(found);
  },
  createDraftProgram: (input) =>
    prisma.$transaction(async (tx) => {
      const program = await tx.program.create({
        data: {
          organizerId: input.organizerId,
          slug: input.slug,
          title: input.title,
          categoryId: input.categoryId,
          summary: input.summary,
          description: input.description,
          coverImageUrl: input.coverImageUrl,
          coverImagePublicId: input.coverImagePublicId,
          targetAmount: input.targetAmount,
          startDate: input.startDate,
          endDate: input.endDate,
          supportingDocUrl: input.supportingDocUrl,
          status: ProgramStatus.DRAFT,
        },
        select: { id: true, slug: true },
      });

      await writeAuditLog(tx, {
        actorId: input.userId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.PROGRAM_DRAFT_CREATED,
        entityType: "Program",
        entityId: program.id,
        after: {
          organizerId: input.organizerId,
          slug: program.slug,
          status: ProgramStatus.DRAFT,
          targetAmount: input.targetAmount,
        },
        ip: input.ip ?? null,
      });

      return program;
    }),
};

export interface CoverUploadInput {
  type: string;
  size: number;
  bytes: Uint8Array;
}

export type CreateProgramResult =
  | { ok: true; programId: string; slug: string }
  | {
      ok: false;
      statusCode: 400 | 403 | 503;
      message: string;
      fieldErrors?: Record<string, string>;
    };

export async function createOrganizerProgram(
  userId: string,
  rawInput: unknown,
  coverFile: CoverUploadInput | null,
  context: { ip?: string | null } = {},
  deps: {
    repo?: CreateProgramRepository;
    isStorageConfigured?: () => boolean;
    uploadCover?: (input: {
      bytes: Uint8Array;
      mimeType: string;
      folder: string;
    }) => Promise<CloudinaryUploadResult>;
  } = {},
): Promise<CreateProgramResult> {
  const repo = deps.repo ?? prismaRepo;
  const organizer = await repo.findVerifiedOrganizerByUserId(userId);
  if (
    !organizer ||
    !isVerifiedOrganizerUser(organizer.userRole, organizer.verificationStatus)
  ) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya organizer terverifikasi yang dapat membuat program.",
    };
  }

  const parsed = saveProgramSchema.safeParse(rawInput);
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
      message: "Data program belum lengkap atau tidak valid.",
      fieldErrors,
    };
  }

  const hasCategory = await repo.categoryExists(parsed.data.categoryId);
  if (!hasCategory) {
    return {
      ok: false,
      statusCode: 400,
      message: "Kategori program tidak ditemukan.",
      fieldErrors: { categoryId: "Kategori program tidak ditemukan." },
    };
  }

  let coverImageUrl = "";
  let coverImagePublicId: string | null = null;
  if (coverFile) {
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
      folder: `${CLOUDINARY_FOLDERS.programs}/${organizer.id}`,
    });
    coverImageUrl = uploaded.secureUrl;
    coverImagePublicId = uploaded.publicId;
  }

  const slug = await generateUniqueSlug(parsed.data.title, (candidate) =>
    repo.slugExists(candidate),
  );
  const sanitizedDescription = sanitizeHtml(parsed.data.description);

  const created = await repo.createDraftProgram({
    organizerId: organizer.id,
    userId,
    slug,
    title: parsed.data.title,
    categoryId: parsed.data.categoryId,
    summary: parsed.data.summary,
    description: sanitizedDescription,
    coverImageUrl,
    coverImagePublicId,
    targetAmount: parsed.data.targetAmount,
    startDate: new Date(parsed.data.startDate),
    endDate: parsed.data.endDate ? new Date(parsed.data.endDate) : null,
    supportingDocUrl: parsed.data.supportingDocUrl ?? null,
    ip: context.ip,
  });

  return { ok: true, programId: created.id, slug: created.slug };
}
