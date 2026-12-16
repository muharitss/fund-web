import { AdminSubRole, Role } from "@prisma/client";

export type AdminPermission =
  | "OVERVIEW_VIEW"
  | "FINANCE_VIEW"
  | "FINANCE_MANAGE"
  | "VERIFIER_MANAGE"
  | "MODERATOR_MANAGE"
  | "USERS_MANAGE"
  | "SETTINGS_MANAGE"
  | "AUDIT_VIEW";

const ADMIN_PERMISSIONS_BY_SUBROLE: Record<AdminSubRole, ReadonlySet<AdminPermission>> = {
  [AdminSubRole.SUPER_ADMIN]: new Set<AdminPermission>([
    "OVERVIEW_VIEW",
    "FINANCE_VIEW",
    "FINANCE_MANAGE",
    "VERIFIER_MANAGE",
    "MODERATOR_MANAGE",
    "USERS_MANAGE",
    "SETTINGS_MANAGE",
    "AUDIT_VIEW",
  ]),
  [AdminSubRole.FINANCE]: new Set<AdminPermission>([
    "OVERVIEW_VIEW",
    "FINANCE_VIEW",
    "FINANCE_MANAGE",
  ]),
  [AdminSubRole.VERIFIER]: new Set<AdminPermission>([
    "OVERVIEW_VIEW",
    "VERIFIER_MANAGE",
  ]),
  [AdminSubRole.MODERATOR]: new Set<AdminPermission>([
    "OVERVIEW_VIEW",
    "MODERATOR_MANAGE",
  ]),
};

export const ADMIN_SUB_ROLE_LABELS: Record<AdminSubRole, string> = {
  [AdminSubRole.SUPER_ADMIN]: "Super Admin",
  [AdminSubRole.FINANCE]: "Finance / Bendahara",
  [AdminSubRole.VERIFIER]: "Verifikator Program & Lembaga",
  [AdminSubRole.MODERATOR]: "Moderator Konten & AI",
};

export const ADMIN_SUB_ROLE_DESCRIPTIONS: Record<AdminSubRole, string> = {
  [AdminSubRole.SUPER_ADMIN]:
    "Akses penuh seluruh modul admin, kelola role pengguna, pengaturan situs, dan audit log.",
  [AdminSubRole.FINANCE]:
    "Akses transaksi donasi/zakat, rekonsiliasi webhook, pencairan (approve/pay), adjustment ledger, penyaluran, dan laporan keuangan.",
  [AdminSubRole.VERIFIER]:
    "Akses verifikasi organizer beserta dokumen privat, review program, fundraiser, dan aduan program.",
  [AdminSubRole.MODERATOR]:
    "Akses moderasi doa donatur, artikel, dan knowledge base / FAQ AI Assistant.",
};

export function resolveAdminSubRole(
  user: { role: Role; adminSubRole?: AdminSubRole | null } | null | undefined,
): AdminSubRole | null {
  if (!user || user.role !== Role.ADMIN) return null;
  // Backward-compatible: ADMIN tanpa sub-role eksplisit dianggap SUPER_ADMIN.
  return user.adminSubRole ?? AdminSubRole.SUPER_ADMIN;
}

export function hasAdminPermission<
  T extends { role: Role; adminSubRole?: AdminSubRole | null },
>(
  user: T | null | undefined,
  permission: AdminPermission,
): user is T & { role: "ADMIN" } {
  const subRole = resolveAdminSubRole(user);
  if (!subRole) return false;
  return ADMIN_PERMISSIONS_BY_SUBROLE[subRole].has(permission);
}
