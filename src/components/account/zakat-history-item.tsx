import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DONATION_STATUS_META } from "@/config/donation";
import { ZAKAT_TYPE_LABELS } from "@/config/zakat";
import type { UserZakatListItem } from "@/features/zakat/services/list-user-zakat";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export interface ZakatHistoryItemProps {
  item: UserZakatListItem;
}

export function ZakatHistoryItem({ item }: ZakatHistoryItemProps) {
  const meta = DONATION_STATUS_META[item.status];
  const timestamp = item.paidAt ?? item.createdAt;

  return (
    <Link href={`/akun/riwayat/zakat/${item.id}`} className="block">
      <Card className="flex items-center justify-between gap-3 p-3.5 transition-colors hover:bg-slate-50">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="primary">Zakat</Badge>
            <Badge variant={meta.variant}>{meta.label}</Badge>
            <span className="text-[11px] text-ink-500">
              {formatDate(timestamp, "short")}
            </span>
          </div>
          <p className="truncate text-sm font-semibold text-ink-900">
            {ZAKAT_TYPE_LABELS[item.zakatType]}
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
