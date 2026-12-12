import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Card } from "@/components/ui/card";
import { getAuditLogDetail } from "@/features/audit/services/list-audit-logs";
import { requirePageRole } from "@/lib/auth/guards";
import { formatDate } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detail Audit Log | Admin",
};

export default async function AdminAuditLogDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePageRole("/admin/audit-log", Role.ADMIN);
  const { id } = await params;
  const log = await getAuditLogDetail(id);
  if (!log) notFound();

  return (
    <div className="space-y-6">
      <Link
        href="/admin/audit-log"
        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kembali</span>
      </Link>

      <PageHeader
        title={log.action}
        description={`${log.entityType} (${log.entityId}) · ${formatDate(log.createdAt, "datetime")}`}
      />

      <Card className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-4">
        <div>
          <p className="text-ink-500">Tipe Aktor</p>
          <p className="font-semibold text-ink-900">{log.actorType}</p>
        </div>
        <div>
          <p className="text-ink-500">Aktor</p>
          <p className="font-semibold text-ink-900">
            {log.actor ? `${log.actor.name ?? "-"} (${log.actor.email})` : log.actorId ?? "-"}
          </p>
        </div>
        <div>
          <p className="text-ink-500">Entitas</p>
          <p className="font-mono font-semibold text-ink-900">
            {log.entityType}:{log.entityId}
          </p>
        </div>
        <div>
          <p className="text-ink-500">IP Address</p>
          <p className="font-mono text-ink-900">{log.ip ?? "-"}</p>
        </div>
      </Card>

      <Card className="space-y-3 overflow-x-auto">
        <h3 className="text-sm font-bold text-ink-900">
          Perbandingan Perubahan (Before / After)
        </h3>
        {log.diff.length === 0 ? (
          <p className="text-xs text-ink-500">
            Tidak ada payload before/after tercatat pada entri ini.
          </p>
        ) : (
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="border-b border-border-subtle bg-slate-50 text-ink-500">
              <tr>
                <th className="px-3 py-2 font-semibold">Field</th>
                <th className="px-3 py-2 font-semibold">Sebelum (Before)</th>
                <th className="px-3 py-2 font-semibold">Sesudah (After)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {log.diff.map((row) => (
                <tr key={row.key} className={row.changed ? "bg-amber-50/40" : ""}>
                  <td className="px-3 py-2 font-mono font-semibold text-ink-900">
                    {row.key}
                  </td>
                  <td className="break-all px-3 py-2 font-mono text-ink-600">
                    {row.before}
                  </td>
                  <td className="break-all px-3 py-2 font-mono text-ink-900">
                    {row.after}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
