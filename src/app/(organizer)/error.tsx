"use client";

import { ErrorState } from "@/components/ui/error-state";

export default function OrganizerError({ reset }: { reset: () => void }) {
  return (
    <div className="px-4 py-6">
      <ErrorState
        title="Gagal memuat Portal Organizer"
        description="Terjadi kendala saat memuat halaman organizer. Silakan coba lagi."
        onRetry={reset}
      />
    </div>
  );
}
