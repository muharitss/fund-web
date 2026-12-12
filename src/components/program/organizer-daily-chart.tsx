import type { DailyDonationBucket } from "@/features/programs/services/get-program-stats";
import { formatRupiah } from "@/lib/utils/format";

export function OrganizerDailyChart({
  buckets,
}: {
  buckets: DailyDonationBucket[];
}) {
  const maxAmount = Math.max(1, ...buckets.map((b) => b.amount));
  const total30Days = buckets.reduce((acc, item) => acc + item.amount, 0);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-ink-900">Donasi Harian (30 Hari)</span>
        <span className="text-ink-500">{formatRupiah(total30Days)}</span>
      </div>
      <div className="rounded-lg border border-border-subtle bg-secondary p-2.5">
        <svg
          viewBox="0 0 300 72"
          className="h-20 w-full"
          role="img"
          aria-label="Grafik donasi harian 30 hari terakhir"
        >
          {buckets.map((bucket, idx) => {
            const barHeight = Math.max(2, Math.round((bucket.amount / maxAmount) * 60));
            const x = idx * 10 + 1;
            const y = 66 - barHeight;
            return (
              <rect
                key={bucket.dateKey}
                x={x}
                y={y}
                width={7}
                height={barHeight}
                rx={1.5}
                className={bucket.amount > 0 ? "fill-emerald-600" : "fill-slate-200"}
              >
                <title>{`${bucket.label}: ${formatRupiah(bucket.amount)} (${bucket.count} transaksi)`}</title>
              </rect>
            );
          })}
        </svg>
        <div className="mt-1 flex justify-between text-[10px] text-ink-500">
          <span>{buckets[0]?.label ?? ""}</span>
          <span>{buckets[buckets.length - 1]?.label ?? ""}</span>
        </div>
      </div>
    </div>
  );
}
