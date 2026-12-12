import { Card } from "@/components/ui/card";

export default function AdminDashboardPage() {
  return (
    <Card>
      <h2 className="text-base font-semibold text-ink-900">
        Ringkasan Admin
      </h2>
      <p className="mt-1 text-sm text-ink-500">
        Kerangka dashboard admin aktif. Modul statistik dan manajemen akan
        dilengkapi pada Phase 7.
      </p>
    </Card>
  );
}
