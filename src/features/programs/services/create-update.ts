import "server-only";
import { AuditActorType, ProgramStatus } from "@prisma/client";
import {
  PROGRAM_UPDATE_DAILY_LIMIT,
  PROGRAM_UPDATE_IMAGE_MAX_BYTES,
  PROGRAM_UPDATE_MAX_IMAGES,
} from "@/config/program";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import {
  dispatchProgramUpdateNotifications,
  type ProgramBroadcastInput,
} from "@/features/notifications/services/dispatch-program-update";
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
import { programUpdateSchema } from "@/lib/validations/program-update";
import { extractZodFieldErrors } from "./program-helpers";

export interface UpdateImageInput {
  type: string;
  size: number;
  bytes: Uint8Array;
}

export interface CreateUpdateRepository {
  findOwnedProgram(
    organizerId: string,
    programId: string,
  ): Promise<{ id: string; status: ProgramStatus } | null>;
  countTodayUpdates(programId: string, since: Date): Promise<number>;
  createUpdateInTx(input: {
    programId: string;
    userId: string;
    title: string;
    content: string;
    imageUrls: string[];
    imagePublicIds: string[];
    publishedAt: Date;
    ip?: string | null;
  }): Promise<{ id: string }>;
}

const prismaRepo: CreateUpdateRepository = {
  findOwnedProgram: (organizerId, programId) =>
    prisma.program.findFirst({
      where: { id: programId, organizerId },
      select: { id: true, status: true },
    }),
  countTodayUpdates: (programId, since) =>
    prisma.programUpdate.count({
      where: {
        programId,
        createdAt: { gte: since },
      },
    }),
  createUpdateInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const update = await tx.programUpdate.create({
        data: {
          programId: input.programId,
          title: input.title,
          content: input.content,
          imageUrl: input.imageUrls[0] ?? null,
          imageUrls: input.imageUrls,
          imagePublicIds: input.imagePublicIds,
          publishedAt: input.publishedAt,
        },
        select: { id: true },
      });

      await writeAuditLog(tx, {
        actorId: input.userId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.PROGRAM_UPDATE_CREATED,
        entityType: "ProgramUpdate",
        entityId: update.id,
        after: {
          programId: input.programId,
          title: input.title,
          imageCount: input.imageUrls.length,
        },
        ip: input.ip ?? null,
      });

      return update;
    }),
};

export type CreateProgramUpdateResult =
  | { ok: true; updateId: string }
  | {
      ok: false;
      statusCode: 400 | 403 | 404 | 409 | 429 | 503;
      message: string;
      fieldErrors?: Record<string, string>;
    };

export async function createProgramUpdate(
  organizer: { id: string; userId: string },
  programId: string,
  rawInput: unknown,
  images: UpdateImageInput[] = [],
  context: { ip?: string | null } = {},
  deps: {
    repo?: CreateUpdateRepository;
    isStorageConfigured?: () => boolean;
    uploadImage?: (input: {
      bytes: Uint8Array;
      mimeType: string;
      folder: string;
    }) => Promise<CloudinaryUploadResult>;
    deleteAsset?: (publicId: string) => Promise<void>;
    now?: () => Date;
    onUpdatePublished?: (input: ProgramBroadcastInput) => Promise<unknown> | void;
  } = {},
): Promise<CreateProgramUpdateResult> {
  const repo = deps.repo ?? prismaRepo;
  const program = await repo.findOwnedProgram(organizer.id, programId);
  if (!program) {
    return { ok: false, statusCode: 404, message: "Program tidak ditemukan." };
  }

  if (
    program.status !== ProgramStatus.ACTIVE &&
    program.status !== ProgramStatus.COMPLETED
  ) {
    return {
      ok: false,
      statusCode: 409,
      message:
        "Kabar terbaru hanya dapat ditambahkan pada program yang berstatus Aktif atau Selesai.",
    };
  }

  const now = (deps.now ?? (() => new Date()))();
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const todayCount = await repo.countTodayUpdates(program.id, since);
  if (todayCount >= PROGRAM_UPDATE_DAILY_LIMIT) {
    return {
      ok: false,
      statusCode: 429,
      message: `Batas maksimal ${PROGRAM_UPDATE_DAILY_LIMIT} kabar per hari untuk program ini telah tercapai.`,
    };
  }

  const parsed = programUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: "Data kabar terbaru belum valid.",
      fieldErrors: extractZodFieldErrors(parsed.error),
    };
  }

  if (images.length > PROGRAM_UPDATE_MAX_IMAGES) {
    return {
      ok: false,
      statusCode: 400,
      message: `Maksimal ${PROGRAM_UPDATE_MAX_IMAGES} foto per kabar terbaru.`,
    };
  }

  const imageUrls: string[] = [];
  const imagePublicIds: string[] = [];

  if (images.length > 0) {
    if (!(deps.isStorageConfigured ?? isCloudinaryConfigured)()) {
      return {
        ok: false,
        statusCode: 503,
        message: "Layanan unggah gambar belum dikonfigurasi.",
      };
    }

    const validatedImages: Array<{ bytes: Uint8Array; mimeType: string }> = [];
    for (const image of images) {
      const check = validateImageFile(
        image,
        PROGRAM_UPDATE_IMAGE_MAX_BYTES,
        "foto kabar",
      );
      if (!check.ok) {
        return { ok: false, statusCode: 400, message: check.message };
      }
      validatedImages.push({ bytes: image.bytes, mimeType: check.mimeType });
    }

    const uploadFn = deps.uploadImage ?? uploadImageToCloudinary;
    const uploadedItems = await Promise.all(
      validatedImages.map((item) =>
        uploadFn({
          bytes: item.bytes,
          mimeType: item.mimeType,
          folder: `${CLOUDINARY_FOLDERS.updates}/${program.id}`,
        }),
      ),
    );
    for (const uploaded of uploadedItems) {
      imageUrls.push(uploaded.secureUrl);
      imagePublicIds.push(uploaded.publicId);
    }
  }

  let created: { id: string };
  try {
    created = await repo.createUpdateInTx({
      programId: program.id,
      userId: organizer.userId,
      title: parsed.data.title,
      content: sanitizeHtml(parsed.data.content),
      imageUrls,
      imagePublicIds,
      publishedAt: now,
      ip: context.ip,
    });
  } catch (error) {
    if (imagePublicIds.length > 0) {
      const delFn = deps.deleteAsset ?? ((id) => deleteCloudinaryAsset(id));
      await Promise.allSettled(imagePublicIds.map((publicId) => delFn(publicId)));
    }
    throw error;
  }

  const notifyUpdate =
    deps.onUpdatePublished ??
    (!deps.repo
      ? (payload: ProgramBroadcastInput) => dispatchProgramUpdateNotifications(payload)
      : undefined);
  if (notifyUpdate) {
    void Promise.resolve(
      notifyUpdate({
        kind: "PROGRAM_UPDATE",
        referenceId: created.id,
        programId: program.id,
        headline: parsed.data.title,
      }),
    ).catch((err) => {
      console.warn("[program-update] Gagal memicu broadcast kabar program", {
        updateId: created.id,
        error: err instanceof Error ? err.message : "unknown",
      });
    });
  }

  return { ok: true, updateId: created.id };
}
