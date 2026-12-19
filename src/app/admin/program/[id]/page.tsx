import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgramStatus } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { VERIFICATION_STATUS_META } from "@/config/program";
import { isActiveVerifiedOrganizer } from "@/features/organizers/services/organizer-profile";
import { PageHeader } from "@/components/admin/page-header";
import {
  PrivateDocumentButton,
  ProgramAdminActions,
  ProgramUpdateHideButton,
} from "@/components/admin/program-admin-actions";
import { ProgramPackagesAdminCard } from "@/components/admin/program-packages-admin-card";
import { ProgramCurationEditor } from "@/components/admin/program-curation-panel";
import { StatusBadge } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { listCampaignTags } from "@/features/programs/services/curate-program";
import { getAdminProgramDetail } from "@/features/programs/services/admin-program-queries";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { sanitizeHtml } from "@/lib/utils/sanitize";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detail Program | Admin",
};

export default async function AdminProgramDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPagePermission("/admin/program", "VERIFIER_MANAGE");
  const { id } = await params;
  const [program, allTags] = await Promise.all([
    getAdminProgramDetail(id),
    listCampaignTags(false),
  ]);
  if (!program) notFound();
  const organizerMeta = program.organizer
    ? VERIFICATION_STATUS_META[program.organizer.verificationStatus]
    : null;
  const organizerNotReady =
    program.organizer !== null && !isActiveVerifiedOrganizer(program.organizer);
  const needsOrganizerWarning =
    organizerNotReady &&
    (program.status === ProgramStatus.PENDING ||
      program.status === ProgramStatus.APPROVED ||
      program.status === ProgramStatus.SUSPENDED);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Link
          href="/admin/program"
          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Kembali</span>
        </Link>
      </div>

      <PageHeader
        title={program.title}
        description={`Slug: ${program.slug} · Kategori: ${program.category.name}`}
        actions={<StatusBadge status={program.status} />}
      />

      <Card className="space-y-4">
        <h3 className="text-sm font-bold text-ink-900">Aksi &amp; Review Admin</h3>
        {needsOrganizerWarning && (
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
            Organizer program ini belum terverifikasi aktif atau akunnya sedang nonaktif.
            Verifikasi dan aktifkan organizer terlebih dahulu sebelum menyetujui atau mengaktifkan program.
          </p>
        )}
        <ProgramAdminActions
          programId={program.id}
          status={program.status}
          isFeatured={program.isFeatured}
        />
        {program.rejectionReason && (
          <p className="rounded-lg bg-danger-soft p-3 text-xs text-red-900">
            <span className="font-semibold">Alasan penolakan terakhir:</span>{" "}
            {program.rejectionReason}
          </p>
        )}
      </Card>

      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">
          Kurasi Hero, Program Mendesak &amp; Tag Tematik
        </h3>
        <ProgramCurationEditor
          programId={program.id}
          initialIsUrgent={program.isUrgent}
          initialHeroOrder={program.heroOrder}
          initialTagIds={program.campaignTagIds}
          allTags={allTags}
        />
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="space-y-1">
          <p className="text-xs text-ink-500">Target Program (Read-only)</p>
          <p className="text-lg font-bold text-ink-900">
            {formatRupiah(program.targetAmount)}
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-500">Dana Tercatat (collectedAmount)</p>
          <p className="text-lg font-bold text-primary">
            {formatRupiah(program.collectedAmount)}
          </p>
          <p className="text-xs text-ink-500">
            Agregasi PAID: {formatRupiah(program.paidSum)} ({program.paidCount} donasi)
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-500">Organizer</p>
          {program.organizer ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                <Link
                  href={`/admin/organizer/${program.organizer.id}`}
                  className="font-semibold text-primary hover:underline"
                >
                  {program.organizer.name}
                </Link>
                {organizerMeta && (
                  <Badge variant={organizerMeta.variant}>{organizerMeta.label}</Badge>
                )}
                {!program.organizer.user.isActive && (
                  <Badge variant="danger">Akun Nonaktif</Badge>
                )}
              </div>
              <p className="text-xs text-ink-500">
                {program.organizer.user.email} · {program.organizer.phone}
              </p>
            </>
          ) : (
            <p className="text-sm font-semibold text-ink-900">Pengelola Platform</p>
          )}
        </Card>
      </div>

      {program.organizer && program.organizer.documents.length > 0 && (
        <Card className="space-y-3">
          <h3 className="text-sm font-bold text-ink-900">
            Dokumen Verifikasi Organizer (Privat &amp; Tercatat Audit)
          </h3>
          <div className="flex flex-wrap gap-2">
            {program.organizer.documents.map((doc) => (
              <PrivateDocumentButton
                key={doc.id}
                docId={doc.id}
                label={`${doc.docType} (${Math.round(doc.sizeBytes / 1024)} KB)`}
              />
            ))}
          </div>
        </Card>
      )}

      <Card className="space-y-2">
        <h3 className="text-sm font-bold text-ink-900">Deskripsi Program</h3>
        <div
          className="article-prose text-sm"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(program.description) }}
        />
      </Card>

      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">
          Paket Donasi Unit ({program.packages.length})
        </h3>
        <ProgramPackagesAdminCard
          programId={program.id}
          initialPackages={program.packages}
        />
      </Card>

      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">
          Kabar Program ({program.updates.length})
        </h3>
        {program.updates.length === 0 ? (
          <p className="text-xs text-ink-500">Belum ada kabar program.</p>
        ) : (
          <div className="space-y-3">
            {program.updates.map((upd) => (
              <div
                key={upd.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border-subtle p-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-ink-900">{upd.title}</p>
                    {upd.isHidden && <Badge variant="danger">Disembunyikan</Badge>}
                  </div>
                  <p className="text-xs text-ink-500">
                    {formatDate(upd.publishedAt, "datetime")}
                  </p>
                </div>
                <ProgramUpdateHideButton updateId={upd.id} isHidden={upd.isHidden} />
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">
          Riwayat Perubahan Status (Audit Log)
        </h3>
        {program.statusLogs.length === 0 ? (
          <p className="text-xs text-ink-500">Belum ada catatan audit.</p>
        ) : (
          <ul className="divide-y divide-border-subtle text-xs">
            {program.statusLogs.map((log) => (
              <li key={log.id} className="flex items-center justify-between gap-2 py-2">
                <span className="font-semibold text-ink-900">{log.action}</span>
                <span className="text-ink-500">{formatDate(log.createdAt, "datetime")}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
