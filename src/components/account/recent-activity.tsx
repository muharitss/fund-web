import Link from "next/link";
import { ArrowRight, ChevronRight, ReceiptText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DONATION_STATUS_META } from "@/config/donation";
import type { RecentActivityItem } from "@/features/account/services/get-recent-activity";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export interface RecentActivityProps {
  items: RecentActivityItem[];
}

export function RecentActivity({ items }: RecentActivityProps) {
  return (
    <section aria-labelledby="heading-riwayat-terbaru" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="heading-riwayat-terbaru"
          className="text-base font-bold text-ink-900"
        >
          Riwayat Terbaru
        </h2>
        <Link
          href="/akun/riwayat"
          className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover"
        >
          <span>Lihat semua</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Belum ada riwayat transaksi"
          description="Donasi dan zakat Anda akan muncul di sini setelah transaksi dibuat."
          icon={<ReceiptText className="h-6 w-6" aria-hidden="true" />}
          action={
            <Link
              href="/program"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Mulai Berbagi
            </Link>
          }
        />
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const meta = DONATION_STATUS_META[item.status];
            const timestamp = item.paidAt ?? item.createdAt;
            return (
              <Link
                key={`${item.kind}-${item.id}`}
                href={item.href}
                className="block"
              >
                <Card className="flex items-center justify-between gap-3 p-3.5 transition-colors hover:bg-slate-50">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.kind === "ZAKAT" && (
                        <Badge variant="primary">Zakat</Badge>
                      )}
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                      <span className="text-[11px] text-ink-500">
                        {formatDate(timestamp, "short")}
                      </span>
                    </div>
                    <p className="truncate text-sm font-semibold text-ink-900">
                      {item.title}
                    </p>
                    <p className="text-sm font-bold text-primary">
                      {formatRupiah(item.amount)}
                    </p>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-ink-500"
                    aria-hidden="true"
                  />
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
