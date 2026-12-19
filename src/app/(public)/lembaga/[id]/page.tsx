import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrganizerType } from "@prisma/client";
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  ExternalLink,
  Globe,
  MapPin,
} from "lucide-react";
import { ProgramCard } from "@/components/program/program-card";
import { SafeImage } from "@/components/shared/safe-image";
import { UrlPagination } from "@/components/shared/url-pagination";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { getPublicOrganizerById } from "@/features/organizers/services/get-public-organizer";
import { formatDate } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const organizer = await getPublicOrganizerById(id);
  if (!organizer) {
    return { title: "Penyelenggara Tidak Ditemukan" };
  }
  return {
    title: organizer.name,
    description: organizer.description.slice(0, 150),
  };
}

export default async function LembagaPublicProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, rawSearch] = await Promise.all([params, searchParams]);
  const rawPage = Array.isArray(rawSearch.halaman)
    ? rawSearch.halaman[0]
    : rawSearch.halaman;
  const parsedPage = Number(rawPage);
  const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const organizer = await getPublicOrganizerById(id, { page });
  if (!organizer) {
    notFound();
  }

  return (
    <div className="space-y-4 px-4 py-4">
      <Link
        href="/program"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Daftar Program</span>
      </Link>

      <Card className="space-y-3 p-4">
        <div className="flex items-start gap-3">
          {organizer.logoUrl ? (
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-white">
              <SafeImage
                src={organizer.logoUrl}
                alt={`Logo ${organizer.name}`}
                fill
                sizes="56px"
                className="object-contain p-1"
              />
            </div>
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Building2 className="h-7 w-7" aria-hidden="true" />
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="success" className="inline-flex items-center gap-1">
                <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                <span>Terverifikasi</span>
              </Badge>
              <Badge variant="neutral">
                {organizer.type === OrganizerType.INSTITUTION
                  ? "Lembaga"
                  : "Individu"}
              </Badge>
            </div>
            <h1 className="text-base font-bold text-ink-900">
              {organizer.name}
            </h1>
            {organizer.verifiedAt && (
              <p className="text-[11px] text-ink-500">
                Terverifikasi sejak {formatDate(organizer.verifiedAt, "long")}
              </p>
            )}
          </div>
        </div>

        <p className="text-xs leading-relaxed text-ink-700">
          {organizer.description}
        </p>

        {organizer.address && (
          <div className="flex items-start gap-2 rounded-lg bg-secondary p-2.5 text-xs text-ink-700">
            <MapPin
              className="mt-0.5 h-4 w-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>{organizer.address}</span>
          </div>
        )}

        {organizer.websiteUrl && (
          <a
            href={organizer.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 w-full items-center justify-between rounded-lg border border-border-subtle px-3.5 text-xs font-semibold text-ink-900 hover:bg-slate-50"
          >
            <span className="inline-flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Website Resmi Penyelenggara</span>
            </span>
            <ExternalLink className="h-3.5 w-3.5 text-ink-500" aria-hidden="true" />
          </a>
        )}
      </Card>

      <Card className="grid grid-cols-3 gap-2 p-3 text-center">
        <div>
          <p className="text-base font-bold text-ink-900">
            {organizer.stats.programCount}
          </p>
          <p className="text-[11px] text-ink-500">Program</p>
        </div>
        <div>
          <p className="text-base font-bold text-primary">
            {organizer.stats.totalDonorCount}
          </p>
          <p className="text-[11px] text-ink-500">Total Donatur</p>
        </div>
        <div>
          <p className="text-base font-bold text-ink-900">
            {organizer.stats.publishedReportCount}
          </p>
          <p className="text-[11px] text-ink-500">Laporan Salur</p>
        </div>
      </Card>

      <section aria-labelledby="heading-program-lembaga" className="space-y-2.5">
        <h2
          id="heading-program-lembaga"
          className="text-sm font-bold text-ink-900"
        >
          Portofolio Program ({organizer.stats.programCount})
        </h2>

        {organizer.programs.length === 0 ? (
          organizer.stats.programCount > 0 ? (
            <EmptyState
              title="Tidak ada program di halaman ini"
              description="Kembali ke halaman pertama untuk melihat daftar program penyelenggara."
              action={
                <Link
                  href={`/lembaga/${encodeURIComponent(organizer.id)}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
                >
                  Halaman Pertama
                </Link>
              }
            />
          ) : (
            <EmptyState
              title="Belum ada program publik"
              description="Penyelenggara ini belum memiliki program aktif atau selesai."
            />
          )
        ) : (
          <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-white px-3">
            {organizer.programs.map((program) => (
              <ProgramCard key={program.id} program={program} />
            ))}
          </div>
        )}

        {organizer.pagination.totalPages > 1 && (
          <Suspense fallback={null}>
            <UrlPagination
              page={organizer.pagination.page}
              totalPages={organizer.pagination.totalPages}
            />
          </Suspense>
        )}
      </section>
    </div>
  );
}
