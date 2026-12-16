import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { ArrowRight, Megaphone } from "lucide-react";
import { ArticleCard } from "@/components/article/article-card";
import { ProgramCard } from "@/components/program/program-card";
import { HeroCarousel } from "@/components/public/hero-carousel";
import {
  ArticleListSkeleton,
  HeroCarouselSkeleton,
  PrayerListSkeleton,
  ProgramListSkeleton,
} from "@/components/public/home-skeletons";
import { PrayerList } from "@/components/public/prayer-list";
import { SiteFooter } from "@/components/public/site-footer";
import { EmptyState } from "@/components/ui/empty-state";
import { getLatestArticles } from "@/features/articles/services/list-articles";
import {
  getViewerAmenedPrayerIds,
  VISITOR_COOKIE_NAME,
} from "@/features/prayers/services/amen-prayer";
import { getRecentPublicPrayers } from "@/features/prayers/services/list-prayers";
import {
  getFeaturedDonationPrograms,
  getHeroPrograms,
} from "@/features/programs/services/get-home-programs";
import { getSiteSettings } from "@/features/settings/services/get-site-settings";
import { getCurrentUser } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

async function HeroSection() {
  const programs = await getHeroPrograms();
  return <HeroCarousel programs={programs} />;
}

async function DonationProgramSection() {
  const programs = await getFeaturedDonationPrograms();
  if (programs.length === 0) {
    return (
      <EmptyState
        title="Belum ada program aktif"
        description="Program donasi yang sedang berjalan akan tampil di sini."
      />
    );
  }
  return (
    <div className="divide-y divide-border-subtle">
      {programs.map((program) => (
        <ProgramCard key={program.id} program={program} />
      ))}
    </div>
  );
}

async function PrayerSection() {
  const [prayers, currentUser, cookieStore] = await Promise.all([
    getRecentPublicPrayers(5),
    getCurrentUser(),
    cookies(),
  ]);
  const amenedPrayerIds = await getViewerAmenedPrayerIds(
    prayers.map((p) => p.id),
    currentUser?.id ?? null,
    cookieStore.get(VISITOR_COOKIE_NAME)?.value,
  );
  return <PrayerList prayers={prayers} amenedPrayerIds={amenedPrayerIds} />;
}

async function LatestArticlesSection() {
  const articles = await getLatestArticles(3);
  if (articles.length === 0) {
    return (
      <EmptyState
        title="Belum ada kabar terbaru"
        description="Artikel edukasi dan kabar penyaluran akan tampil di sini."
      />
    );
  }
  return (
    <div className="divide-y divide-border-subtle">
      {articles.map((article) => (
        <ArticleCard key={article.id} article={article} />
      ))}
    </div>
  );
}

export default async function HomePage() {
  const settings = await getSiteSettings();

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1 space-y-6 pb-6">
        {settings.banner.isActive && settings.banner.text && (
          <div className="bg-amber-50 px-4 py-2.5 text-xs text-amber-950 border-b border-amber-200/80">
            {settings.banner.linkUrl ? (
              <Link
                href={settings.banner.linkUrl}
                className="flex items-center justify-between gap-2 font-medium hover:underline"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Megaphone className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                  <span className="truncate">{settings.banner.text}</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
              </Link>
            ) : (
              <p className="flex items-center gap-2 font-medium">
                <Megaphone className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                <span className="truncate">{settings.banner.text}</span>
              </p>
            )}
          </div>
        )}

        <section aria-label="Program pilihan">
          <Suspense fallback={<HeroCarouselSkeleton />}>
            <HeroSection />
          </Suspense>
        </section>

        <section aria-labelledby="heading-program-donasi" className="space-y-3 px-4">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="heading-program-donasi"
              className="text-base font-bold text-ink-900"
            >
              Program Donasi
            </h2>
            <Link
              href="/program"
              className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover"
            >
              <span>Lihat semua</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <Suspense fallback={<ProgramListSkeleton count={3} />}>
            <DonationProgramSection />
          </Suspense>
        </section>

        <section aria-labelledby="heading-doa-orang-baik" className="space-y-3 px-4">
          <h2
            id="heading-doa-orang-baik"
            className="text-base font-bold text-ink-900"
          >
            Doa Orang Baik
          </h2>
          <Suspense fallback={<PrayerListSkeleton />}>
            <PrayerSection />
          </Suspense>
        </section>

        <section aria-labelledby="heading-kabar-terbaru" className="space-y-3 px-4">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="heading-kabar-terbaru"
              className="text-base font-bold text-ink-900"
            >
              Kabar Terbaru
            </h2>
            <Link
              href="/kabar"
              className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover"
            >
              <span>Lihat semua</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <Suspense fallback={<ArticleListSkeleton count={3} />}>
            <LatestArticlesSection />
          </Suspense>
        </section>
      </div>

      <SiteFooter settings={settings} />
    </div>
  );
}
