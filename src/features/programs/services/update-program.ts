import "server-only";
import { AuditActorType, ProgramStatus } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import {
  deleteCloudinaryAsset,
  type CloudinaryUploadResult,
} from "@/lib/cloudinary/upload";
import { prisma } from "@/lib/db/prisma";
import { parseJakartaDateBoundary } from "@/lib/utils/format";
import { sanitizeHtml } from "@/lib/utils/sanitize";
import { saveProgramSchema } from "@/lib/validations/program";
import {
  parsePackagesJson,
  type ProgramPackageInput,
} from "@/lib/validations/program-package";
import { syncProgramPackagesInTx } from "./program-packages";
import {
  extractZodFieldErrors,
  ProgramStatusConflictError,
  uploadProgramCover,
  type CoverUploadInput,
} from "./program-helpers";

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
    packages?: ProgramPackageInput[];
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
      const updated = await tx.program.updateMany({
        where: { id: input.programId, status: input.prevStatus },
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
      if (updated.count === 0) {
        throw new ProgramStatusConflictError();
      }

      if (input.packages !== undefined) {
        await syncProgramPackagesInTx(tx, input.programId, input.packages);
      }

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
  context: { ip?: string | null; packagesJson?: unknown } = {},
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
    return {
      ok: false,
      statusCode: 400,
      message: "Data program belum valid.",
      fieldErrors: extractZodFieldErrors(parsed.error),
    };
  }

  const parsedPackages = parsePackagesJson(context.packagesJson);
  if (!parsedPackages.ok) {
    return {
      ok: false,
      statusCode: 400,
      message: parsedPackages.message,
      fieldErrors: { packages: parsedPackages.message },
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
    const uploaded = await uploadProgramCover(coverFile, organizer.id, deps);
    if (!uploaded.ok) {
      return uploaded;
    }
    coverImageUrl = uploaded.secureUrl;
    coverImagePublicId = uploaded.publicId;
  }

  const nextStatus =
    program.status === ProgramStatus.REJECTED
      ? ProgramStatus.DRAFT
      : program.status;
  const deleteCoverFn =
    deps.deleteCover ?? ((id: string) => deleteCloudinaryAsset(id));

  try {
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
      startDate: parseJakartaDateBoundary(parsed.data.startDate, "start"),
      endDate: parsed.data.endDate
        ? parseJakartaDateBoundary(parsed.data.endDate, "end")
        : null,
      supportingDocUrl: parsed.data.supportingDocUrl ?? null,
      packages: parsedPackages.packages,
      ip: context.ip,
    });
  } catch (error) {
    if (coverFile && coverImagePublicId && coverImagePublicId !== oldPublicId) {
      try {
        await deleteCoverFn(coverImagePublicId);
      } catch {
        // Abaikan kegagalan cleanup gambar baru yang batal disimpan.
      }
    }
    if (error instanceof ProgramStatusConflictError) {
      return {
        ok: false,
        statusCode: 409,
        message: "Status program sudah berubah dan tidak lagi dapat diubah.",
      };
    }
    throw error;
  }

  if (coverFile && oldPublicId && oldPublicId !== coverImagePublicId) {
    try {
      await deleteCoverFn(oldPublicId);
    } catch {
      // Abaikan kegagalan cleanup gambar lama.
    }
  }

  return { ok: true };
}
