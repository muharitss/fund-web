"use client";

import { Heart, Users } from "lucide-react";
import { AmenButton } from "@/components/public/amen-button";
import { SafeImage } from "@/components/shared/safe-image";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, type TabItem } from "@/components/ui/tabs";
import type {
  ProgramDetailDonorItem,
  ProgramDetailPrayerItem,
  ProgramDetailUpdateItem,
} from "@/features/programs/services/get-program-detail";
import {
  formatDate,
  formatRelativeTime,
  formatRupiah,
} from "@/lib/utils/format";
import type { PublicProgramDistributionSummary } from "@/features/distributions/services/get-program-distributions";
import { DistributionReportList } from "./distribution-report-list";

export interface ProgramTabsProps {
  descriptionHtml: string;
  updates: ProgramDetailUpdateItem[];
  donors: ProgramDetailDonorItem[];
  prayers: ProgramDetailPrayerItem[];
  amenedPrayerIds?: string[];
  distributionSummary?: PublicProgramDistributionSummary;
}

export function ProgramTabs({
  descriptionHtml,
  updates,
  donors,
  prayers,
  amenedPrayerIds = [],
  distributionSummary,
}: ProgramTabsProps) {
  const amenedSet = new Set(amenedPrayerIds);
  const items: TabItem[] = [
    {
      id: "keterangan",
      label: "Keterangan",
      content: descriptionHtml ? (
        <Card>
          <div
            className="article-prose"
            dangerouslySetInnerHTML={{ __html: descriptionHtml }}
          />
        </Card>
      ) : (
        <EmptyState
          title="Belum ada keterangan"
          description="Detail keterangan program belum tersedia."
        />
      ),
    },
    {
      id: "kabar",
      label: "Kabar",
      content:
        updates.length === 0 ? (
          <EmptyState
            title="Belum ada kabar terbaru"
            description="Perkembangan penyaluran program akan tampil di sini."
          />
        ) : (
          <div className="space-y-3">
            {updates.map((update) => (
              <Card key={update.id} className="space-y-2.5">
                <div className="space-y-1">
                  <p className="text-[11px] font-medium text-ink-500">
                    {formatDate(update.publishedAt, "long")}
                  </p>
                  <h3 className="text-sm font-bold text-ink-900">
                    {update.title}
                  </h3>
                </div>
                {update.imageUrls.length > 0 && (
                  <div
                    className={
                      update.imageUrls.length > 1
                        ? "grid grid-cols-2 gap-2"
                        : "space-y-2"
                    }
                  >
                    {update.imageUrls.map((imgSrc, idx) => (
                      <div
                        key={`${update.id}-img-${idx}`}
                        className="relative aspect-video w-full overflow-hidden rounded-lg bg-slate-100"
                      >
                        <SafeImage
                          src={imgSrc}
                          alt={`${update.title} (${idx + 1})`}
                          fill
                          sizes="(max-width: 480px) 100vw, 450px"
                          className="object-cover"
                        />
                      </div>
                    ))}
                  </div>
                )}
                <div
                  className="article-prose text-sm"
                  dangerouslySetInnerHTML={{ __html: update.contentHtml }}
                />
              </Card>
            ))}
          </div>
        ),
    },
    {
      id: "donatur",
      label: "Donatur",
      content:
        donors.length === 0 ? (
          <EmptyState
            title="Belum ada daftar donatur"
            description="Donatur yang berpartisipasi pada program ini akan tampil di sini."
            icon={<Users className="h-5 w-5" aria-hidden="true" />}
          />
        ) : (
          <div className="space-y-2.5">
            {donors.map((donor) => (
              <Card
                key={donor.id}
                className="flex items-center justify-between gap-3 p-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink-900">
                    {donor.donorName}
                  </p>
                  <p className="text-[11px] text-ink-500">
                    {formatRelativeTime(donor.createdAt)}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-bold text-primary">
                  {formatRupiah(donor.amount)}
                </span>
              </Card>
            ))}
          </div>
        ),
    },
    {
      id: "doa",
      label: "Doa",
      content:
        prayers.length === 0 ? (
          <EmptyState
            title="Belum ada doa"
            description="Doa dari para donatur yang disetujui akan tampil di sini."
            icon={<Heart className="h-5 w-5" aria-hidden="true" />}
          />
        ) : (
          <div className="space-y-2.5">
            {prayers.map((prayer) => (
              <Card key={prayer.id} className="space-y-1.5 p-3.5">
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
                <div className="flex justify-end pt-1">
                  <AmenButton
                    prayerId={prayer.id}
                    initialCount={prayer.amenCount}
                    initialAmened={amenedSet.has(prayer.id)}
                  />
                </div>
              </Card>
            ))}
          </div>
        ),
    },
    ...(distributionSummary
      ? [
          {
            id: "penyaluran",
            label: "Penyaluran",
            content: <DistributionReportList summary={distributionSummary} />,
          },
        ]
      : []),
  ];

  return <Tabs items={items} defaultTabId="keterangan" />;
}
