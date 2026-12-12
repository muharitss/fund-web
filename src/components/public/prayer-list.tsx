import Link from "next/link";
import { Heart } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { PublicPrayerItem } from "@/features/prayers/services/list-prayers";
import { formatRelativeTime } from "@/lib/utils/format";

export interface PrayerListProps {
  prayers: PublicPrayerItem[];
}

export function PrayerList({ prayers }: PrayerListProps) {
  if (prayers.length === 0) {
    return (
      <EmptyState
        title="Belum ada doa orang baik"
        description="Doa dan harapan dari para donatur yang disetujui akan tampil di sini."
        icon={<Heart className="h-5 w-5" aria-hidden="true" />}
      />
    );
  }

  return (
    <div className="space-y-2.5">
      {prayers.map((prayer) => (
        <Card key={prayer.id} className="space-y-2 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-ink-900">
              {prayer.authorName}
            </span>
            <span className="shrink-0 text-[11px] text-ink-500">
              {formatRelativeTime(prayer.createdAt)}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-ink-700">
            &ldquo;{prayer.message}&rdquo;
          </p>
          <Link
            href={`/program/${prayer.program.slug}`}
            className="inline-block max-w-full truncate text-xs font-medium text-primary hover:text-primary-hover"
          >
            {prayer.program.title}
          </Link>
        </Card>
      ))}
    </div>
  );
}
