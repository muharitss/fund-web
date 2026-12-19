import "server-only";
import {
  AdminSubRole,
  DonationStatus,
  FundraiserApplicationStatus,
  OrganizerMemberStatus,
  OrganizerType,
  PrayerStatus,
  ProgramReportStatus,
  ProgramStatus,
  Role,
  VerificationStatus,
  WithdrawalStatus,
} from "@prisma/client";
import {
  getVisibleAdminNavItems,
  type AdminNavItem,
} from "@/config/admin-navigation";
import {
  getFundraiserDashboard,
  type FundraiserDashboardData,
} from "@/features/fundraisers/services/get-fundraiser-stats";
import {
  getOrganizerOperationalAlerts,
  type OrganizerOperationalAlert,
} from "@/features/organizers/services/get-organizer-alerts";
import {
  hasOrganizerPermission,
  resolveOrganizerAccessForUser,
  type OrganizerAccessContext,
} from "@/features/organizers/services/organizer-members";
import {
  getOrganizerDashboardSummary,
  type OrganizerDashboardSummary,
} from "@/features/programs/services/list-organizer-programs";
import type { CurrentUser } from "@/lib/auth/guards";
import {
  ADMIN_SUB_ROLE_DESCRIPTIONS,
  ADMIN_SUB_ROLE_LABELS,
  hasAdminPermission,
  resolveAdminSubRole,
} from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";

export type AccountViewKind = "admin" | "organizer" | "fundraiser" | "user";

export function canApplyAsOrganizer(role: Role): boolean {
  return role !== Role.ADMIN;
}

export function canApplyAsFundraiser(role: Role): boolean {
  return role !== Role.ADMIN;
}

export function resolveAccountViewKind(input: {
  role: Role;
  hasActiveOrganizerAccess: boolean;
  hasActiveFundraiserProfile: boolean;
}): AccountViewKind {
  if (input.role === Role.ADMIN) return "admin";
  if (input.role === Role.ORGANIZER || input.hasActiveOrganizerAccess) {
    return "organizer";
  }
  if (input.role === Role.FUNDRAISER || input.hasActiveFundraiserProfile) {
    return "fundraiser";
  }
  return "user";
}

export interface AdminQueueSummary {
  key: string;
  label: string;
  count: number;
  href: string;
}

export interface AdminAccountRoleContext {
  kind: "admin";
  subRole: AdminSubRole;
  subRoleLabel: string;
  subRoleDescription: string;
  queues: AdminQueueSummary[];
  quickLinks: AdminNavItem[];
}

export interface OrganizerAccountRoleContext {
  kind: "organizer";
  access: OrganizerAccessContext | null;
  ownProfile: {
    id: string;
    name: string;
    type: OrganizerType;
    verificationStatus: VerificationStatus;
    rejectionReason: string | null;
  } | null;
  summary: OrganizerDashboardSummary | null;
  alerts: OrganizerOperationalAlert[];
  permissions: {
    canManagePrograms: boolean;
    canViewFinance: boolean;
    canManageTeam: boolean;
    isOwner: boolean;
  };
  pendingTeamInviteCount: number;
  hasActiveFundraiser: boolean;
}

export interface FundraiserAccountRoleContext {
  kind: "fundraiser";
  dashboard: FundraiserDashboardData | null;
  isInactiveProfile: boolean;
  organizerProfileStatus: VerificationStatus | null;
  pendingTeamInviteCount: number;
}

export interface UserAccountRoleContext {
  kind: "user";
  organizerProfileStatus: VerificationStatus | null;
  pendingTeamInviteCount: number;
  hasInactiveFundraiserProfile: boolean;
  latestFundraiserAppStatus: FundraiserApplicationStatus | null;
}

export type AccountRoleContext =
  | AdminAccountRoleContext
  | OrganizerAccountRoleContext
  | FundraiserAccountRoleContext
  | UserAccountRoleContext;

