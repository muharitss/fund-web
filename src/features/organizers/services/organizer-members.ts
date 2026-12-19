import "server-only";
import {
  AuditActorType,
  NotificationCategory,
  OrganizerMemberRole,
  OrganizerMemberStatus,
  OrganizerType,
  Role,
  VerificationStatus,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { createNotification } from "@/features/notifications/services/notifications";
import {
  ACTIVE_VERIFIED_ORGANIZER_WHERE,
  isVerifiedOrganizerUser,
} from "@/features/organizers/services/organizer-profile";
import type { CurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import {
  inviteOrganizerMemberSchema,
  MAX_ACTIVE_ORGANIZER_MEMBERS,
  updateOrganizerMemberRoleSchema,
} from "@/lib/validations/organizer-member";

export type OrganizerPermission =
  | "VIEW_DASHBOARD"
  | "MANAGE_PROGRAMS"
  | "MANAGE_UPDATES"
  | "VIEW_FINANCE"
  | "MANAGE_WITHDRAWALS"
  | "MANAGE_PROFILE"
  | "MANAGE_TEAM";

const ROLE_PERMISSIONS: Record<OrganizerMemberRole, ReadonlySet<OrganizerPermission>> = {
  OWNER: new Set<OrganizerPermission>([
    "VIEW_DASHBOARD",
    "MANAGE_PROGRAMS",
    "MANAGE_UPDATES",
    "VIEW_FINANCE",
    "MANAGE_WITHDRAWALS",
    "MANAGE_PROFILE",
    "MANAGE_TEAM",
  ]),
  PROGRAM_EDITOR: new Set<OrganizerPermission>([
    "VIEW_DASHBOARD",
    "MANAGE_PROGRAMS",
    "MANAGE_UPDATES",
  ]),
  FINANCE_VIEWER: new Set<OrganizerPermission>([
    "VIEW_DASHBOARD",
    "VIEW_FINANCE",
  ]),
};

export function hasOrganizerPermission(
  memberRole: OrganizerMemberRole,
  permission: OrganizerPermission,
): boolean {
  return ROLE_PERMISSIONS[memberRole]?.has(permission) ?? false;
}

export interface OrganizerAccessContext {
  organizerId: string;
  organizerName: string;
  organizerType: OrganizerType;
  verificationStatus: VerificationStatus;
  memberRole: OrganizerMemberRole;
  isOwner: boolean;
}

export async function resolveOrganizerAccessForUser(
  userId: string,
  requiredPermission?: OrganizerPermission,
): Promise<OrganizerAccessContext | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      isActive: true,
      organizerProfile: {
        select: {
          id: true,
          name: true,
          type: true,
          verificationStatus: true,
        },
      },
      organizerMemberships: {
        where: {
          status: OrganizerMemberStatus.ACTIVE,
          organizer: {
            type: OrganizerType.INSTITUTION,
            ...ACTIVE_VERIFIED_ORGANIZER_WHERE,
          },
        },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: {
          memberRole: true,
          organizer: {
            select: {
              id: true,
              name: true,
              type: true,
              verificationStatus: true,
            },
          },
        },
      },
    },
  });

  if (!user || !user.isActive) return null;

  let access: OrganizerAccessContext | null = null;
  if (
    user.organizerProfile &&
    isVerifiedOrganizerUser(user.role, user.organizerProfile.verificationStatus)
  ) {
    access = {
      organizerId: user.organizerProfile.id,
      organizerName: user.organizerProfile.name,
      organizerType: user.organizerProfile.type,
      verificationStatus: user.organizerProfile.verificationStatus,
      memberRole: OrganizerMemberRole.OWNER,
      isOwner: true,
    };
  } else if (user.organizerMemberships[0]) {
    const membership = user.organizerMemberships[0];
    access = {
      organizerId: membership.organizer.id,
      organizerName: membership.organizer.name,
      organizerType: membership.organizer.type,
      verificationStatus: membership.organizer.verificationStatus,
      memberRole: membership.memberRole,
      isOwner: false,
    };
  }

  if (!access) return null;
  if (
    requiredPermission &&
    !hasOrganizerPermission(access.memberRole, requiredPermission)
  ) {
    return null;
  }
  return access;
}

