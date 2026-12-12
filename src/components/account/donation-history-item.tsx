import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DONATION_STATUS_META } from "@/config/donation";
import type { UserDonationListItem } from "@/features/donations/services/list-user-donations";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export interface DonationHistoryItemProps {
  item: UserDonationListItem;
}

export function DonationHistoryItem({ item }: DonationHistoryItemProps) {
  const meta = DONATION_STATUS_META[item.status];
  const timestamp = item.paidAt ?? item.createdAt;

  return (
    <Link href={`/akun/riwayat/${item.id}`} className="block">
      <Card className="flex items-center justify-between gap-3 p-3.5 transition-colors hover:bg-slate-50">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant={meta.variant}>{meta.label}</Badge>
            <span className="text-[11px] text-ink-500">
              {formatDate(timestamp, "short")}
            </span>
          </div>
          <p className="truncate text-sm font-semibold text-ink-900">
            {item.program.title}
          </p>
          <p className="text-sm font-bold text-primary">
            {formatRupiah(item.amount)}
          </p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-ink-500" aria-hidden="true" />
      </Card>
    </Link>
  );
}
