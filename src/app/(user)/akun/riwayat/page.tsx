import type { Metadata } from "next";
import Link from "next/link";
import { Calculator, HeartHandshake, SearchX } from "lucide-react";
import { ClaimHistoryBanner } from "@/components/account/claim-history-banner";
import { DonationHistoryItem } from "@/components/account/donation-history-item";
import { HistorySearch } from "@/components/account/history-search";
import { ZakatHistoryItem } from "@/components/account/zakat-history-item";
import { UrlPagination } from "@/components/shared/url-pagination";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { getClaimableGuestSummary } from "@/features/donations/services/claim-guest-transactions";
import { listUserDonations } from "@/features/donations/services/list-user-donations";
import { listUserZakat } from "@/features/zakat/services/list-user-zakat";
import { requirePageUser } from "@/lib/auth/guards";
import { cn } from "@/lib/utils/cn";
import { formatRupiah } from "@/lib/utils/format";
import type { DonationHistoryStatusFilter } from "@/lib/validations/donation";
import { zakatHistoryQuerySchema } from "@/lib/validations/zakat";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Riwayat Transaksi",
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

export default async function RiwayatPage({ searchParams }: RiwayatPageProps) {
  const user = await requirePageUser("/akun/riwayat");
  const rawQuery = await searchParams;
  const query = zakatHistoryQuerySchema.parse({
    tab: Array.isArray(rawQuery.tab) ? rawQuery.tab[0] : rawQuery.tab,
    status: Array.isArray(rawQuery.status) ? rawQuery.status[0] : rawQuery.status,
    halaman: Array.isArray(rawQuery.halaman)
      ? rawQuery.halaman[0]
      : rawQuery.halaman,
    q: Array.isArray(rawQuery.q) ? rawQuery.q[0] : rawQuery.q,
  });

  const activeTab = query.tab;
  const rawClaimToken = Array.isArray(rawQuery.claimToken)
    ? rawQuery.claimToken[0]
    : rawQuery.claimToken;
  const [claimSummary, zakatResult, donationResult] = await Promise.all([
    getClaimableGuestSummary(user.id),
    activeTab === "zakat" ? listUserZakat(user.id, rawQuery) : null,
    activeTab === "donasi" ? listUserDonations(user.id, rawQuery) : null,
  ]);

  const currentFilter =
    zakatResult?.filter ?? donationResult?.filter ?? "semua";
  const currentPage = zakatResult?.page ?? donationResult?.page ?? 1;
  const currentTotalPages =
    zakatResult?.totalPages ?? donationResult?.totalPages ?? 1;

  return (
    <div className="space-y-4 px-4 py-4">
      <div className="space-y-1">
        <h1 className="text-lg font-bold text-ink-900">Riwayat Transaksi</h1>
        <p className="text-xs text-ink-500">
          Pantau riwayat donasi dan zakat Anda secara terpisah.
        </p>
      </div>

      {claimSummary && (
        <ClaimHistoryBanner
          totalClaimable={claimSummary.totalClaimable}
          emailVerified={claimSummary.emailVerified}
          email={claimSummary.email}
          claimToken={rawClaimToken}
        />
      )}

      <div
        role="tablist"
        aria-label="Kategori riwayat transaksi"
        className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1"
      >
        <Link
          href="/akun/riwayat"
          role="tab"
          aria-selected={activeTab === "donasi"}
          className={cn(
            "inline-flex min-h-11 items-center justify-center rounded-md px-3 text-sm font-semibold transition-colors",
            activeTab === "donasi"
              ? "bg-white text-ink-900 shadow-xs"
              : "text-ink-500 hover:text-ink-900",
          )}
        >
          Donasi
        </Link>
        <Link
          href="/akun/riwayat?tab=zakat"
          role="tab"
          aria-selected={activeTab === "zakat"}
          className={cn(
            "inline-flex min-h-11 items-center justify-center rounded-md px-3 text-sm font-semibold transition-colors",
            activeTab === "zakat"
              ? "bg-white text-ink-900 shadow-xs"
              : "text-ink-500 hover:text-ink-900",
          )}
        >
          Zakat
        </Link>
      </div>

      {zakatResult && (
        <Card className="flex items-center justify-between bg-emerald-50/50 p-3.5">
          <span className="text-xs font-medium text-ink-700">
            Total Zakat Berhasil
          </span>
          <span className="text-base font-bold text-primary">
            {formatRupiah(zakatResult.paidTotal)}
          </span>
        </Card>
      )}

      <HistorySearch initialQuery={query.q} />

      <div className="flex flex-wrap gap-1.5">
        {FILTER_OPTIONS.map((option) => {
          const active = currentFilter === option.value;
          const params = new URLSearchParams();
          if (activeTab === "zakat") params.set("tab", "zakat");
          if (option.value !== "semua") params.set("status", option.value);
          if (query.q) params.set("q", query.q);
          const qs = params.toString();
          const href = qs ? `/akun/riwayat?${qs}` : "/akun/riwayat";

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

      {activeTab === "zakat" && zakatResult ? (
        zakatResult.items.length === 0 ? (
          query.q ? (
            <EmptyState
              title="Riwayat zakat tidak ditemukan"
              description={`Tidak ada transaksi zakat yang cocok dengan "${query.q}".`}
              icon={<SearchX className="h-6 w-6" aria-hidden="true" />}
              action={
                <Link
                  href="/akun/riwayat?tab=zakat"
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border-subtle bg-white px-4 text-sm font-semibold text-ink-900 hover:bg-slate-50"
                >
                  Reset Pencarian
                </Link>
              }
            />
          ) : (
            <EmptyState
              title="Belum ada riwayat zakat"
              description="Hitung dan tunaikan zakat penghasilan, maal, atau fitrah dengan mudah."
              icon={<Calculator className="h-6 w-6" aria-hidden="true" />}
              action={
                <Link
                  href="/zakat"
                  className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
                >
                  Hitung Zakat Sekarang
                </Link>
              }
            />
          )
        ) : (
          <div className="space-y-2.5">
            {zakatResult.items.map((item) => (
              <ZakatHistoryItem key={item.id} item={item} />
            ))}
          </div>
        )
      ) : donationResult && donationResult.items.length === 0 ? (
        query.q ? (
          <EmptyState
            title="Riwayat donasi tidak ditemukan"
            description={`Tidak ada transaksi donasi yang cocok dengan "${query.q}".`}
            icon={<SearchX className="h-6 w-6" aria-hidden="true" />}
            action={
              <Link
                href="/akun/riwayat"
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border-subtle bg-white px-4 text-sm font-semibold text-ink-900 hover:bg-slate-50"
              >
                Reset Pencarian
              </Link>
            }
          />
        ) : (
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
        )
      ) : (
        <div className="space-y-2.5">
          {donationResult?.items.map((item) => (
            <DonationHistoryItem key={item.id} item={item} />
          ))}
        </div>
      )}

      <UrlPagination page={currentPage} totalPages={currentTotalPages} />
    </div>
  );
}