export interface OrganizerMembersRepository {
  findOwnedOrganizer(userId: string): Promise<{
    id: string;
    name: string;
    type: OrganizerType;
    verificationStatus: VerificationStatus;
    userRole: Role;
  } | null>;
  findActiveUserByEmail(email: string): Promise<{
    id: string;
    name: string | null;
    email: string;
    isActive: boolean;
  } | null>;
  findMembershipByOrganizerAndUser(
    organizerId: string,
    userId: string,
  ): Promise<{ id: string; status: OrganizerMemberStatus } | null>;
  countNonRevokedMembers(organizerId: string): Promise<number>;
  inviteInTx(input: {
    existingMembershipId?: string;
    organizerId: string;
    organizerName: string;
    targetUserId: string;
    memberRole: OrganizerMemberRole;
    actorId: string;
    ip?: string | null;
  }): Promise<{ id: string } | { conflict: true; message: string }>;
  hasOtherActiveOrganizerAccess?(
    userId: string,
    excludeOrganizerId: string,
  ): Promise<boolean>;
  findMembershipById(membershipId: string): Promise<{
    id: string;
    organizerId: string;
    organizerName: string;
    organizerUserId: string;
    organizerType?: OrganizerType;
    organizerVerificationStatus?: VerificationStatus;
    organizerOwnerActive?: boolean;
    organizerOwnerRole?: Role;
    userId: string;
    memberRole: OrganizerMemberRole;
    status: OrganizerMemberStatus;
  } | null>;
  respondInvitationInTx(input: {
    membershipId: string;
    organizerId: string;
    organizerOwnerUserId: string;
    actorId: string;
    accept: boolean;
    ip?: string | null;
  }): Promise<void>;
  updateRoleInTx(input: {
    membershipId: string;
    organizerId: string;
    prevRole: OrganizerMemberRole;
    nextRole: OrganizerMemberRole;
    actorId: string;
    ip?: string | null;
  }): Promise<void>;
  revokeInTx(input: {
    membershipId: string;
    organizerId: string;
    targetUserId: string;
    organizerName: string;
    prevStatus: OrganizerMemberStatus;
    actorId: string;
    ip?: string | null;
  }): Promise<void>;
}

