import "server-only";
import { AuditActorType } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { deleteCloudinaryAsset } from "@/lib/cloudinary/upload";
import { prisma } from "@/lib/db/prisma";

export interface DeletableUpdateRecord {
  id: string;
  programId: string;
  title: string;
  imagePublicIds: string[];
  programOrganizerId: string | null;
}

export interface DeleteUpdateRepository {
  findById(updateId: string): Promise<DeletableUpdateRecord | null>;
  deleteInTx(input: {
    updateId: string;
    programId: string;
    title: string;
    userId: string;
    ip?: string | null;
  }): Promise<void>;
}

const prismaRepo: DeleteUpdateRepository = {
  findById: async (updateId) => {
    const row = await prisma.programUpdate.findUnique({
      where: { id: updateId },
      select: {
        id: true,
        programId: true,
        title: true,
        imagePublicIds: true,
        program: { select: { organizerId: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      programId: row.programId,
      title: row.title,
      imagePublicIds: row.imagePublicIds,
      programOrganizerId: row.program.organizerId,
    };
  },
  deleteInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.programUpdate.delete({ where: { id: input.updateId } });
      await writeAuditLog(tx, {
        actorId: input.userId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.PROGRAM_UPDATE_DELETED,
        entityType: "ProgramUpdate",
        entityId: input.updateId,
        before: {
          programId: input.programId,
          title: input.title,
        },
        ip: input.ip ?? null,
      });
    }),
};

export type DeleteProgramUpdateResult =
  | { ok: true }
  | { ok: false; statusCode: 403 | 404; message: string };

export async function deleteProgramUpdate(
  organizer: { id: string; userId: string },
  updateId: string,
  context: { ip?: string | null } = {},
  deps: {
    repo?: DeleteUpdateRepository;
    deleteAsset?: (publicId: string) => Promise<void>;
  } = {},
): Promise<DeleteProgramUpdateResult> {
  const repo = deps.repo ?? prismaRepo;
  const existing = await repo.findById(updateId);
  if (!existing) {
    return { ok: false, statusCode: 404, message: "Kabar program tidak ditemukan." };
  }
  if (existing.programOrganizerId !== organizer.id) {
    return {
      ok: false,
      statusCode: 403,
      message: "Anda tidak memiliki izin menghapus kabar program ini.",
    };
  }

  await repo.deleteInTx({
    updateId: existing.id,
    programId: existing.programId,
    title: existing.title,
    userId: organizer.userId,
    ip: context.ip,
  });

  const delFn = deps.deleteAsset ?? ((id) => deleteCloudinaryAsset(id));
  for (const publicId of existing.imagePublicIds) {
    try {
      await delFn(publicId);
    } catch {
      // Abaikan kegagalan cleanup gambar di Cloudinary.
    }
  }

  return { ok: true };
}
