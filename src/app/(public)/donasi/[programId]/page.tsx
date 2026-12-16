import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarOff } from "lucide-react";
import { DonationForm } from "@/components/donation/donation-form";
import { Card } from "@/components/ui/card";
import { DONATION_MAX_AMOUNT, DONATION_MIN_AMOUNT } from "@/config/donation";
import { canDonateToProgram } from "@/features/programs/utils/program-metrics";
import { getCurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

interface DonateProgramPageProps {
  params: Promise<{ programId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
}: DonateProgramPageProps): Promise<Metadata> {
  const { programId } = await params;
  const program = await prisma.program.findUnique({
    where: { id: programId },
    select: { title: true },
  });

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

  const program = await prisma.program.findUnique({
    where: { id: programId },
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      endDate: true,
      category: { select: { type: true } },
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
  });

  if (!program) {
    notFound();
  }

  const isActive = canDonateToProgram(program.status, program.endDate);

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

  const currentUser = await getCurrentUser();
  let initialPhone: string | null = null;
  if (currentUser) {
    const profile = await prisma.userProfile.findUnique({
      where: { userId: currentUser.id },
      select: { phone: true },
    });
    initialPhone = profile?.phone ?? null;
  }

  const midtransIsProduction =
    process.env.MIDTRANS_IS_PRODUCTION?.trim().toLowerCase() === "true" ||
    process.env.MIDTRANS_IS_PRODUCTION?.trim() === "1";

  return (
    <div className="space-y-3 px-4 py-4">
      <Link
        href={`/program/${program.slug}`}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Detail Program</span>
      </Link>

      <DonationForm
        initialAmount={initialAmount}
        program={{
          id: program.id,
          slug: program.slug,
          title: program.title,
          categoryType: program.category.type,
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
