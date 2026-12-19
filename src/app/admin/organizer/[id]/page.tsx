import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { OrganizerReviewPanel } from "@/components/admin/organizer-review-panel";
import { StatusBadge } from "@/components/admin/status-badge";
import { Card } from "@/components/ui/card";
import { getOrganizerApplicationDetail } from "@/features/organizers/services/review-organizer";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detail Verifikasi Organizer",
};

export default async function AdminOrganizerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPagePermission("/admin/organizer", "VERIFIER_MANAGE");
  const { id } = await params;
  const detail = await getOrganizerApplicationDetail(id);
  if (!detail) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <Link
        href="/admin/organizer"
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Daftar Organizer</span>
      </Link>

      <OrganizerReviewPanel detail={detail} />

      <Card className="space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-ink-900">
              Program yang Dibuat ({detail.totalProgramCount})
            </h3>
            <p className="text-xs text-ink-500">
              Menampilkan hingga 10 program terbaru milik organizer ini.
            </p>
          </div>
          <Link
            href={`/admin/program?organizerId=${detail.id}`}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Lihat semua di Manajemen Program →
          </Link>
        </div>

        {detail.programs.length === 0 ? (
          <p className="text-xs text-ink-500">
            Organizer ini belum membuat program apa pun.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="border-b border-border-subtle bg-slate-50 text-ink-500">
                <tr>
                  <th className="px-3 py-2 font-semibold">Program</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 text-right font-semibold">Terkumpul / Target</th>
                  <th className="px-3 py-2 font-semibold">Dibuat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {detail.programs.map((program) => (
                  <tr key={program.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5">
                      <Link
                        href={`/admin/program/${program.id}`}
                        className="font-semibold text-ink-900 hover:text-primary"
                      >
                        {program.title}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={program.status} />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span className="font-semibold text-primary">
                        {formatRupiah(program.collectedAmount)}
                      </span>
                      <span className="text-ink-500">
                        {" "}
                        / {formatRupiah(program.targetAmount)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-ink-500">
                      {formatDate(program.createdAt, "short")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
