import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Bookmark } from "lucide-react";
import { ProgramCard } from "@/components/program/program-card";
import { EmptyState } from "@/components/ui/empty-state";
import { listUserBookmarkedPrograms } from "@/features/programs/services/bookmark-program";
import { requirePageUser } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Program Tersimpan",
};

export default async function ProgramTersimpanPage() {
  const user = await requirePageUser("/akun/tersimpan");
  const programs = await listUserBookmarkedPrograms(user.id);

  return (
    <div className="space-y-4 px-4 py-4">
      <Link
        href="/akun"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Akun</span>
      </Link>

      <div className="space-y-1">
        <h1 className="text-lg font-bold text-ink-900">Program Tersimpan</h1>
        <p className="text-xs text-ink-500">
          Daftar program kebaikan yang Anda tandai untuk disimak atau didonasikan
          nanti.
        </p>
      </div>

      {programs.length === 0 ? (
        <EmptyState
          title="Belum ada program tersimpan"
          description="Tekan tombol Simpan pada halaman program untuk menambahkannya ke daftar ini."
          icon={<Bookmark className="h-6 w-6" aria-hidden="true" />}
          action={
            <Link
              href="/program"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Jelajahi Program
            </Link>
          }
        />
      ) : (
        <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-white">
          {programs.map((program) => (
            <ProgramCard key={program.id} program={program} />
          ))}
        </div>
      )}
    </div>
  );
}
