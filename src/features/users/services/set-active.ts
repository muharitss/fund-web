import "server-only";
import { AdminSubRole, AuditActorType, Role } from "@prisma/client";
import { z } from "zod";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { suspendOrganizerActiveProgramsInTx } from "@/features/organizers/services/review-organizer";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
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
  findTarget(userId: string): Promise<{
    id: string;
    role: Role;
    adminSubRole?: AdminSubRole | null;
    isActive: boolean;
  } | null>;
  applyStatusInTx(input: {
    targetId: string;
    prevActive: boolean;
    nextActive: boolean;
    targetRole: Role;
    targetSubRole?: AdminSubRole | null;
    reason: string;
    actorId: string;
    ip?: string | null;
  }): Promise<{ ok: true } | { ok: false; statusCode: 409; message: string }>;
}

const prismaRepo: SetActiveRepository = {
  findTarget: (userId) =>
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, adminSubRole: true, isActive: true },
    }),
  applyStatusInTx: (input) =>
    prisma.$transaction(async (tx) => {
      if (!input.nextActive && input.targetRole === Role.ADMIN) {
        const isSuperAdmin =
          (input.targetSubRole ?? AdminSubRole.SUPER_ADMIN) === AdminSubRole.SUPER_ADMIN;
        if (isSuperAdmin) {
          const activeSuperAdmins = await tx.user.count({
            where: {
              role: Role.ADMIN,
              isActive: true,
              OR: [{ adminSubRole: AdminSubRole.SUPER_ADMIN }, { adminSubRole: null }],
            },
          });
          if (activeSuperAdmins <= 1) {
            return {
              ok: false as const,
              statusCode: 409 as const,
              message: "Tidak dapat menonaktifkan Super Admin aktif terakhir.",
            };
          }
        }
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
        data: input.nextActive
          ? { isActive: true }
          : { isActive: false, tokenVersion: { increment: 1 } },
      });

      if (!input.nextActive) {
        await tx.fundraiserProfile.updateMany({
          where: { userId: input.targetId, isActive: true },
          data: { isActive: false },
        });
        const org = await tx.organizerProfile.findUnique({
          where: { userId: input.targetId },
          select: { id: true },
        });
        if (org) {
          await suspendOrganizerActiveProgramsInTx(tx, {
            organizerId: org.id,
            actorId: input.actorId,
            reason: `Akun pemilik organizer dinonaktifkan admin: ${input.reason}`,
            ip: input.ip,
          });
        }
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
  if (!hasAdminPermission(actor, "USERS_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya Super Admin yang dapat mengubah status aktif pengguna.",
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
    targetSubRole: target.adminSubRole ?? null,
    reason,
    actorId: actor!.id,
    ip: options.ip,
  });
}
