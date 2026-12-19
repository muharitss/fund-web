import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgramStatus } from "@prisma/client";
import { ArrowLeft, HeartHandshake, ShieldCheck, Users } from "lucide-react";
import { ReferralTracker } from "@/components/program/referral-tracker";
import { SafeImage } from "@/components/shared/safe-image";
import { ShareButton } from "@/components/shared/share-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { getPublicPersonalCampaign } from "@/features/fundraisers/services/personal-campaign";
import {
  calculateProgramProgress,
  canDonateToProgram,
} from "@/features/programs/utils/program-metrics";
import { formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

interface PersonalCampaignPageProps {
  params: Promise<{ slug: string; code: string }>;
}

const getCachedPersonalCampaign = cache((slug: string, code: string) =>
  getPublicPersonalCampaign(slug, code),
);

export async function generateMetadata({
  params,
}: PersonalCampaignPageProps): Promise<Metadata> {
  const { slug, code } = await params;
  const campaign = await getCachedPersonalCampaign(slug, code);
  if (!campaign) {
    return { title: "Kampanye Fundraiser Tidak Ditemukan" };
  }

  const headline = campaign.customTitle ?? campaign.program.title;
  const ogImageUrl = `/api/og/program/${encodeURIComponent(campaign.program.slug)}?ref=${encodeURIComponent(campaign.code)}`;

  return {
    title: `${headline} — ${campaign.fundraiserDisplayName}`,
    description:
      campaign.personalStory ??
      `${campaign.fundraiserDisplayName} menggalang dana untuk program resmi ${campaign.program.title}.`,
    openGraph: {
      title: headline,
      description:
        campaign.personalStory ??
        `Menggalang dana untuk program resmi ${campaign.program.title}. 100% dana disalurkan tanpa komisi.`,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: headline,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: headline,
      images: [ogImageUrl],
    },
  };
}

export default async function PersonalCampaignPage({
  params,
}: PersonalCampaignPageProps) {
  const { slug, code } = await params;
  const campaign = await getCachedPersonalCampaign(slug, code);
  if (!campaign) {
    notFound();
  }

  const canDonate = canDonateToProgram(
    campaign.program.status,
    campaign.program.endDate,
  );
  const isCompleted = campaign.program.status === ProgramStatus.COMPLETED;
  const personalProgress = campaign.personalTarget
    ? calculateProgramProgress(
        campaign.attributedPaidAmount,
        campaign.personalTarget,
      )
    : null;
  const programProgress = calculateProgramProgress(
    campaign.program.collectedAmount,
    campaign.program.targetAmount,
  );

  return (
    <div className="space-y-4 pb-24">
      <ReferralTracker
        referralCode={campaign.code}
        programSlug={campaign.program.slug}
      />

      <div className="relative aspect-[16/10] w-full bg-slate-100">
        <SafeImage
          src={campaign.program.coverImageUrl}
          alt={campaign.program.title}
          fill
          priority
          sizes="(max-width: 480px) 100vw, 480px"
          className="object-cover"
        />
        <Link
          href={`/program/${campaign.program.slug}`}
          aria-label="Kembali ke program utama"
          className="absolute top-3 left-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-ink-900 shadow-xs backdrop-blur-xs hover:bg-white"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
      </div>

      <div className="space-y-4 px-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="primary">Kampanye Relawan</Badge>
            <Badge variant="neutral">{campaign.program.categoryName}</Badge>
          </div>
          <ShareButton
            title={campaign.customTitle ?? campaign.program.title}
            path={`/program/${campaign.program.slug}/f/${campaign.code}`}
            text={
              campaign.personalStory ??
              `Dukung ${campaign.fundraiserDisplayName} menggalang dana untuk ${campaign.program.title}`
            }
          />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-lg font-bold leading-snug text-ink-900">
            {campaign.customTitle ?? campaign.program.title}
          </h1>
          <p className="text-xs font-medium text-primary">
            {campaign.fundraiserDisplayName} menggalang dana untuk program resmi{" "}
            <strong>{campaign.program.title}</strong>
          </p>
        </div>

        <Card className="space-y-2.5 border-emerald-200 bg-emerald-50/50 p-3.5 text-xs text-emerald-950">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p>
              <strong>100% dana disalurkan ke program induk resmi</strong>{" "}
              {campaign.program.organizerName
                ? `(${campaign.program.organizerName})`
                : ""}
              . Relawan fundraiser tidak menerima komisi atau pencairan pribadi.
            </p>
          </div>
        </Card>

        {campaign.personalStory && (
          <Card className="space-y-1.5 p-4">
            <p className="text-xs font-semibold text-ink-500">
              Cerita Ajakan {campaign.fundraiserDisplayName}
            </p>
            <p className="whitespace-pre-line text-sm leading-relaxed text-ink-800">
              {campaign.personalStory}
            </p>
          </Card>
        )}

        <Card className="space-y-3 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-xs text-ink-500">Capaian Lewat Relawan Ini</p>
              <p className="text-lg font-bold text-primary">
                {formatRupiah(campaign.attributedPaidAmount)}
              </p>
            </div>
            {campaign.personalTarget && (
              <div className="text-right">
                <p className="text-xs text-ink-500">Target Relawan</p>
                <p className="text-sm font-semibold text-ink-900">
                  {formatRupiah(campaign.personalTarget)}
                </p>
              </div>
            )}
          </div>

          {personalProgress && (
            <ProgressBar
              value={personalProgress.collected}
              max={personalProgress.target > 0 ? personalProgress.target : 1}
              label="Progres target personal fundraiser"
            />
          )}

          <p className="inline-flex items-center gap-1.5 text-xs text-ink-600">
            <Users className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{campaign.attributedDonorCount} donatur lewat kampanye ini</span>
          </p>
        </Card>

        <Card className="space-y-2 p-4 text-xs">
          <p className="font-semibold text-ink-500">Program Induk Resmi</p>
          <p className="text-sm font-bold text-ink-900">{campaign.program.title}</p>
          <ProgressBar
            value={programProgress.collected}
            max={programProgress.target > 0 ? programProgress.target : 1}
            label={`Progres ${campaign.program.title}`}
          />
          <div className="flex items-center justify-between text-ink-600">
            <span>
              Terkumpul{" "}
              <strong className="text-primary">
                {formatRupiah(campaign.program.collectedAmount)}
              </strong>
            </span>
            <span>Target {formatRupiah(campaign.program.targetAmount)}</span>
          </div>
          <Link
            href={`/program/${campaign.program.slug}?ref=${encodeURIComponent(campaign.code)}`}
            className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline"
          >
            Lihat detail lengkap program induk →
          </Link>
        </Card>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 mx-auto w-full max-w-[480px] border-t border-border-subtle bg-white/95 px-4 py-3 backdrop-blur-xs">
        {canDonate ? (
          <Link
            href={`/donasi/${campaign.program.id}?ref=${encodeURIComponent(campaign.code)}`}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-base font-semibold text-white shadow-xs transition-colors hover:bg-primary-hover"
          >
            <HeartHandshake className="h-5 w-5" aria-hidden="true" />
            <span>Donasi lewat kampanye ini</span>
          </Link>
        ) : (
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="inline-flex min-h-12 w-full cursor-not-allowed items-center justify-center rounded-lg bg-slate-200 px-5 text-sm font-semibold text-ink-500"
          >
            {isCompleted ? "Program Telah Selesai" : "Periode Donasi Berakhir"}
          </button>
        )}
      </div>
    </div>
  );
}
