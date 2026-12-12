import type { Metadata } from "next";
import Link from "next/link";
import { Calculator } from "lucide-react";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Zakat",
  description: "Kalkulator dan pembayaran zakat segera hadir.",
};

export default function ZakatPlaceholderPage() {
  return (
    <div className="space-y-4 px-4 py-6">
      <Card className="space-y-3 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Calculator className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-bold text-ink-900">Kalkulator Zakat</h1>
        <p className="text-sm text-ink-500">
          Segera hadir. Fitur hitung zakat penghasilan, maal, dan fitrah sedang
          disiapkan pada tahap berikutnya.
        </p>
        <div className="pt-2">
          <Link
            href="/program?kategori=ZAKAT"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Lihat Program Zakat
          </Link>
        </div>
      </Card>
    </div>
  );
}
