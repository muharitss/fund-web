import { Badge, type BadgeVariant } from "@/components/ui/badge";

const STATUS_MAP: Record<string, { label: string; variant: BadgeVariant }> = {
  DRAFT: { label: "Draft", variant: "neutral" },
  PENDING: { label: "Menunggu", variant: "warning" },
  SUBMITTED: { label: "Menunggu Verifikasi", variant: "warning" },
  APPROVED: { label: "Disetujui", variant: "primary" },
  ACTIVE: { label: "Aktif", variant: "success" },
  PUBLISHED: { label: "Terbit", variant: "success" },
  PAID: { label: "Lunas", variant: "success" },
  COMPLETED: { label: "Selesai", variant: "primary" },
  REJECTED: { label: "Ditolak", variant: "danger" },
  SUSPENDED: { label: "Ditangguhkan", variant: "danger" },
  FAILED: { label: "Gagal", variant: "danger" },
  EXPIRED: { label: "Kedaluwarsa", variant: "neutral" },
  CANCELLED: { label: "Dibatalkan", variant: "neutral" },
  REFUNDED: { label: "Refund", variant: "warning" },
  ARCHIVED: { label: "Diarsipkan", variant: "neutral" },
  USER_ACTIVE: { label: "Aktif", variant: "success" },
  USER_INACTIVE: { label: "Nonaktif", variant: "danger" },
  REVISION_REQUIRED: { label: "Perlu Revisi", variant: "warning" },
  INVITED: { label: "Diundang", variant: "warning" },
  REVOKED: { label: "Dicabut", variant: "danger" },
};

export interface StatusBadgeProps {
  status: string;
  label?: string;
  className?: string;
}

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const mapped = STATUS_MAP[status] ?? { label: status, variant: "neutral" as const };
  return (
    <Badge variant={mapped.variant} className={className}>
      {label ?? mapped.label}
    </Badge>
  );
}
