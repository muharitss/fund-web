import "server-only";
import {
  AdminSubRole,
  AuditActorType,
  OrganizerMemberStatus,
  Role,
  VerificationStatus,
} from "@prisma/client";
import { z } from "zod";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { verifyPassword } from "@/lib/auth/password";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";

const changeRoleSchema = z.object({
  userId: z.string().trim().min(1),
  newRole: z.nativeEnum(Role),
  adminSubRole: z.nativeEnum(AdminSubRole).optional(),
  reason: z
    .string()
    .trim()
    .min(10, "Alasan perubahan role minimal 10 karakter.")
    .max(500, "Alasan maksimal 500 karakter."),
  adminPassword: z.string().max(72).optional(),
});

const changeSubRoleSchema = z.object({
  userId: z.string().trim().min(1),
  newSubRole: z.nativeEnum(AdminSubRole),
  reason: z
    .string()
    .trim()
    .min(10, "Alasan perubahan sub-role minimal 10 karakter.")
    .max(500, "Alasan maksimal 500 karakter."),
});

export interface ChangeRoleTarget {
  id: string;
  role: Role;
  adminSubRole?: AdminSubRole | null;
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
    prevSubRole?: AdminSubRole | null;
    newSubRole?: AdminSubRole | null;
    reason: string;
    warning?: string;
    actorId: string;
    ip?: string | null;
  }): Promise<{ ok: true } | { ok: false; statusCode: 409; message: string }>;
  applySubRoleChangeInTx?: (input: {
    targetId: string;
    prevSubRole: AdminSubRole;
    newSubRole: AdminSubRole;
    reason: string;
    actorId: string;
    ip?: string | null;
  }) => Promise<{ ok: true } | { ok: false; statusCode: 409; message: string }>;
}

const LAST_SUPER_ADMIN_WHERE = {
  role: Role.ADMIN,
  isActive: true,
  OR: [{ adminSubRole: AdminSubRole.SUPER_ADMIN }, { adminSubRole: null }],
};