const prismaRepo: OrganizerMembersRepository = {
  async findOwnedOrganizer(userId) {
    const row = await prisma.organizerProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        name: true,
        type: true,
        verificationStatus: true,
        user: { select: { role: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      type: row.type,
      verificationStatus: row.verificationStatus,
      userRole: row.user.role,
    };
  },
  findActiveUserByEmail: (email) =>
    prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, isActive: true },
    }),
  findMembershipByOrganizerAndUser: (organizerId, userId) =>
    prisma.organizerMember.findUnique({
      where: { organizerId_userId: { organizerId, userId } },
      select: { id: true, status: true },
    }),
  countNonRevokedMembers: (organizerId) =>
    prisma.organizerMember.count({
      where: {
        organizerId,
        status: { in: [OrganizerMemberStatus.ACTIVE, OrganizerMemberStatus.INVITED] },
      },
    }),
  inviteInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "organizer_profiles" WHERE id = ${input.organizerId} FOR UPDATE`;

      const existing = await tx.organizerMember.findUnique({
        where: {
          organizerId_userId: {
            organizerId: input.organizerId,
            userId: input.targetUserId,
          },
        },
        select: { id: true, status: true },
      });
      if (
        existing &&
        (existing.status === OrganizerMemberStatus.ACTIVE ||
          existing.status === OrganizerMemberStatus.INVITED)
      ) {
        return {
          conflict: true as const,
          message: "Pengguna tersebut sudah tergabung atau sedang diundang ke tim.",
        };
      }

      const activeCount = await tx.organizerMember.count({
        where: {
          organizerId: input.organizerId,
          status: {
            in: [OrganizerMemberStatus.ACTIVE, OrganizerMemberStatus.INVITED],
          },
        },
      });
      if (activeCount >= MAX_ACTIVE_ORGANIZER_MEMBERS) {
        return {
          conflict: true as const,
          message: `Maksimal ${MAX_ACTIVE_ORGANIZER_MEMBERS} operator aktif/diundang per lembaga.`,
        };
      }

      const targetMembershipId = existing?.id ?? input.existingMembershipId;
      const saved = targetMembershipId
        ? await tx.organizerMember.update({
            where: { id: targetMembershipId },
            data: {
              memberRole: input.memberRole,
              invitedById: input.actorId,
              status: OrganizerMemberStatus.INVITED,
            },
            select: { id: true },
          })
        : await tx.organizerMember.create({
            data: {
              organizerId: input.organizerId,
              userId: input.targetUserId,
              memberRole: input.memberRole,
              invitedById: input.actorId,
              status: OrganizerMemberStatus.INVITED,
            },
            select: { id: true },
          });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.ORGANIZER_MEMBER_INVITED,
        entityType: "OrganizerMember",
        entityId: saved.id,
        after: {
          organizerId: input.organizerId,
          targetUserId: input.targetUserId,
          memberRole: input.memberRole,
          status: OrganizerMemberStatus.INVITED,
        },
        ip: input.ip ?? null,
      });

      await createNotification(tx, {
        userId: input.targetUserId,
        type: "ORGANIZER_TEAM_INVITED",
        category: NotificationCategory.SYSTEM,
        title: `Undangan Tim Operator ${input.organizerName}`,
        body: `Anda diundang menjadi operator lembaga "${input.organizerName}". Buka halaman Tim Operator untuk menerima atau menolak.`,
        actionUrl: "/organizer/tim",
      });

      return saved;
    }),
  async hasOtherActiveOrganizerAccess(userId, excludeOrganizerId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        organizerProfile: {
          select: { id: true, verificationStatus: true },
        },
        organizerMemberships: {
          where: {
            organizerId: { not: excludeOrganizerId },
            status: OrganizerMemberStatus.ACTIVE,
            organizer: {
              type: OrganizerType.INSTITUTION,
              ...ACTIVE_VERIFIED_ORGANIZER_WHERE,
            },
          },
          take: 1,
          select: { id: true },
        },
      },
    });
    if (!user) return false;
    if (
      user.organizerProfile &&
      user.organizerProfile.id !== excludeOrganizerId &&
      isVerifiedOrganizerUser(user.role, user.organizerProfile.verificationStatus)
    ) {
      return true;
    }
    return user.organizerMemberships.length > 0;
  },
  async findMembershipById(membershipId) {
    const row = await prisma.organizerMember.findUnique({
      where: { id: membershipId },
      select: {
        id: true,
        organizerId: true,
        userId: true,
        memberRole: true,
        status: true,
        organizer: {
          select: {
            name: true,
            userId: true,
            type: true,
            verificationStatus: true,
            user: { select: { isActive: true, role: true } },
          },
        },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      organizerId: row.organizerId,
      organizerName: row.organizer.name,
      organizerUserId: row.organizer.userId,
      organizerType: row.organizer.type,
      organizerVerificationStatus: row.organizer.verificationStatus,
      organizerOwnerActive: row.organizer.user.isActive,
      organizerOwnerRole: row.organizer.user.role,
      userId: row.userId,
      memberRole: row.memberRole,
      status: row.status,
    };
  },
  respondInvitationInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const nextStatus = input.accept
        ? OrganizerMemberStatus.ACTIVE
        : OrganizerMemberStatus.REVOKED;
      await tx.organizerMember.update({
        where: { id: input.membershipId },
        data: { status: nextStatus },
      });

      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.USER,
        action: input.accept
          ? AUDIT_ACTIONS.ORGANIZER_MEMBER_ACCEPTED
          : AUDIT_ACTIONS.ORGANIZER_MEMBER_DECLINED,
        entityType: "OrganizerMember",
        entityId: input.membershipId,
        before: { status: OrganizerMemberStatus.INVITED },
        after: { organizerId: input.organizerId, status: nextStatus },
        ip: input.ip ?? null,
      });

      await createNotification(tx, {
        userId: input.organizerOwnerUserId,
        type: input.accept
          ? "ORGANIZER_TEAM_JOINED"
          : "ORGANIZER_TEAM_DECLINED",
        category: NotificationCategory.SYSTEM,
        title: input.accept
          ? "Undangan Operator Diterima"
          : "Undangan Operator Ditolak",
        body: input.accept
          ? "Anggota tim operator baru telah menerima undangan dan aktif."
          : "Calon operator menolak undangan tim lembaga.",
        actionUrl: "/organizer/tim",
      });
    }),
  updateRoleInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.organizerMember.update({
        where: { id: input.membershipId },
        data: { memberRole: input.nextRole },
      });
      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.ORGANIZER_MEMBER_ROLE_UPDATED,
        entityType: "OrganizerMember",
        entityId: input.membershipId,
        before: { memberRole: input.prevRole },
        after: { memberRole: input.nextRole, organizerId: input.organizerId },
        ip: input.ip ?? null,
      });
    }),
  revokeInTx: (input) =>
    prisma.$transaction(async (tx) => {
      await tx.organizerMember.update({
        where: { id: input.membershipId },
        data: { status: OrganizerMemberStatus.REVOKED },
      });
      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.ORGANIZER_MEMBER_REVOKED,
        entityType: "OrganizerMember",
        entityId: input.membershipId,
        before: { status: input.prevStatus },
        after: {
          status: OrganizerMemberStatus.REVOKED,
          organizerId: input.organizerId,
        },
        ip: input.ip ?? null,
      });
      if (input.actorId !== input.targetUserId) {
        await createNotification(tx, {
          userId: input.targetUserId,
          type: "ORGANIZER_TEAM_REVOKED",
          category: NotificationCategory.SYSTEM,
          title: `Akses Operator ${input.organizerName} Dicabut`,
          body: `Keanggotaan tim operator Anda pada lembaga "${input.organizerName}" telah dicabut oleh pemilik utama.`,
          actionUrl: "/akun",
        });
      }
    }),
};

export async function inviteOrganizerMember(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: OrganizerMembersRepository } = {},
): Promise<
  | { ok: true; membershipId: string }
  | { ok: false; statusCode: 400 | 401 | 403 | 404 | 409; message: string }
> {
  if (!actor) {
    return { ok: false, statusCode: 401, message: "Autentikasi diperlukan." };
  }

  const parsed = inviteOrganizerMemberSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data undangan tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const organizer = await repo.findOwnedOrganizer(actor.id);
  if (
    !organizer ||
    !isVerifiedOrganizerUser(organizer.userRole, organizer.verificationStatus)
  ) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya pemilik utama organizer terverifikasi yang dapat mengundang tim.",
    };
  }

  if (organizer.type !== OrganizerType.INSTITUTION) {
    return {
      ok: false,
      statusCode: 403,
      message: "Fitur tim operator hanya tersedia untuk penyelenggara berbadan lembaga.",
    };
  }

  const targetUser = await repo.findActiveUserByEmail(parsed.data.email);
  if (!targetUser || !targetUser.isActive) {
    return {
      ok: false,
      statusCode: 404,
      message: "Akun pengguna aktif dengan email tersebut tidak ditemukan.",
    };
  }

  if (targetUser.id === actor.id) {
    return {
      ok: false,
      statusCode: 409,
      message: "Anda sudah menjadi pemilik utama lembaga ini.",
    };
  }

  const existing = await repo.findMembershipByOrganizerAndUser(
    organizer.id,
    targetUser.id,
  );
  if (
    existing &&
    (existing.status === OrganizerMemberStatus.ACTIVE ||
      existing.status === OrganizerMemberStatus.INVITED)
  ) {
    return {
      ok: false,
      statusCode: 409,
      message: "Pengguna tersebut sudah tergabung atau sedang diundang ke tim.",
    };
  }

  const activeCount = await repo.countNonRevokedMembers(organizer.id);
  if (activeCount >= MAX_ACTIVE_ORGANIZER_MEMBERS) {
    return {
      ok: false,
      statusCode: 409,
      message: `Maksimal ${MAX_ACTIVE_ORGANIZER_MEMBERS} operator aktif/diundang per lembaga.`,
    };
  }

  if (repo.hasOtherActiveOrganizerAccess) {
    const hasOther = await repo.hasOtherActiveOrganizerAccess(
      targetUser.id,
      organizer.id,
    );
    if (hasOther) {
      return {
        ok: false,
        statusCode: 409,
        message:
          "Pengguna sudah terhubung sebagai organizer atau operator aktif pada lembaga lain.",
      };
    }
  }

  const saved = await repo.inviteInTx({
    existingMembershipId: existing?.id,
    organizerId: organizer.id,
    organizerName: organizer.name,
    targetUserId: targetUser.id,
    memberRole: parsed.data.memberRole,
    actorId: actor.id,
    ip: options.ip,
  });

  if ("conflict" in saved) {
    return { ok: false, statusCode: 409, message: saved.message };
  }

  return { ok: true, membershipId: saved.id };
}

export async function respondOrganizerInvitation(
  actor: CurrentUser | null,
  membershipId: string,
  accept: boolean,
  options: { ip?: string | null } = {},
  deps: { repo?: OrganizerMembersRepository } = {},
): Promise<
  | { ok: true }
  | { ok: false; statusCode: 401 | 403 | 404 | 409; message: string }
> {
  if (!actor) {
    return { ok: false, statusCode: 401, message: "Autentikasi diperlukan." };
  }

  const repo = deps.repo ?? prismaRepo;
  const membership = await repo.findMembershipById(membershipId);
  if (!membership) {
    return { ok: false, statusCode: 404, message: "Undangan tidak ditemukan." };
  }
  if (membership.userId !== actor.id) {
    return { ok: false, statusCode: 403, message: "Akses undangan ditolak." };
  }
  if (membership.status !== OrganizerMemberStatus.INVITED) {
    return { ok: false, statusCode: 409, message: "Undangan sudah tidak berlaku." };
  }

  if (accept) {
    if (
      (membership.organizerVerificationStatus !== undefined &&
        membership.organizerVerificationStatus !== VerificationStatus.APPROVED) ||
      (membership.organizerType !== undefined &&
        membership.organizerType !== OrganizerType.INSTITUTION) ||
      membership.organizerOwnerActive === false ||
      (membership.organizerOwnerRole !== undefined &&
        membership.organizerOwnerRole !== Role.ORGANIZER &&
        membership.organizerOwnerRole !== Role.ADMIN)
    ) {
      return {
        ok: false,
        statusCode: 409,
        message: "Lembaga pengundang saat ini tidak aktif atau tidak memenuhi syarat tim operator.",
      };
    }

    if (repo.hasOtherActiveOrganizerAccess) {
      const hasOther = await repo.hasOtherActiveOrganizerAccess(
        actor.id,
        membership.organizerId,
      );
      if (hasOther) {
        return {
          ok: false,
          statusCode: 409,
          message: "Akun Anda sudah aktif sebagai organizer atau operator pada lembaga lain.",
        };
      }
    }
  }

  await repo.respondInvitationInTx({
    membershipId: membership.id,
    organizerId: membership.organizerId,
    organizerOwnerUserId: membership.organizerUserId,
    actorId: actor.id,
    accept,
    ip: options.ip,
  });
  return { ok: true };
}

export async function updateOrganizerMemberRole(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null } = {},
  deps: { repo?: OrganizerMembersRepository } = {},
): Promise<
  | { ok: true }
  | { ok: false; statusCode: 400 | 401 | 403 | 404 | 409; message: string }
> {
  if (!actor) {
    return { ok: false, statusCode: 401, message: "Autentikasi diperlukan." };
  }

  const parsed = updateOrganizerMemberRoleSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Peran operator tidak valid.",
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const membership = await repo.findMembershipById(parsed.data.membershipId);
  if (!membership) {
    return { ok: false, statusCode: 404, message: "Anggota tim tidak ditemukan." };
  }
  if (membership.organizerUserId !== actor.id) {
    return { ok: false, statusCode: 403, message: "Hanya pemilik utama yang dapat mengubah peran." };
  }
  if (membership.status === OrganizerMemberStatus.REVOKED) {
    return { ok: false, statusCode: 409, message: "Keanggotaan telah dicabut." };
  }

  await repo.updateRoleInTx({
    membershipId: membership.id,
    organizerId: membership.organizerId,
    prevRole: membership.memberRole,
    nextRole: parsed.data.memberRole,
    actorId: actor.id,
    ip: options.ip,
  });
  return { ok: true };
}

export async function revokeOrganizerMember(
  actor: CurrentUser | null,
  membershipId: string,
  options: { ip?: string | null } = {},
  deps: { repo?: OrganizerMembersRepository } = {},
): Promise<
  | { ok: true }
  | { ok: false; statusCode: 401 | 403 | 404 | 409; message: string }
> {
  if (!actor) {
    return { ok: false, statusCode: 401, message: "Autentikasi diperlukan." };
  }

  const repo = deps.repo ?? prismaRepo;
  const membership = await repo.findMembershipById(membershipId);
  if (!membership) {
    return { ok: false, statusCode: 404, message: "Anggota tim tidak ditemukan." };
  }
  if (membership.organizerUserId !== actor.id && membership.userId !== actor.id) {
    return { ok: false, statusCode: 403, message: "Akses pencabutan anggota ditolak." };
  }
  if (membership.status === OrganizerMemberStatus.REVOKED) {
    return { ok: false, statusCode: 409, message: "Akses anggota sudah dicabut." };
  }

  await repo.revokeInTx({
    membershipId: membership.id,
    organizerId: membership.organizerId,
    targetUserId: membership.userId,
    organizerName: membership.organizerName,
    prevStatus: membership.status,
    actorId: actor.id,
    ip: options.ip,
  });
  return { ok: true };
}

export async function getOrganizerTeamPageData(userId: string) {
  const [access, pendingInvitations] = await Promise.all([
    resolveOrganizerAccessForUser(userId),
    prisma.organizerMember.findMany({
      where: {
        userId,
        status: OrganizerMemberStatus.INVITED,
        organizer: {
          type: OrganizerType.INSTITUTION,
          ...ACTIVE_VERIFIED_ORGANIZER_WHERE,
        },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        memberRole: true,
        createdAt: true,
        organizer: { select: { id: true, name: true } },
      },
    }),
  ]);

  const members = access
    ? await prisma.organizerMember.findMany({
        where: { organizerId: access.organizerId },
        orderBy: [{ status: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          userId: true,
          memberRole: true,
          status: true,
          createdAt: true,
          user: { select: { name: true, email: true } },
        },
      })
    : [];

  return { access, pendingInvitations, members };
}
