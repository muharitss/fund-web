"use client";

import { ErrorState } from "@/components/ui/error-state";

export default function RiwayatError({ reset }: { reset: () => void }) {
  return (
    <div className="px-4 py-6">
      <ErrorState
        title="Gagal memuat riwayat transaksi"
        description="Terjadi kendala saat mengambil daftar riwayat Anda. Silakan coba lagi."
        onRetry={reset}
      />
    </div>
  );
}
