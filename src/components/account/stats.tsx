import { HeartHandshake, Layers } from "lucide-react";
import { Card } from "@/components/ui/card";

export interface AccountStatsProps {
  donationPaidCount: number;
  supportedProgramsCount: number;
}

export function AccountStats({
  donationPaidCount,
  supportedProgramsCount,
}: AccountStatsProps) {
  return (
    <section aria-label="Statistik kebaikan" className="grid grid-cols-2 gap-3">
      <Card className="flex items-center gap-3 p-3.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
          <HeartHandshake className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-lg font-bold leading-tight text-ink-900">
            {donationPaidCount}
          </p>
          <p className="text-[11px] text-ink-500">Donasi Berhasil</p>
        </div>
      </Card>

      <Card className="flex items-center gap-3 p-3.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-ink-700">
          <Layers className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-lg font-bold leading-tight text-ink-900">
            {supportedProgramsCount}
          </p>
          <p className="text-[11px] text-ink-500">Program Didukung</p>
        </div>
      </Card>
    </section>
  );
}
