import type { ProgramStatus, VerificationStatus } from "@prisma/client";
import type { BadgeVariant } from "@/components/ui/badge";

export const PROGRAM_MIN_TARGET = 100_000;
export const PROGRAM_MAX_TARGET = 10_000_000_000;
export const PROGRAM_COVER_MAX_BYTES = 5 * 1024 * 1024;
export const PROGRAM_UPDATE_IMAGE_MAX_BYTES = 3 * 1024 * 1024;
export const PROGRAM_UPDATE_MAX_IMAGES = 4;
export const PROGRAM_UPDATE_DAILY_LIMIT = 10;

export const PROGRAM_STATUS_META: Record<
  ProgramStatus,
  { label: string; variant: BadgeVariant }
> = {
  DRAFT: { label: "Draft", variant: "neutral" },
  PENDING: { label: "Menunggu Review", variant: "warning" },
  APPROVED: { label: "Disetujui", variant: "primary" },
  ACTIVE: { label: "Aktif", variant: "success" },
  COMPLETED: { label: "Selesai", variant: "primary" },
  REJECTED: { label: "Ditolak", variant: "danger" },
  SUSPENDED: { label: "Ditangguhkan", variant: "danger" },
};

export const VERIFICATION_STATUS_META: Record<
  VerificationStatus,
  { label: string; variant: BadgeVariant }
> = {
  DRAFT: { label: "Draft", variant: "neutral" },
  SUBMITTED: { label: "Menunggu Verifikasi", variant: "warning" },
  APPROVED: { label: "Terverifikasi", variant: "success" },
  REJECTED: { label: "Ditolak", variant: "danger" },
};
