"use client";

import { ErrorState } from "@/components/ui/error-state";

export default function RootError({ reset }: { reset: () => void }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-[480px]">
        <ErrorState
          title="Terjadi gangguan pada halaman"
          description="Silakan coba muat ulang. Jika kendala berlanjut, hubungi admin."
          onRetry={reset}
        />
      </div>
    </div>
  );
}
