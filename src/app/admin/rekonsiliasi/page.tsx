import type { Metadata } from "next";
import Link from "next/link";
import { WebhookEventResult } from "@prisma/client";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { FilterBar } from "@/components/admin/filter-bar";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { WebhookReconcileButton } from "@/components/admin/webhook-reconcile-button";
import { UrlPagination } from "@/components/shared/url-pagination";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listWebhookAnomalies } from "@/features/payments/services/list-webhook-anomalies";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Rekonsiliasi Anomali Webhook | Admin",
};

export default async function AdminReconciliationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireAdminPagePermission("/admin/rekonsiliasi", "FINANCE_VIEW");
  const canReconcile = hasAdminPermission(actor, "FINANCE_MANAGE");
  const raw = await searchParams;
  const q = typeof raw.q === "string" ? raw.q : undefined;
  const result =
    raw.result === "ANOMALY" || raw.result === "REJECTED" ? raw.result : undefined;
  const page = Math.max(1, Number(typeof raw.page === "string" ? raw.page : 1) || 1);

  const data = await listWebhookAnomalies({ q, result, page });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rekonsiliasi Anomali Webhook"
        description="Pemantauan event PaymentWebhookEvent berstatus ANOMALY atau REJECTED beserta tindak lanjut terverifikasi Midtrans."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs text-ink-500">Event ANOMALY</p>
            <p className="text-xl font-bold text-amber-700">{data.counts.anomaly}</p>
          </div>
          <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden="true" />
        </Card>
        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs text-ink-500">Event REJECTED (Signature / Validasi)</p>
            <p className="text-xl font-bold text-danger">{data.counts.rejected}</p>
          </div>
          <ShieldAlert className="h-5 w-5 text-danger" aria-hidden="true" />
        </Card>
      </div>

      <FilterBar
        actionPath="/admin/rekonsiliasi"
        searchValue={q}
        searchPlaceholder="Cari Order ID atau Provider Transaction ID..."
        resetHref="/admin/rekonsiliasi"
        selects={[
          {
            name: "result",
            label: "Hasil Event",
            value: result ?? "",
            options: [
              { value: "", label: "Semua (ANOMALY & REJECTED)" },
              { value: "ANOMALY", label: "ANOMALY" },
              { value: "REJECTED", label: "REJECTED" },
            ],
          },
        ]}
      />

      {data.items.length === 0 ? (
        <EmptyState
          title="Tidak ada anomali webhook"
          description="Belum ada event webhook berstatus ANOMALY atau REJECTED sesuai filter."
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-border-subtle bg-slate-50 text-ink-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Waktu (WIB)</th>
                <th className="px-4 py-3 font-semibold">Order ID</th>
                <th className="px-4 py-3 font-semibold">Hasil Event</th>
                <th className="px-4 py-3 font-semibold">Status Pembayaran Saat Ini</th>
                <th className="px-4 py-3 font-semibold">Payload (Termasking)</th>
                <th className="px-4 py-3 font-semibold">Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {data.items.map((item) => (
                <tr key={item.id} className="align-top hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-ink-500">
                    {formatDate(item.createdAt, "datetime")}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink-900">{item.orderId}</p>
                    <p className="text-[11px] text-ink-500">
                      Webhook: {item.transactionStatus} · Sig:{" "}
                      {item.signatureValid ? "Valid" : "Tidak Valid"}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        item.result === WebhookEventResult.ANOMALY
                          ? "warning"
                          : "danger"
                      }
                    >
                      {item.result}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    {item.paymentStatus ? (
                      <div className="space-y-1">
                        <StatusBadge status={item.paymentStatus} />
                        {item.paymentAmount && (
                          <p className="text-[11px] text-ink-500">
                            {formatRupiah(item.paymentAmount)}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-ink-500">Order tidak ditemukan</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <details className="max-w-xs">
                      <summary className="cursor-pointer font-medium text-primary hover:underline">
                        Lihat Payload
                      </summary>
                      <pre className="mt-1.5 max-h-40 overflow-auto rounded bg-slate-900 p-2 text-[10px] text-slate-100">
                        {JSON.stringify(item.maskedPayload, null, 2)}
                      </pre>
                    </details>
                  </td>
                  <td className="px-4 py-3">
                    {canReconcile && item.paymentStatus ? (
                      <WebhookReconcileButton orderId={item.orderId} />
                    ) : (
                      <Link
                        href={`/admin/donasi?q=${encodeURIComponent(item.orderId)}`}
                        className="font-medium text-primary hover:underline"
                      >
                        Cari di Transaksi
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <UrlPagination
        page={data.page}
        totalPages={data.totalPages}
        paramName="page"
      />
    </div>
  );
}