export async function getAccountRoleContext(
  user: CurrentUser,
): Promise<AccountRoleContext> {
  if (user.role === Role.ADMIN) {
    const subRole = resolveAdminSubRole(user) ?? AdminSubRole.SUPER_ADMIN;
    const queueTasks: Array<Promise<AdminQueueSummary>> = [];

    if (hasAdminPermission(user, "VERIFIER_MANAGE")) {
      queueTasks.push(
        prisma.program
          .count({ where: { status: ProgramStatus.PENDING } })
          .then((count) => ({
            key: "pending-programs",
            label: "Program Review",
            count,
            href: "/admin/program?status=PENDING",
          })),
        prisma.organizerProfile
          .count({ where: { verificationStatus: VerificationStatus.SUBMITTED } })
          .then((count) => ({
            key: "pending-organizers",
            label: "Verifikasi Organizer",
            count,
            href: "/admin/organizer?status=SUBMITTED",
          })),
        prisma.fundraiserApplication
          .count({ where: { status: FundraiserApplicationStatus.PENDING } })
          .then((count) => ({
            key: "pending-fundraisers",
            label: "Pengajuan Fundraiser",
            count,
            href: "/admin/fundraiser?status=PENDING",
          })),
        prisma.programReport
          .count({ where: { status: ProgramReportStatus.OPEN } })
          .then((count) => ({
            key: "open-reports",
            label: "Aduan Program",
            count,
            href: "/admin/aduan?status=OPEN",
          })),
      );
    }

    if (hasAdminPermission(user, "FINANCE_VIEW")) {
      queueTasks.push(
        prisma.withdrawal
          .count({ where: { status: WithdrawalStatus.PENDING } })
          .then((count) => ({
            key: "pending-withdrawals",
            label: "Pencairan Pending",
            count,
            href: "/admin/pencairan?status=PENDING",
          })),
      );
    }

    if (hasAdminPermission(user, "MODERATOR_MANAGE")) {
      queueTasks.push(
        prisma.donationPrayer
          .count({
            where: {
              status: PrayerStatus.PENDING,
              donation: { status: DonationStatus.PAID },
            },
          })
          .then((count) => ({
            key: "pending-prayers",
            label: "Moderasi Doa",
            count,
            href: "/admin/doa?status=PENDING",
          })),
      );
    }

    const queues = await Promise.all(queueTasks);
    const quickLinks = getVisibleAdminNavItems(subRole).filter(
      (item) => item.href !== "/admin",
    );

    return {
      kind: "admin",
      subRole,
      subRoleLabel: ADMIN_SUB_ROLE_LABELS[subRole],
      subRoleDescription: ADMIN_SUB_ROLE_DESCRIPTIONS[subRole],
      queues,
      quickLinks,
    };
  }

  const [
    ownProfile,
    access,
    pendingTeamInviteCount,
    fundraiserProfile,
    latestFundraiserApp,
  ] = await Promise.all([
    prisma.organizerProfile.findUnique({
      where: { userId: user.id },
      select: {
        id: true,
        name: true,
        type: true,
        verificationStatus: true,
        rejectionReason: true,
      },
    }),
    resolveOrganizerAccessForUser(user.id),
    prisma.organizerMember.count({
      where: {
        userId: user.id,
        status: OrganizerMemberStatus.INVITED,
        organizer: {
          type: OrganizerType.INSTITUTION,
          verificationStatus: VerificationStatus.APPROVED,
          user: { isActive: true },
        },
      },
    }),
    prisma.fundraiserProfile.findUnique({
      where: { userId: user.id },
      select: { id: true, isActive: true },
    }),
    prisma.fundraiserApplication.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { status: true },
    }),
  ]);

  const kind = resolveAccountViewKind({
    role: user.role,
    hasActiveOrganizerAccess: Boolean(access),
    hasActiveFundraiserProfile: Boolean(fundraiserProfile?.isActive),
  });

  if (kind === "organizer") {
    let summary: OrganizerDashboardSummary | null = null;
    let alerts: OrganizerOperationalAlert[] = [];
    const canManagePrograms = access
      ? hasOrganizerPermission(access.memberRole, "MANAGE_PROGRAMS")
      : false;
    const canViewFinance = access
      ? hasOrganizerPermission(access.memberRole, "VIEW_FINANCE")
      : false;
    const canManageTeam = access
      ? hasOrganizerPermission(access.memberRole, "MANAGE_TEAM")
      : false;
    const isOwner = access ? access.isOwner : false;

    if (access) {
      const [loadedSummary, loadedAlerts] = await Promise.all([
        getOrganizerDashboardSummary(access.organizerId),
        getOrganizerOperationalAlerts(access.organizerId),
      ]);
      summary = loadedSummary;
      alerts = loadedAlerts.filter((alert) => {
        if (alert.kind === "DOCUMENT_EXPIRY") return isOwner;
        if (alert.kind === "WITHDRAWAL_REPORT_OVERDUE") return canViewFinance;
        return true;
      });
    }

    return {
      kind: "organizer",
      access,
      ownProfile,
      summary,
      alerts,
      permissions: {
        canManagePrograms,
        canViewFinance,
        canManageTeam,
        isOwner,
      },
      pendingTeamInviteCount,
      hasActiveFundraiser: Boolean(fundraiserProfile?.isActive),
    };
  }

  if (kind === "fundraiser") {
    const dashboard = fundraiserProfile?.isActive
      ? await getFundraiserDashboard(user.id)
      : null;

    return {
      kind: "fundraiser",
      dashboard,
      isInactiveProfile: Boolean(fundraiserProfile && !fundraiserProfile.isActive),
      organizerProfileStatus: ownProfile?.verificationStatus ?? null,
      pendingTeamInviteCount,
    };
  }

  return {
    kind: "user",
    organizerProfileStatus: ownProfile?.verificationStatus ?? null,
    pendingTeamInviteCount,
    hasInactiveFundraiserProfile: Boolean(
      fundraiserProfile && !fundraiserProfile.isActive,
    ),
    latestFundraiserAppStatus: latestFundraiserApp?.status ?? null,
  };
}
