import Link from "next/link";
import { Heart } from "lucide-react";
import { AmenButton } from "@/components/public/amen-button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { PublicPrayerItem } from "@/features/prayers/services/list-prayers";
import { formatRelativeTime } from "@/lib/utils/format";

export interface PrayerListProps {
  prayers: PublicPrayerItem[];
  amenedPrayerIds?: string[];
}

export function PrayerList({ prayers, amenedPrayerIds = [] }: PrayerListProps) {
  if (prayers.length === 0) {
    return (
      <EmptyState
        title="Belum ada doa orang baik"
        description="Doa dan harapan dari para donatur yang disetujui akan tampil di sini."
        icon={<Heart className="h-5 w-5" aria-hidden="true" />}
      />
    );
  }

  const amenedSet = new Set(amenedPrayerIds);

  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {prayers.map((prayer) => (
        <Card
          key={prayer.id}
          className="flex w-[280px] shrink-0 snap-start flex-col gap-2 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-ink-900">
              {prayer.authorName}
            </span>
            <span className="shrink-0 text-[11px] text-ink-500">
              {formatRelativeTime(prayer.createdAt)}
            </span>
          </div>
          <p className="line-clamp-4 text-sm leading-relaxed text-ink-700">
            &ldquo;{prayer.message}&rdquo;
          </p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-1">
            <Link
              href={`/program/${prayer.program.slug}`}
              className="min-w-0 flex-1 truncate text-xs font-medium text-primary hover:text-primary-hover"
            >
              {prayer.program.title}
            </Link>
            <AmenButton
              prayerId={prayer.id}
              initialCount={prayer.amenCount}
              initialAmened={amenedSet.has(prayer.id)}
            />
          </div>
        </Card>
      ))}
    </div>
  );
}
