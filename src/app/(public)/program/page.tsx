import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProgramCard } from "@/components/program/program-card";
import { ProgramFilters } from "@/components/program/program-filters";
import { ProgramListSkeleton } from "@/components/public/home-skeletons";
import { SiteFooter } from "@/components/public/site-footer";
import { UrlPagination } from "@/components/shared/url-pagination";
import { EmptyState } from "@/components/ui/empty-state";
import { listCampaignTags } from "@/features/programs/services/curate-program";
import { listPrograms } from "@/features/programs/services/list-programs";
import { getSiteSettings } from "@/features/settings/services/get-site-settings";
import { parseProgramQuery } from "@/lib/validations/program-query";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Program Donasi",
  description:
    "Temukan berbagai program Al-Qur'an, sedekah, wakaf, dan zakat yang terverifikasi.",
};

interface ProgramListPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function ProgramResults({
  rawParams,
}: {
  rawParams: Record<string, string | string[] | undefined>;
}) {
  const result = await listPrograms(rawParams);

  if (result.items.length === 0) {
    return (
      <EmptyState
        title="Program tidak ditemukan"
        description="Coba ubah kata kunci pencarian atau reset filter untuk melihat program lainnya."
        action={
          <Link
            href="/program"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Reset Filter
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-ink-500">
        Menampilkan {result.items.length} dari {result.total} program
      </p>
      <div className="divide-y divide-border-subtle">
        {result.items.map((program) => (
          <ProgramCard key={program.id} program={program} />
        ))}
      </div>
      <UrlPagination page={result.page} totalPages={result.totalPages} />
    </div>
  );
}

export default async function ProgramListPage({
  searchParams,
}: ProgramListPageProps) {
  const [rawParams, settings, tags] = await Promise.all([
    searchParams,
    getSiteSettings(),
    listCampaignTags(true),
  ]);
  const query = parseProgramQuery(rawParams);

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1 space-y-4 px-4 py-4">
        <div>
          <h1 className="text-lg font-bold text-ink-900">Program Kebaikan</h1>
          <p className="text-xs text-ink-500">
            Pilih program donasi, wakaf, sedekah, atau zakat sesuai niat Anda.
          </p>
        </div>

        <ProgramFilters query={query} tags={tags} />

        <Suspense
          key={JSON.stringify(query)}
          fallback={<ProgramListSkeleton count={4} />}
        >
          <ProgramResults rawParams={rawParams} />
        </Suspense>
      </div>

      <SiteFooter settings={settings} />
    </div>
  );
}
