import type { Metadata } from "next";
import { TransparencySummary } from "@/components/public/transparency-summary";
import { getPublicTransparencySummary } from "@/features/ledger/services/get-public-transparency";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Transparansi Dana",
  description:
    "Ringkasan terbuka penghimpunan dan penyaluran Dana Donasi serta Dana Zakat Fund & Zakat.",
};

export default async function TransparansiPage() {
  const data = await getPublicTransparencySummary();

  return (
    <div className="px-4 py-4">
      <TransparencySummary data={data} />
    </div>
  );
}
