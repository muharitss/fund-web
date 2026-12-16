import type { Metadata } from "next";
import Link from "next/link";
import { Home, WifiOff } from "lucide-react";
import { OfflineRetryButton } from "@/components/shared/pwa-install-prompt";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Sedang Offline",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <div className="mx-auto flex w-full max-w-[430px] flex-1 items-center justify-center px-4 py-10">
      <Card className="w-full space-y-4 p-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-ink-500">
          <WifiOff className="h-7 w-7" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-lg font-bold text-ink-900">
            Koneksi Internet Terputus
          </h1>
          <p className="text-sm leading-relaxed text-ink-500">
            Anda sedang offline. Halaman donasi, zakat, dan akun membutuhkan
            koneksi internet agar transaksi tetap aman dan akurat.
          </p>
        </div>

        <div className="space-y-2.5 pt-2">
          <OfflineRetryButton />
          <Link
            href="/"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border-subtle bg-white px-4 text-sm font-semibold text-ink-700 hover:bg-slate-50"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>
      </Card>
    </div>
  );
}
