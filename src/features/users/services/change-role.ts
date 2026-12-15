import "server-only";
import { AuditActorType, Role, VerificationStatus } from "@prisma/client";
import { z } from "zod";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db/prisma";

const changeRoleSchema = z.object({
  userId: z.string().trim().min(1),
  newRole: z.nativeEnum(Role),
  reason: z
    .string()
    .trim()
    .min(10, "Alasan perubahan role minimal 10 karakter.")
    .max(500, "Alasan maksimal 500 karakter."),
  adminPassword: z.string().max(72).optional(),
});

export interface ChangeRoleTarget {
  id: string;
  role: Role;
  isActive: boolean;
  hasApprovedOrganizer: boolean;
  hasFundraiserProfile: boolean;
}

export interface ChangeRoleRepository {
  findTarget(userId: string): Promise<ChangeRoleTarget | null>;
  findActorPasswordHash(actorId: string): Promise<string | null>;
  applyRoleChangeInTx(input: {
    targetId: string;
    prevRole: Role;
    newRole: Role;
    reason: string;
    warning?: string;
    actorId: string;
    ip?: string | null;
  }): Promise<{ ok: true } | { ok: false; statusCode: 409; message: string }>;
}

const prismaRepo: ChangeRoleRepository = {
  async findTarget(userId) {
    const row = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        isActive: true,
        organizerProfile: { select: { verificationStatus: true } },
        fundraiserProfile: { select: { id: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      role: row.role,
      isActive: row.isActive,
      hasApprovedOrganizer:
        row.organizerProfile?.verificationStatus === VerificationStatus.APPROVED,
      hasFundraiserProfile: Boolean(row.fundraiserProfile),
    };
  },
  async findActorPasswordHash(actorId) {
    const actor = await prisma.user.findUnique({
      where: { id: actorId },
      select: { passwordHash: true },
    });
    return actor?.passwordHash ?? null;
  },
  applyRoleChangeInTx: (input) =>
    prisma.$transaction(async (tx) => {
      if (input.prevRole === Role.ADMIN && input.newRole !== Role.ADMIN) {
        const activeAdmins = await tx.user.count({
          where: { role: Role.ADMIN, isActive: true },
        });
        if (activeAdmins <= 1) {
          return {
            ok: false as const,
            statusCode: 409 as const,
            message: "Tidak dapat menurunkan admin aktif terakhir.",
          };
        }
      }

      await tx.user.update({
        where: { id: input.targetId },
        data: { role: input.newRole },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.USER_ROLE_CHANGED,
        entityType: "User",
        entityId: input.targetId,
        before: { role: input.prevRole },
        after: {
          role: input.newRole,
          reason: input.reason,
          ...(input.warning ? { warning: input.warning } : {}),
        },
        ip: input.ip ?? null,
      });

      return { ok: true as const };
    }),
};

export type ChangeRoleResult =
  | { ok: true; warning?: string }
  | { ok: false; statusCode: 400 | 403 | 404 | 409; message: string };

export async function changeUserRole(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: {
    repo?: ChangeRoleRepository;
    verifyPasswordFn?: typeof verifyPassword;
  } = {},
): Promise<ChangeRoleResult> {
  if (!actor || actor.role !== Role.ADMIN) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin yang dapat mengubah role pengguna.",
    };
  }

  const parsed = changeRoleSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Input perubahan role tidak valid.",
    };
  }

  const { userId, newRole, reason, adminPassword } = parsed.data;
  if (actor.id === userId && newRole !== Role.ADMIN) {
    return {
      ok: false,
      statusCode: 409,
      message: "Admin tidak dapat menurunkan role dirinya sendiri.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const target = await repo.findTarget(userId);
  if (!target) {
    return { ok: false, statusCode: 404, message: "Pengguna tidak ditemukan." };
  }

  if (target.role === newRole) {
    return { ok: false, statusCode: 409, message: "Role pengguna sudah sama." };
  }

  if (newRole === Role.ADMIN) {
    if (!adminPassword?.trim()) {
      return {
        ok: false,
        statusCode: 400,
        message: "Memberikan role ADMIN memerlukan konfirmasi ulang password admin.",
      };
    }
    const hash = await repo.findActorPasswordHash(actor.id);
    const verifyFn = deps.verifyPasswordFn ?? verifyPassword;
    const valid = hash ? await verifyFn(adminPassword, hash) : false;
    if (!valid) {
      return {
        ok: false,
        statusCode: 403,
        message: "Konfirmasi password admin tidak cocok.",
      };
    }
  }

  let warning: string | undefined;
  if (newRole === Role.ORGANIZER && !target.hasApprovedOrganizer) {
    warning =
      "Role diubah ke ORGANIZER secara manual, tetapi profil organizer belum terverifikasi/tidak ada.";
  } else if (newRole === Role.FUNDRAISER && !target.hasFundraiserProfile) {
    warning =
      "Role diubah ke FUNDRAISER secara manual, tetapi profil fundraiser belum tersedia.";
  }

  const applied = await repo.applyRoleChangeInTx({
    targetId: target.id,
    prevRole: target.role,
    newRole,
    reason,
    warning,
    actorId: actor.id,
    ip: options.ip,
  });

  if (!applied.ok) return applied;
  return { ok: true, warning };
}
