import type { FundraiserApplicationStatus } from "@prisma/client";
import type { BadgeVariant } from "@/components/ui/badge";

export const FUNDRAISER_REAPPLY_COOLDOWN_DAYS = 7;
export const REFERRAL_COOKIE_NAME = "fz_ref";
export const REFERRAL_COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
export const REFERRAL_CODE_LENGTH = 8;

export const FUNDRAISER_APPLICATION_STATUS_META: Record<
  FundraiserApplicationStatus,
  { label: string; variant: BadgeVariant }
> = {
  PENDING: { label: "Menunggu Review", variant: "warning" },
  APPROVED: { label: "Disetujui", variant: "success" },
  REJECTED: { label: "Ditolak", variant: "danger" },
};
