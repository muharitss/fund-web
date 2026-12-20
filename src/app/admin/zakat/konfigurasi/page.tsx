import type { Metadata } from "next";
import { AlertCircle } from "lucide-react";
import { ZakatConfigForm } from "@/components/admin/zakat-config-form";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatDecimalId } from "@/features/zakat/calculators/decimal-math";
import {
  getActiveZakatConfig,
  listZakatConfigHistory,
} from "@/features/zakat/services/get-active-config";
import { fetchLiveGoldPrice } from "@/features/zakat/services/gold-price";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Konfigurasi Nisab Zakat | Admin",
};

export default async function AdminZakatConfigPage() {
  await requireAdminPagePermission("/admin/zakat/konfigurasi", "FINANCE_MANAGE");
  const [activeConfig, history, liveGoldPrice] = await Promise.all([
    getActiveZakatConfig(undefined, { includeLiveGoldPrice: false }),
    listZakatConfigHistory(20),
    fetchLiveGoldPrice(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-ink-900">
          Konfigurasi Nisab &amp; Tarif Zakat
        </h2>
        <p className="text-sm text-ink-500">
          Parameter ini menjadi acuan kalkulator dan transaksi zakat. Perubahan
          selalu tercatat di audit log dan tidak mengubah transaksi lama.
        </p>
      </div>

      {activeConfig ? (
        <Card className="space-y-3 border-emerald-200 bg-emerald-50/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge variant="success">Aktif</Badge>
              <span className="text-xs text-ink-500">
                Berlaku mulai {formatDate(activeConfig.effectiveFrom, "short")}
              </span>
            </div>
            {activeConfig.hijriYear && (
              <span className="text-xs font-medium text-ink-700">
                Tahun {activeConfig.hijriYear} H
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div>
              <p className="text-ink-500">Harga Emas/gr</p>
              <p className="font-semibold text-ink-900">
                {formatRupiah(activeConfig.goldPricePerGram)}
              </p>
            </div>
            <div>
              <p className="text-ink-500">Nisab Maal</p>
              <p className="font-semibold text-ink-900">
                {formatRupiah(activeConfig.nisabMaal)}
              </p>
            </div>
            <div>
              <p className="text-ink-500">Nisab Penghasilan/bln</p>
              <p className="font-semibold text-ink-900">
                {formatRupiah(activeConfig.nisabIncomeMonthly)}
              </p>
            </div>
            <div>
              <p className="text-ink-500">Fitrah / Jiwa</p>
              <p className="font-semibold text-ink-900">
                {formatRupiah(activeConfig.fitrahAmountPerPerson)}
              </p>
            </div>
            <div>
              <p className="text-ink-500">Harga Perak/gr</p>
              <p className="font-semibold text-ink-900">
                {formatRupiah(activeConfig.silverPricePerGram)}
              </p>
            </div>
            <div>
              <p className="text-ink-500">Nisab Pertanian</p>
              <p className="font-semibold text-ink-900">
                {formatDecimalId(activeConfig.nisabAgricultureKg)} kg
              </p>
            </div>
            <div>
              <p className="text-ink-500">Fidyah / Hari</p>
              <p className="font-semibold text-ink-900">
                {formatRupiah(activeConfig.fidyahAmountPerDay)}
              </p>
            </div>
            <div>
              <p className="text-ink-500">Kafarat / Porsi</p>
              <p className="font-semibold text-ink-900">
                {formatRupiah(activeConfig.kafaratMealUnitAmount)}
              </p>
            </div>
          </div>
          <p className="text-xs text-ink-700">
            <span className="font-semibold">Rujukan:</span>{" "}
            {activeConfig.sourceNote}
          </p>
        </Card>
      ) : (
        <Card className="flex items-start gap-3 border-amber-200 bg-warning-soft/50">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div className="space-y-1 text-sm">
            <p className="font-semibold text-amber-900">
              Belum ada konfigurasi zakat aktif
            </p>
            <p className="text-xs text-amber-800">
              Kalkulator zakat publik tidak dapat menerima pembayaran sampai
              admin mengaktifkan konfigurasi pertama.
            </p>
          </div>
        </Card>
      )}

      <ZakatConfigForm
        key={activeConfig?.id ?? "new"}
        activeConfig={activeConfig}
        liveGoldPrice={liveGoldPrice}
      />

      <Card className="space-y-3 overflow-x-auto">
        <h3 className="text-base font-bold text-ink-900">
          Riwayat Perubahan Konfigurasi
        </h3>
        {history.length === 0 ? (
          <p className="text-sm text-ink-500">
            Belum ada riwayat konfigurasi tersimpan.
          </p>
        ) : (
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border-subtle text-ink-500">
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Berlaku</th>
                <th className="py-2 pr-3 font-medium">Nisab Maal</th>
                <th className="py-2 pr-3 font-medium">Nisab Bln</th>
                <th className="py-2 pr-3 font-medium">Fitrah/Jiwa</th>
                <th className="py-2 pr-3 font-medium">Tarif</th>
                <th className="py-2 font-medium">Rujukan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {history.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-3">
                    <Badge variant={item.isActive ? "success" : "neutral"}>
                      {item.isActive ? "Aktif" : "Arsip"}
                    </Badge>
                  </td>
                  <td className="py-2.5 pr-3 text-ink-700">
                    {formatDate(item.effectiveFrom, "short")}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-ink-900">
                    {formatRupiah(item.nisabMaal)}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-ink-900">
                    {formatRupiah(item.nisabIncomeMonthly)}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-ink-900">
                    {formatRupiah(item.fitrahAmountPerPerson)}
                  </td>
                  <td className="py-2.5 pr-3 text-ink-700">
                    {formatDecimalId((Number(item.rateIncome) * 100).toFixed(3))}% /{" "}
                    {formatDecimalId((Number(item.rateMaal) * 100).toFixed(3))}%
                  </td>
                  <td className="py-2.5 text-ink-700">{item.sourceNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
