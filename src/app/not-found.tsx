import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";

export default function RootNotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-[430px]">
        <EmptyState
          icon={<FileQuestion className="h-6 w-6" />}
          title="Halaman tidak ditemukan"
          description="Tautan yang Anda tuju tidak tersedia atau telah dipindahkan."
          action={
            <Link
              href="/"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Kembali ke Beranda
            </Link>
          }
        />
      </div>
    </div>
  );
}