const prismaRepo: ChangeRoleRepository = {
  async findTarget(userId) {
    const row = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        adminSubRole: true,
        isActive: true,
        organizerProfile: { select: { verificationStatus: true } },
        fundraiserProfile: { select: { id: true, isActive: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      role: row.role,
      adminSubRole: row.adminSubRole,
      isActive: row.isActive,
      hasApprovedOrganizer:
        row.organizerProfile?.verificationStatus === VerificationStatus.APPROVED,
      hasFundraiserProfile: Boolean(row.fundraiserProfile?.isActive),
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
        const isSuperAdmin =
          (input.prevSubRole ?? AdminSubRole.SUPER_ADMIN) === AdminSubRole.SUPER_ADMIN;
        if (isSuperAdmin) {
          const activeSuperAdmins = await tx.user.count({
            where: LAST_SUPER_ADMIN_WHERE,
          });
          if (activeSuperAdmins <= 1) {
            return {
              ok: false as const,
              statusCode: 409 as const,
              message: "Tidak dapat menurunkan Super Admin aktif terakhir.",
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
            message: "Tidak dapat menurunkan admin aktif terakhir.",
          };
        }
      }

      const nextSubRole =
        input.newRole === Role.ADMIN
          ? (input.newSubRole ?? AdminSubRole.SUPER_ADMIN)
          : null;

      await tx.user.update({
        where: { id: input.targetId },
        data: {
          role: input.newRole,
          adminSubRole: nextSubRole,
          tokenVersion: { increment: 1 },
        },
      });

      // Turun ke USER mencabut status aktif fundraiser (ORGANIZER/ADMIN tetap boleh memiliki profil fundraiser).
      if (input.newRole === Role.USER) {
        await tx.fundraiserProfile.updateMany({
          where: { userId: input.targetId, isActive: true },
          data: { isActive: false },
        });
      }

      if (
        input.prevRole === Role.ORGANIZER &&
        input.newRole !== Role.ORGANIZER &&
        input.newRole !== Role.ADMIN
      ) {
        const organizer = await tx.organizerProfile.findUnique({
          where: { userId: input.targetId },
          select: { id: true, verificationStatus: true },
        });
        if (organizer && organizer.verificationStatus === VerificationStatus.APPROVED) {
          await tx.organizerProfile.update({
            where: { id: organizer.id },
            data: {
              verificationStatus: VerificationStatus.REJECTED,
              rejectionReason: `Role organizer diturunkan admin: ${input.reason}`,
            },
          });
          await tx.organizerMember.updateMany({
            where: {
              organizerId: organizer.id,
              status: {
                in: [OrganizerMemberStatus.ACTIVE, OrganizerMemberStatus.INVITED],
              },
            },
            data: { status: OrganizerMemberStatus.REVOKED },
          });
        }
      }

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.USER_ROLE_CHANGED,
        entityType: "User",
        entityId: input.targetId,
        before: {
          role: input.prevRole,
          ...(input.prevRole === Role.ADMIN
            ? { adminSubRole: input.prevSubRole ?? AdminSubRole.SUPER_ADMIN }
            : {}),
        },
        after: {
          role: input.newRole,
          ...(nextSubRole ? { adminSubRole: nextSubRole } : {}),
          reason: input.reason,
          ...(input.warning ? { warning: input.warning } : {}),
        },
        ip: input.ip ?? null,
      });

      return { ok: true as const };
    }),
  applySubRoleChangeInTx: (input) =>
    prisma.$transaction(async (tx) => {
      if (
        input.prevSubRole === AdminSubRole.SUPER_ADMIN &&
        input.newSubRole !== AdminSubRole.SUPER_ADMIN
      ) {
        const activeSuperAdmins = await tx.user.count({
          where: LAST_SUPER_ADMIN_WHERE,
        });
        if (activeSuperAdmins <= 1) {
          return {
            ok: false as const,
            statusCode: 409 as const,
            message: "Tidak dapat mencabut hak Super Admin aktif terakhir.",
          };
        }
      }

      await tx.user.update({
        where: { id: input.targetId },
        data: {
          adminSubRole: input.newSubRole,
          tokenVersion: { increment: 1 },
        },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.ADMIN_SUBROLE_CHANGED,
        entityType: "User",
        entityId: input.targetId,
        before: { adminSubRole: input.prevSubRole },
        after: { adminSubRole: input.newSubRole, reason: input.reason },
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
  if (!hasAdminPermission(actor, "USERS_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya Super Admin yang dapat mengubah role pengguna.",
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

  const { userId, newRole, adminSubRole, reason, adminPassword } = parsed.data;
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
    prevSubRole: target.adminSubRole ?? null,
    newSubRole: newRole === Role.ADMIN ? (adminSubRole ?? AdminSubRole.SUPER_ADMIN) : null,
    reason,
    warning,
    actorId: actor.id,
    ip: options.ip,
  });

  if (!applied.ok) return applied;
  return { ok: true, warning };
}

export async function changeAdminSubRole(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: ChangeRoleRepository } = {},
): Promise<ChangeRoleResult> {
  if (!hasAdminPermission(actor, "USERS_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya Super Admin yang dapat mengubah sub-role admin.",
    };
  }

  const parsed = changeSubRoleSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message:
        parsed.error.issues[0]?.message ?? "Input perubahan sub-role tidak valid.",
    };
  }

  const { userId, newSubRole, reason } = parsed.data;
  if (actor?.id === userId && newSubRole !== AdminSubRole.SUPER_ADMIN) {
    return {
      ok: false,
      statusCode: 409,
      message: "Super Admin tidak dapat menurunkan sub-role dirinya sendiri.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const target = await repo.findTarget(userId);
  if (!target) {
    return { ok: false, statusCode: 404, message: "Pengguna tidak ditemukan." };
  }
  if (target.role !== Role.ADMIN) {
    return {
      ok: false,
      statusCode: 409,
      message: "Sub-role hanya berlaku untuk pengguna dengan role ADMIN.",
    };
  }

  const prevSubRole = target.adminSubRole ?? AdminSubRole.SUPER_ADMIN;
  if (prevSubRole === newSubRole) {
    return { ok: false, statusCode: 409, message: "Sub-role admin sudah sama." };
  }

  const applyFn = repo.applySubRoleChangeInTx ?? prismaRepo.applySubRoleChangeInTx!;
  return applyFn({
    targetId: target.id,
    prevSubRole,
    newSubRole,
    reason,
    actorId: actor!.id,
    ip: options.ip,
  });
}
