import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { OrganizerReviewPanel } from "@/components/admin/organizer-review-panel";
import { getOrganizerApplicationDetail } from "@/features/organizers/services/review-organizer";
import { requireAdminPagePermission } from "@/lib/auth/guards";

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
    </div>
  );
}
