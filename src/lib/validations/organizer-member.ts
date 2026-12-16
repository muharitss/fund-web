import { OrganizerMemberRole, OrganizerMemberStatus } from "@prisma/client";
import { z } from "zod";

export const MAX_ACTIVE_ORGANIZER_MEMBERS = 10;

export const assignableOrganizerMemberRoleSchema = z.enum([
  OrganizerMemberRole.PROGRAM_EDITOR,
  OrganizerMemberRole.FINANCE_VIEWER,
]);

export const inviteOrganizerMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Format email calon operator tidak valid."),
  memberRole: assignableOrganizerMemberRoleSchema,
});

export const updateOrganizerMemberRoleSchema = z.object({
  membershipId: z.string().trim().min(1, "ID anggota tim wajib diisi."),
  memberRole: assignableOrganizerMemberRoleSchema,
});

export const ORGANIZER_MEMBER_ROLE_LABELS: Record<OrganizerMemberRole, string> = {
  OWNER: "Pemilik Utama",
  PROGRAM_EDITOR: "Editor Program",
  FINANCE_VIEWER: "Pemantau Keuangan",
};

export const ORGANIZER_MEMBER_STATUS_LABELS: Record<OrganizerMemberStatus, string> = {
  INVITED: "Menunggu Konfirmasi",
  ACTIVE: "Aktif",
  REVOKED: "Dicabut",
};
