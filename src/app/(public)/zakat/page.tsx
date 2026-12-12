import type { Metadata } from "next";
import Link from "next/link";
import { Calculator } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ZakatCalculator } from "@/components/zakat/zakat-calculator";
import { getActiveZakatConfig } from "@/features/zakat/services/get-active-config";
import { getCurrentUser } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kalkulator Zakat",
  description:
    "Hitung dan tunaikan zakat penghasilan, zakat maal, dan zakat fitrah.",
};

export default async function ZakatPage() {
  const [activeConfig, currentUser] = await Promise.all([
    getActiveZakatConfig(),
    getCurrentUser(),
  ]);

  const midtransIsProduction =
    process.env.MIDTRANS_IS_PRODUCTION?.trim().toLowerCase() === "true" ||
    process.env.MIDTRANS_IS_PRODUCTION?.trim() === "1";

  return (
    <div className="space-y-4 px-4 py-4">
      <div className="space-y-1">
        <h1 className="text-lg font-bold text-ink-900">Kalkulator Zakat</h1>
        <p className="text-xs text-ink-500">
          Hitung zakat penghasilan, maal, dan fitrah sesuai acuan nisab yang
          ditetapkan lembaga.
        </p>
      </div>

      {!activeConfig ? (
        <Card className="space-y-3">
          <EmptyState
            title="Konfigurasi belum tersedia"
            description="Parameter nisab dan tarif zakat belum ditetapkan oleh admin. Pembayaran zakat dinonaktifkan sementara."
            icon={<Calculator className="h-6 w-6" aria-hidden="true" />}
            action={
              <Link
                href="/program"
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border-subtle bg-white px-4 text-sm font-semibold text-ink-900 hover:bg-slate-50"
              >
                Lihat Program Donasi
              </Link>
            }
          />
        </Card>
      ) : (
        <ZakatCalculator
          config={activeConfig}
          initialUser={
            currentUser
              ? {
                  name: currentUser.name ?? null,
                  email: currentUser.email ?? null,
                }
              : null
          }
          midtransClientKey={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY?.trim()}
          midtransIsProduction={midtransIsProduction}
        />
      )}
    </div>
  );
}
