import "server-only";
import { AuditActorType, ProgramStatus } from "@prisma/client";
import { PROGRAM_COVER_MAX_BYTES } from "@/config/program";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { CLOUDINARY_FOLDERS } from "@/lib/cloudinary/folders";
import {
  deleteCloudinaryAsset,
  isCloudinaryConfigured,
  uploadImageToCloudinary,
  validateImageFile,
  type CloudinaryUploadResult,
} from "@/lib/cloudinary/upload";
import { prisma } from "@/lib/db/prisma";
import { sanitizeHtml } from "@/lib/utils/sanitize";
import { saveProgramSchema } from "@/lib/validations/program";
import type { CoverUploadInput } from "./create-program";

export interface EditableProgramRecord {
  id: string;
  organizerId: string | null;
  slug: string;
  status: ProgramStatus;
  publishedAt: Date | null;
  coverImageUrl: string;
  coverImagePublicId: string | null;
}

export interface UpdateProgramRepository {
  findProgramById(programId: string): Promise<EditableProgramRecord | null>;
  categoryExists(categoryId: string): Promise<boolean>;
  updateProgramInTx(input: {
    programId: string;
    userId: string;
    prevStatus: ProgramStatus;
    nextStatus: ProgramStatus;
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
  }): Promise<void>;
}

const prismaRepo: UpdateProgramRepository = {
  findProgramById: (programId) =>
    prisma.program.findUnique({
      where: { id: programId },
      select: {
        id: true,
        organizerId: true,
        slug: true,
        status: true,
        publishedAt: true,
        coverImageUrl: true,
        coverImagePublicId: true,
      },
    }),
  categoryExists: async (categoryId) => {
    const found = await prisma.programCategory.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    return Boolean(found);
  },
  updateProgramInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.program.update({
        where: { id: input.programId },
        data: {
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
          status: input.nextStatus,
          rejectionReason:
            input.prevStatus === ProgramStatus.REJECTED ? null : undefined,
        },
      });

      await writeAuditLog(tx, {
        actorId: input.userId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.PROGRAM_UPDATED,
        entityType: "Program",
        entityId: input.programId,
        before: { status: input.prevStatus },
        after: {
          status: input.nextStatus,
          targetAmount: input.targetAmount,
        },
        ip: input.ip ?? null,
      });
    }),
};

export type UpdateProgramResult =
  | { ok: true }
  | {
      ok: false;
      statusCode: 400 | 403 | 404 | 409 | 503;
      message: string;
      fieldErrors?: Record<string, string>;
    };

export async function updateOrganizerProgram(
  organizer: { id: string; userId: string },
  programId: string,
  rawInput: unknown,
  coverFile: CoverUploadInput | null,
  context: { ip?: string | null } = {},
  deps: {
    repo?: UpdateProgramRepository;
    isStorageConfigured?: () => boolean;
    uploadCover?: (input: {
      bytes: Uint8Array;
      mimeType: string;
      folder: string;
    }) => Promise<CloudinaryUploadResult>;
    deleteCover?: (publicId: string) => Promise<void>;
  } = {},
): Promise<UpdateProgramResult> {
  const repo = deps.repo ?? prismaRepo;
  const program = await repo.findProgramById(programId);
  if (!program) {
    return { ok: false, statusCode: 404, message: "Program tidak ditemukan." };
  }

  if (program.organizerId !== organizer.id) {
    return {
      ok: false,
      statusCode: 403,
      message: "Anda tidak memiliki izin mengubah program ini.",
    };
  }

  if (
    program.status !== ProgramStatus.DRAFT &&
    program.status !== ProgramStatus.REJECTED
  ) {
    return {
      ok: false,
      statusCode: 409,
      message:
        "Program yang sedang ditinjau, aktif, atau selesai tidak dapat diubah field intinya.",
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
      message: "Data program belum valid.",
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

  let coverImageUrl = program.coverImageUrl;
  let coverImagePublicId = program.coverImagePublicId;
  const oldPublicId = program.coverImagePublicId;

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

  const nextStatus =
    program.status === ProgramStatus.REJECTED
      ? ProgramStatus.DRAFT
      : program.status;

  await repo.updateProgramInTx({
    programId: program.id,
    userId: organizer.userId,
    prevStatus: program.status,
    nextStatus,
    title: parsed.data.title,
    categoryId: parsed.data.categoryId,
    summary: parsed.data.summary,
    description: sanitizeHtml(parsed.data.description),
    coverImageUrl,
    coverImagePublicId,
    targetAmount: parsed.data.targetAmount,
    startDate: new Date(parsed.data.startDate),
    endDate: parsed.data.endDate ? new Date(parsed.data.endDate) : null,
    supportingDocUrl: parsed.data.supportingDocUrl ?? null,
    ip: context.ip,
  });

  if (coverFile && oldPublicId && oldPublicId !== coverImagePublicId) {
    try {
      await (deps.deleteCover ?? ((id) => deleteCloudinaryAsset(id)))(oldPublicId);
    } catch {
      // Abaikan kegagalan cleanup gambar lama.
    }
  }

  return { ok: true };
}
