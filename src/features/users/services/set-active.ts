import "server-only";
import { AuditActorType, Role } from "@prisma/client";
import { z } from "zod";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

const setActiveSchema = z.object({
  userId: z.string().trim().min(1),
  isActive: z.boolean(),
  reason: z
    .string()
    .trim()
    .min(10, "Alasan perubahan status akun minimal 10 karakter.")
    .max(500, "Alasan maksimal 500 karakter."),
});

export interface SetActiveRepository {
  findTarget(userId: string): Promise<{ id: string; role: Role; isActive: boolean } | null>;
  applyStatusInTx(input: {
    targetId: string;
    prevActive: boolean;
    nextActive: boolean;
    targetRole: Role;
    reason: string;
    actorId: string;
    ip?: string | null;
  }): Promise<{ ok: true } | { ok: false; statusCode: 409; message: string }>;
}

const prismaRepo: SetActiveRepository = {
  findTarget: (userId) =>
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, isActive: true },
    }),
  applyStatusInTx: (input) =>
    prisma.$transaction(async (tx) => {
      if (!input.nextActive && input.targetRole === Role.ADMIN) {
        const activeAdmins = await tx.user.count({
          where: { role: Role.ADMIN, isActive: true },
        });
        if (activeAdmins <= 1) {
          return {
            ok: false as const,
            statusCode: 409 as const,
            message: "Tidak dapat menonaktifkan admin aktif terakhir.",
          };
        }
      }

      await tx.user.update({
        where: { id: input.targetId },
        data: { isActive: input.nextActive },
      });

      if (!input.nextActive) {
        await tx.session.deleteMany({ where: { userId: input.targetId } });
      }

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: input.nextActive
          ? AUDIT_ACTIONS.USER_ACTIVATED
          : AUDIT_ACTIONS.USER_DEACTIVATED,
        entityType: "User",
        entityId: input.targetId,
        before: { isActive: input.prevActive },
        after: { isActive: input.nextActive, reason: input.reason },
        ip: input.ip ?? null,
      });

      return { ok: true as const };
    }),
};

export type SetActiveResult =
  | { ok: true }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string };

export async function setUserActiveStatus(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: SetActiveRepository } = {},
): Promise<SetActiveResult> {
  if (!actor || actor.role !== Role.ADMIN) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin yang dapat mengubah status aktif pengguna.",
    };
  }

  const parsed = setActiveSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data perubahan status tidak valid.",
    };
  }

  const { userId, isActive, reason } = parsed.data;
  if (actor.id === userId && !isActive) {
    return {
      ok: false,
      statusCode: 409,
      message: "Admin tidak dapat menonaktifkan dirinya sendiri.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const target = await repo.findTarget(userId);
  if (!target) {
    return { ok: false, statusCode: 404, message: "Pengguna tidak ditemukan." };
  }

  if (target.isActive === isActive) {
    return { ok: false, statusCode: 409, message: "Status aktif pengguna sudah sama." };
  }

  return repo.applyStatusInTx({
    targetId: target.id,
    prevActive: target.isActive,
    nextActive: isActive,
    targetRole: target.role,
    reason,
    actorId: actor.id,
    ip: options.ip,
  });
}
