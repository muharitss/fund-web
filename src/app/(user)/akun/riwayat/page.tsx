import type { Metadata } from "next";
import Link from "next/link";
import { HeartHandshake } from "lucide-react";
import { DonationHistoryItem } from "@/components/account/donation-history-item";
import { UrlPagination } from "@/components/shared/url-pagination";
import { EmptyState } from "@/components/ui/empty-state";
import { listUserDonations } from "@/features/donations/services/list-user-donations";
import { requirePageUser } from "@/lib/auth/guards";
import { cn } from "@/lib/utils/cn";
import type { DonationHistoryStatusFilter } from "@/lib/validations/donation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Riwayat Donasi",
};

const FILTER_OPTIONS: ReadonlyArray<{
  value: DonationHistoryStatusFilter;
  label: string;
}> = [
  { value: "semua", label: "Semua" },
  { value: "berhasil", label: "Berhasil" },
  { value: "menunggu", label: "Menunggu" },
  { value: "gagal", label: "Gagal/Kedaluwarsa" },
];

interface RiwayatPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function RiwayatDonasiPage({
  searchParams,
}: RiwayatPageProps) {
  const user = await requirePageUser("/akun/riwayat");
  const rawQuery = await searchParams;
  const result = await listUserDonations(user.id, rawQuery);

  return (
    <div className="space-y-4 px-4 py-4">
      <div className="space-y-1">
        <h1 className="text-lg font-bold text-ink-900">Riwayat Donasi</h1>
        <p className="text-xs text-ink-500">
          Pantau seluruh transaksi donasi Anda.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTER_OPTIONS.map((option) => {
          const active = result.filter === option.value;
          const href =
            option.value === "semua"
              ? "/akun/riwayat"
              : `/akun/riwayat?status=${option.value}`;
          return (
            <Link
              key={option.value}
              href={href}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full border px-3.5 text-xs font-semibold transition-colors",
                active
                  ? "border-primary bg-primary text-white"
                  : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
              )}
            >
              {option.label}
            </Link>
          );
        })}
      </div>

      {result.items.length === 0 ? (
        <EmptyState
          title="Belum ada riwayat donasi"
          description="Mari mulai berbagi kebaikan pada program-program terverifikasi kami."
          icon={<HeartHandshake className="h-6 w-6" aria-hidden="true" />}
          action={
            <Link
              href="/program"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Lihat Program
            </Link>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {result.items.map((item) => (
            <DonationHistoryItem key={item.id} item={item} />
          ))}
        </div>
      )}

      <UrlPagination page={result.page} totalPages={result.totalPages} />
    </div>
  );
}
