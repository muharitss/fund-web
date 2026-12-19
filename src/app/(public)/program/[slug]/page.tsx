import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgramStatus } from "@prisma/client";
import { ArrowLeft, Building2, CalendarClock, Users } from "lucide-react";
import { BookmarkButton } from "@/components/program/bookmark-button";
import { FloatingDonateCta } from "@/components/program/floating-donate-cta";
import { ProgramTabs } from "@/components/program/program-tabs";
import { ReferralTracker } from "@/components/program/referral-tracker";
import { ReportProgramSheet } from "@/components/program/report-program-sheet";
import { SafeImage } from "@/components/shared/safe-image";
import { ShareButton } from "@/components/shared/share-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { getProgramDetailBySlug } from "@/features/programs/services/get-program-detail";
import { isProgramBookmarked } from "@/features/programs/services/bookmark-program";
import { getPublicProgramDistributionSummary } from "@/features/distributions/services/get-program-distributions";
import { findVerifiedProgramReferral } from "@/features/fundraisers/services/track-referral";
import {
  getViewerAmenedPrayerIds,
  VISITOR_COOKIE_NAME,
} from "@/features/prayers/services/amen-prayer";
import {
  calculateProgramProgress,
  canDonateToProgram,
  getRemainingDays,
} from "@/features/programs/utils/program-metrics";
import { getCurrentUser } from "@/lib/auth/guards";
import { formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

interface ProgramDetailPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
}: ProgramDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const program = await getProgramDetailBySlug(slug);
  if (!program) {
    return { title: "Program Tidak Ditemukan" };
  }

  const ogImageUrl = `/api/og/program/${encodeURIComponent(program.slug)}`;

  return {
    title: program.title,
    description: program.summary,
    openGraph: {
      title: program.title,
      description: program.summary,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: program.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: program.title,
      description: program.summary,
      images: [ogImageUrl],
    },
  };
}

export default async function ProgramDetailPage({
  params,
  searchParams,
}: ProgramDetailPageProps) {
  const [{ slug }, rawSearch] = await Promise.all([params, searchParams]);
  const refParam = Array.isArray(rawSearch.ref) ? rawSearch.ref[0] : rawSearch.ref;

  const [program, currentUser, cookieStore] = await Promise.all([
    getProgramDetailBySlug(slug),
    getCurrentUser(),
    cookies(),
  ]);
  if (!program) {
    notFound();
  }

  const [distributionSummary, verifiedReferral, bookmarked, amenedPrayerIds] =
    await Promise.all([
      getPublicProgramDistributionSummary(program.id, program.collectedAmount),
      refParam
        ? findVerifiedProgramReferral(refParam, program.id)
        : Promise.resolve(null),
      currentUser
        ? isProgramBookmarked(currentUser.id, program.id)
        : Promise.resolve(false),
      getViewerAmenedPrayerIds(
        program.prayers.map((p) => p.id),
        currentUser?.id ?? null,
        cookieStore.get(VISITOR_COOKIE_NAME)?.value,
      ),
    ]);

  const progress = calculateProgramProgress(
    program.collectedAmount,
    program.targetAmount,
  );
  const remaining = getRemainingDays(program.endDate);
  const isCompleted = program.status === ProgramStatus.COMPLETED;
  const canDonate = canDonateToProgram(program.status, program.endDate);

  return (
    <div className="space-y-4 pb-20">
      <ReferralTracker
        referralCode={verifiedReferral?.code}
        programSlug={program.slug}
      />

      <div className="relative aspect-[16/10] w-full bg-slate-100">
        <SafeImage
          src={program.coverImageUrl}
          alt={program.title}
          fill
          priority
          sizes="(max-width: 480px) 100vw, 480px"
          className="object-cover"
        />
        <Link
          href="/program"
          aria-label="Kembali ke daftar program"
          className="absolute top-3 left-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-ink-900 shadow-xs backdrop-blur-xs hover:bg-white"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
      </div>

      <div className="space-y-4 px-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="primary">{program.category.name}</Badge>
              {isCompleted && <Badge variant="success">Program Selesai</Badge>}
            </div>
            <div className="flex items-center gap-2">
              <BookmarkButton
                programId={program.id}
                programSlug={program.slug}
                initialBookmarked={bookmarked}
                isAuthenticated={Boolean(currentUser)}
              />
              <ShareButton
                title={program.title}
                path={`/program/${program.slug}`}
                text={program.summary}
              />
            </div>
          </div>
          <h1 className="text-lg font-bold leading-snug text-ink-900">
            {program.title}
          </h1>
          <p className="text-sm text-ink-500">{program.summary}</p>
        </div>

        <Card className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-xs text-ink-500">Dana terkumpul</p>
              <p className="text-lg font-bold text-primary">
                {formatRupiah(program.collectedAmount)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-ink-500">Target</p>
              <p className="text-sm font-semibold text-ink-900">
                {formatRupiah(program.targetAmount)}
              </p>
            </div>
          </div>

          <ProgressBar
            value={progress.collected}
            max={progress.target > 0 ? progress.target : 1}
            label={`Progres pengumpulan dana ${program.title}`}
          />

          <div className="flex items-center justify-between gap-2 text-xs text-ink-500">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{program.donorCount} donatur</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-ink-700">
              <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{isCompleted ? "Selesai" : remaining.label}</span>
            </span>
          </div>
        </Card>

        {program.organizerId && program.organizerApproved ? (
          <Link
            href={`/lembaga/${encodeURIComponent(program.organizerId)}`}
            className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Card className="flex items-center gap-3 p-3.5 transition-colors hover:bg-slate-50">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-ink-500">Penyelenggara Program</p>
                <p className="truncate text-sm font-semibold text-ink-900">
                  {program.organizerName ?? "Mitra Pengelola Program"}
                </p>
                {verifiedReferral && (
                  <p className="truncate text-[11px] text-primary">
                    Didukung lewat referral: {verifiedReferral.displayName}
                  </p>
                )}
              </div>
              <span className="shrink-0 text-xs font-semibold text-primary">
                Profil →
              </span>
            </Card>
          </Link>
        ) : (
          <Card className="flex items-center gap-3 p-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-ink-500">Penyelenggara Program</p>
              <p className="truncate text-sm font-semibold text-ink-900">
                {program.organizerName ??
                  (program.organizerId
                    ? "Mitra Pengelola Program"
                    : "Pengelola Platform")}
              </p>
              {verifiedReferral && (
                <p className="truncate text-[11px] text-primary">
                  Didukung lewat referral: {verifiedReferral.displayName}
                </p>
              )}
            </div>
          </Card>
        )}

        <ProgramTabs
          descriptionHtml={program.descriptionHtml}
          updates={program.updates}
          donors={program.donors}
          prayers={program.prayers}
          amenedPrayerIds={amenedPrayerIds}
          distributionSummary={distributionSummary}
        />

        <ReportProgramSheet
          programId={program.id}
          programTitle={program.title}
          defaultEmail={currentUser?.email}
        />
      </div>

      <FloatingDonateCta
        programId={program.id}
        canDonate={canDonate}
        referralCode={verifiedReferral?.code}
        disabledLabel={
          isCompleted ? "Program Telah Selesai" : "Periode Donasi Berakhir"
        }
      />
    </div>
  );
}
