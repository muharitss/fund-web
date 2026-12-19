import type { Metadata } from "next";
import Link from "next/link";
import { VerificationStatus } from "@prisma/client";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { UrlPagination } from "@/components/shared/url-pagination";
import { VERIFICATION_STATUS_META } from "@/config/program";
import { listOrganizerApplications } from "@/features/organizers/services/review-organizer";
import { formatDate } from "@/lib/utils/format";
import {
  documentExpiryFilterSchema,
  verificationStatusFilterSchema,
} from "@/lib/validations/organizer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verifikasi Organizer",
};

const FILTER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "", label: "Semua" },
  { value: VerificationStatus.SUBMITTED, label: "Menunggu Verifikasi" },
  { value: VerificationStatus.APPROVED, label: "Terverifikasi" },
  { value: VerificationStatus.REJECTED, label: "Ditolak" },
  { value: VerificationStatus.DRAFT, label: "Draft" },
];

export default async function AdminOrganizerListPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPagePermission("/admin/organizer", "VERIFIER_MANAGE");
  const rawSearch = await searchParams;
  const rawStatus = Array.isArray(rawSearch.status)
    ? rawSearch.status[0]
    : rawSearch.status;
  const rawDocStatus = Array.isArray(rawSearch.docStatus)
    ? rawSearch.docStatus[0]
    : rawSearch.docStatus;
  const rawPage = Array.isArray(rawSearch.halaman)
    ? rawSearch.halaman[0]
    : rawSearch.halaman;
  const parsedStatus = verificationStatusFilterSchema.safeParse(rawStatus);
  const parsedDocStatus = documentExpiryFilterSchema.safeParse(rawDocStatus);
  const activeStatus = parsedStatus.success ? parsedStatus.data : undefined;
  const activeDocStatus = parsedDocStatus.success ? parsedDocStatus.data : undefined;
  const page = Math.max(1, Number.parseInt(rawPage ?? "1", 10) || 1);

  const list = await listOrganizerApplications({
    status: activeStatus,
    docStatus: activeDocStatus,
    page,
    pageSize: 20,
  });
  const items = list.items;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ink-900">Verifikasi Organizer</h2>
          <p className="text-xs text-ink-500">
            Tinjau profil lembaga/perorangan dan dokumen identitas secara privat.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTER_OPTIONS.map((opt) => {
            const isSelected = (activeStatus ?? "") === opt.value && !activeDocStatus;
            return (
              <Link
                key={opt.label}
                href={opt.value ? `/admin/organizer?status=${opt.value}` : "/admin/organizer"}
                className={`inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-semibold transition-colors ${
                  isSelected
                    ? "bg-primary text-white"
                    : "border border-border-subtle bg-white text-ink-700 hover:bg-slate-50"
                }`}
              >
                {opt.label}
              </Link>
            );
          })}
          <Link
            href="/admin/organizer?docStatus=EXPIRING"
            className={`inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-semibold transition-colors ${
              activeDocStatus === "EXPIRING"
                ? "bg-amber-600 text-white"
                : "border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
            }`}
          >
            Dokumen Akan Kedaluwarsa
          </Link>
          <Link
            href="/admin/organizer?docStatus=EXPIRED"
            className={`inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-semibold transition-colors ${
              activeDocStatus === "EXPIRED"
                ? "bg-danger text-white"
                : "border border-red-300 bg-red-50 text-red-900 hover:bg-red-100"
            }`}
          >
            Dokumen Kedaluwarsa
          </Link>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Belum ada pengajuan organizer"
          description="Data pengajuan organizer sesuai filter akan muncul di sini."
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-border-subtle bg-slate-50 text-xs text-ink-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Organizer</th>
                <th className="px-4 py-3 font-semibold">Jenis</th>
                <th className="px-4 py-3 font-semibold">Program</th>
                <th className="px-4 py-3 font-semibold">Dokumen</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Diperbarui</th>
                <th className="px-4 py-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {items.map((item) => {
                const meta = VERIFICATION_STATUS_META[item.verificationStatus];
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink-900">{item.name}</p>
                      <p className="text-xs text-ink-500">{item.userEmail}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-700">
                      {item.type === "INSTITUTION" ? "Lembaga" : "Perorangan"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <Link
                        href={`/admin/program?organizerId=${item.id}`}
                        className="font-semibold text-primary hover:underline"
                      >
                        {item.programCount} program
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-700">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{item.documentCount} berkas</span>
                        {item.expiredDocCount > 0 && (
                          <Badge variant="danger">{item.expiredDocCount} kedaluwarsa</Badge>
                        )}
                        {item.expiringDocCount > 0 && (
                          <Badge variant="warning">{item.expiringDocCount} segera habis</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-500">
                      {formatDate(item.updatedAt, "short")}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/organizer/${item.id}`}
                        className="inline-flex min-h-9 items-center rounded-lg border border-border-subtle px-3 text-xs font-semibold text-ink-900 hover:bg-slate-100"
                      >
                        Tinjau
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {list.totalPages > 1 && (
        <UrlPagination
          page={list.page}
          totalPages={list.totalPages}
          paramName="halaman"
        />
      )}
    </div>
  );
}
