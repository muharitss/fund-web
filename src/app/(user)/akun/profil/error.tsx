"use client";

import { ErrorState } from "@/components/ui/error-state";

export default function ProfilError({ reset }: { reset: () => void }) {
  return (
    <div className="px-4 py-6">
      <ErrorState
        title="Gagal memuat halaman profil"
        description="Data profil Anda belum dapat dimuat saat ini. Silakan coba lagi."
        onRetry={reset}
      />
    </div>
  );
}
