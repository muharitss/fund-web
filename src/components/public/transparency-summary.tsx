import Link from "next/link";
import {
  FileText,
  HandCoins,
  Info,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { PublicTransparencyDTO } from "@/features/ledger/services/get-public-transparency";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export function TransparencySummary({ data }: { data: PublicTransparencyDTO }) {
  return (
    <div className="space-y-4">
      <Card className="space-y-2 border-emerald-200 bg-emerald-50/50 p-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
          <h1 className="text-base font-bold text-ink-900">
            Transparansi Dana Publik
          </h1>
        </div>
        <p className="text-xs leading-relaxed text-ink-700">
          Ringkasan berikut bersumber dari pencatatan transaksi digital internal
          yang telah terverifikasi (<strong>PAID</strong>) serta laporan
          penyaluran berstatus <strong>PUBLISHED</strong>, dan bukan mutasi
          rekening bank real-time.
        </p>
        {data.hasDemoTransactions && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
            Catatan: Sebagian data mencakup transaksi mode demo/simulasi.
          </div>
        )}
      </Card>

      {/* Pemisahan tegas Donasi vs Zakat */}
      <div className="grid gap-3">
        <Card className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HandCoins className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-sm font-bold text-ink-900">
                Dana Donasi, Sedekah &amp; Wakaf
              </h2>
            </div>
            <Badge variant="primary">Terpisah</Badge>
          </div>
          <dl className="grid grid-cols-3 gap-2 rounded-lg bg-secondary p-3 text-center">
            <div>
              <dt className="text-[11px] text-ink-500">Terhimpun</dt>
              <dd className="mt-0.5 text-xs font-bold text-ink-900">
                {formatRupiah(data.donationFund.collectedAmount)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-ink-500">Dicairkan</dt>
              <dd className="mt-0.5 text-xs font-bold text-ink-900">
                {formatRupiah(data.donationFund.disbursedOrDistributedAmount)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-ink-500">Saldo Tercatat</dt>
              <dd className="mt-0.5 text-xs font-bold text-primary">
                {formatRupiah(data.donationFund.recordedBalance)}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-sm font-bold text-ink-900">Dana Zakat</h2>
            </div>
            <Badge variant="success">Khusus Asnaf</Badge>
          </div>
          <dl className="grid grid-cols-3 gap-2 rounded-lg bg-secondary p-3 text-center">
            <div>
              <dt className="text-[11px] text-ink-500">Terhimpun</dt>
              <dd className="mt-0.5 text-xs font-bold text-ink-900">
                {formatRupiah(data.zakatFund.collectedAmount)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-ink-500">Disalurkan</dt>
              <dd className="mt-0.5 text-xs font-bold text-ink-900">
                {formatRupiah(data.zakatFund.disbursedOrDistributedAmount)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-ink-500">Saldo Tercatat</dt>
              <dd className="mt-0.5 text-xs font-bold text-primary">
                {formatRupiah(data.zakatFund.recordedBalance)}
              </dd>
            </div>
          </dl>
        </Card>

        {(Number(data.fidyahKafaratFund.collectedAmount) > 0 ||
          Number(data.fidyahKafaratFund.distributedAmount) > 0) && (
          <Card className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="text-sm font-bold text-ink-900">
                  Dana Fidyah &amp; Kafarat
                </h2>
              </div>
              <Badge variant="neutral">Khusus Fakir Miskin</Badge>
            </div>
            <dl className="grid grid-cols-3 gap-2 rounded-lg bg-secondary p-3 text-center">
              <div>
                <dt className="text-[11px] text-ink-500">Terhimpun</dt>
                <dd className="mt-0.5 text-xs font-bold text-ink-900">
                  {formatRupiah(data.fidyahKafaratFund.collectedAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-ink-500">Disalurkan</dt>
                <dd className="mt-0.5 text-xs font-bold text-ink-900">
                  {formatRupiah(data.fidyahKafaratFund.distributedAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-ink-500">Saldo Tercatat</dt>
                <dd className="mt-0.5 text-xs font-bold text-primary">
                  {formatRupiah(data.fidyahKafaratFund.recordedBalance)}
                </dd>
              </div>
            </dl>
          </Card>
        )}
      </div>

      {/* Distribusi Zakat per 8 Asnaf */}
      <Card className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-ink-900">
            Penyaluran Zakat per 8 Asnaf
          </h2>
          <Badge variant="success">Syariah</Badge>
        </div>
        <div className="space-y-2.5">
          {data.zakatAsnafBreakdown.map((item) => (
            <div key={item.asnaf} className="space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-ink-900">
                  {item.label}
                  {item.beneficiaryCount > 0
                    ? ` (${item.beneficiaryCount.toLocaleString("id-ID")} penerima)`
                    : ""}
                </span>
                <span className="font-semibold text-ink-700">
                  {formatRupiah(item.distributedAmount)} ({item.percentage}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${Math.min(100, item.percentage)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Breakdown per kategori */}
      <Card className="space-y-3 p-4">
        <h2 className="text-sm font-bold text-ink-900">
          Penghimpunan per Kategori
        </h2>
        <div className="divide-y divide-border-subtle">
          {data.categoryBreakdown.map((item) => (
            <div
              key={item.category}
              className="flex items-center justify-between gap-2 py-2.5 text-xs"
            >
              <div>
                <p className="font-semibold text-ink-900">{item.label}</p>
                <p className="text-[11px] text-ink-500">
                  {item.transactionCount} transaksi PAID
                </p>
              </div>
              <span className="font-bold text-primary">
                {formatRupiah(item.collectedAmount)}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* 10 Laporan Penyaluran Terbaru */}
      <Card className="space-y-3 p-4">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-bold text-ink-900">
            Laporan Penyaluran Terbaru
          </h2>
        </div>

        {data.recentReports.length === 0 ? (
          <EmptyState
            title="Belum ada laporan penyaluran terpublikasi"
            description="Laporan penyaluran program yang telah dipublikasikan admin akan tampil di sini."
          />
        ) : (
          <div className="space-y-2.5">
            {data.recentReports.map((report) => (
              <Link
                key={report.id}
                href={`/program/${report.program.slug}`}
                className="block rounded-lg border border-border-subtle bg-secondary p-3 transition-colors hover:bg-slate-100"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-ink-900">
                    {report.title}
                  </p>
                  {report.isDemo && (
                    <Badge variant="warning" className="shrink-0">
                      Demo
                    </Badge>
                  )}
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-ink-600">
                  {report.summary}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate font-medium text-primary">
                    {report.program.title}
                  </span>
                  <span className="shrink-0 font-bold text-ink-900">
                    {formatRupiah(report.totalDistributed)}
                  </span>
                </div>
                {report.publishedAt && (
                  <p className="mt-1 text-[10px] text-ink-500">
                    Dipublikasikan {formatDate(report.publishedAt, "long")}
                  </p>
                )}
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* Ringkasan Legalitas */}
      <Card className="space-y-2.5 p-4">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-bold text-ink-900">
            Profil &amp; Legalitas Lembaga
          </h2>
        </div>
        <p className="text-xs text-ink-700">
          <strong>{data.org.name}</strong> — {data.org.description}
        </p>
        {data.legalItems.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border-subtle bg-secondary p-3 text-xs text-ink-500">
            Data nomor legalitas resmi belum diisi oleh administrator lembaga.
          </p>
        ) : (
          <ul className="space-y-2">
            {data.legalItems.map((item, idx) => (
              <li
                key={`${item.label}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg bg-secondary px-3 py-2 text-xs"
              >
                <span className="font-medium text-ink-900">{item.label}</span>
                <span className="text-ink-600">{item.number}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
