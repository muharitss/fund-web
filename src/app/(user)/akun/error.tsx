"use client";

import { ErrorState } from "@/components/ui/error-state";

export default function AkunError({ reset }: { reset: () => void }) {
  return (
    <div className="px-4 py-6">
      <ErrorState
        title="Gagal memuat dashboard akun"
        description="Data akun Anda belum dapat ditampilkan saat ini. Silakan coba lagi."
        onRetry={reset}
      />
    </div>
  );
}
