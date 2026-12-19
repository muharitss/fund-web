import { cache } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarOff, Users } from "lucide-react";
import { DonationForm } from "@/components/donation/donation-form";
import { ReferralTracker } from "@/components/program/referral-tracker";
import { Card } from "@/components/ui/card";
import { DONATION_MAX_AMOUNT, DONATION_MIN_AMOUNT } from "@/config/donation";
import { REFERRAL_COOKIE_NAME } from "@/config/fundraiser";
import { findVerifiedProgramReferral } from "@/features/fundraisers/services/track-referral";
import { isActiveVerifiedOrganizer } from "@/features/organizers/services/organizer-profile";
import { canDonateToProgram } from "@/features/programs/utils/program-metrics";
import { getCurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

interface DonateProgramPageProps {
  params: Promise<{ programId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const getDonateProgram = cache((programId: string) =>
  prisma.program.findUnique({
    where: { id: programId },
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      endDate: true,
      category: { select: { type: true } },
      organizerId: true,
      organizer: {
        select: {
          id: true,
          name: true,
          verificationStatus: true,
          user: { select: { isActive: true, role: true } },
        },
      },
      packages: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          title: true,
          description: true,
          unitLabel: true,
          unitAmount: true,
        },
      },
    },
  }),
);

export async function generateMetadata({
  params,
}: DonateProgramPageProps): Promise<Metadata> {
  const { programId } = await params;
  const program = await getDonateProgram(programId);

  return {
    title: program ? `Donasi - ${program.title}` : "Form Donasi",
  };
}

export default async function DonateProgramPage({
  params,
  searchParams,
}: DonateProgramPageProps) {
  const [{ programId }, rawSearch] = await Promise.all([params, searchParams]);
  const amountRaw =
    typeof rawSearch.amount === "string" ? Number(rawSearch.amount) : NaN;
  const initialAmount =
    Number.isInteger(amountRaw) &&
    amountRaw >= DONATION_MIN_AMOUNT &&
    amountRaw <= DONATION_MAX_AMOUNT
      ? amountRaw
      : undefined;

  const [program, currentUser, cookieStore] = await Promise.all([
    getDonateProgram(programId),
    getCurrentUser(),
    cookies(),
  ]);

  if (!program) {
    notFound();
  }

  const isActive =
    canDonateToProgram(program.status, program.endDate) &&
    (program.organizerId === null || isActiveVerifiedOrganizer(program.organizer));

  if (!isActive) {
    return (
      <div className="space-y-4 px-4 py-6">
        <Link
          href={`/program/${program.slug}`}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Program</span>
        </Link>

        <Card className="space-y-3 py-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-ink-500">
            <CalendarOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-base font-bold text-ink-900">
            Program Tidak Menerima Donasi
          </h1>
          <p className="text-sm text-ink-500">
            Program &ldquo;{program.title}&rdquo; saat ini sudah selesai,
            kedaluwarsa, atau belum aktif.
          </p>
          <div className="pt-2">
            <Link
              href="/program"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Lihat Program Lainnya
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const queryRef = (
    Array.isArray(rawSearch.ref) ? rawSearch.ref[0] : rawSearch.ref
  )?.trim();
  const cookieRef = cookieStore.get(REFERRAL_COOKIE_NAME)?.value?.trim();
  const [verifiedFromQuery, verifiedFromCookie, profile] = await Promise.all([
    queryRef
      ? findVerifiedProgramReferral(queryRef, program.id)
      : Promise.resolve(null),
    cookieRef && cookieRef.toUpperCase() !== queryRef?.toUpperCase()
      ? findVerifiedProgramReferral(cookieRef, program.id)
      : Promise.resolve(null),
    currentUser
      ? prisma.userProfile.findUnique({
          where: { userId: currentUser.id },
          select: { phone: true },
        })
      : Promise.resolve(null),
  ]);
  const verifiedReferral = verifiedFromQuery ?? verifiedFromCookie;
  const initialPhone = profile?.phone ?? null;

  const midtransIsProduction =
    process.env.MIDTRANS_IS_PRODUCTION?.trim().toLowerCase() === "true" ||
    process.env.MIDTRANS_IS_PRODUCTION?.trim() === "1";

  return (
    <div className="space-y-3 px-4 py-4">
      <ReferralTracker
        referralCode={verifiedFromQuery?.code}
        programSlug={program.slug}
      />

      <Link
        href={`/program/${program.slug}`}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Detail Program</span>
      </Link>

      {verifiedReferral && (
        <Card className="flex items-center gap-2 border-emerald-200 bg-emerald-50/50 p-3 text-xs text-emerald-950">
          <Users className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            Donasi Anda terhubung dengan kampanye relawan{" "}
            <strong>{verifiedReferral.displayName}</strong> dan disalurkan 100% ke program resmi.
          </span>
        </Card>
      )}

      <DonationForm
        initialAmount={initialAmount}
        program={{
          id: program.id,
          slug: program.slug,
          title: program.title,
          categoryType: program.category.type,
          organizerName: program.organizer?.name ?? "Pengelola Platform",
          organizerVerified:
            program.organizerId !== null &&
            isActiveVerifiedOrganizer(program.organizer),
          packages: program.packages.map((pkg) => ({
            id: pkg.id,
            title: pkg.title,
            description: pkg.description,
            unitLabel: pkg.unitLabel,
            unitAmount: Number(pkg.unitAmount.toString()),
          })),
        }}
        initialUser={
          currentUser
            ? {
                name: currentUser.name,
                email: currentUser.email,
                phone: initialPhone,
              }
            : null
        }
        midtransClientKey={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY?.trim()}
        midtransIsProduction={midtransIsProduction}
      />
    </div>
  );
}
