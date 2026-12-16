import type { Metadata } from "next";
import { PrayerStatus } from "@prisma/client";
import { ShieldAlert } from "lucide-react";
import { FilterBar } from "@/components/admin/filter-bar";
import { PageHeader } from "@/components/admin/page-header";
import { PrayerModerationList } from "@/components/admin/prayer-moderation-list";
import { Card } from "@/components/ui/card";
import { listPrayerModerationQueue } from "@/features/prayers/services/list-moderation-queue";
import { requireAdminPagePermission } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Moderasi Doa | Admin",
};

export default async function AdminPrayerModerationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPagePermission("/admin/doa", "MODERATOR_MANAGE");
  const raw = await searchParams;
  const statusRaw = typeof raw.status === "string" ? raw.status : undefined;
  const status =
    statusRaw && Object.values(PrayerStatus).includes(statusRaw as PrayerStatus)
      ? (statusRaw as PrayerStatus)
      : PrayerStatus.PENDING;
  const programId =
    typeof raw.programId === "string" && raw.programId ? raw.programId : undefined;
  const page = Math.max(1, Number(typeof raw.page === "string" ? raw.page : 1) || 1);

  const data = await listPrayerModerationQueue({ status, programId, page });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Moderasi Doa Donatur"
        description="Antrean terlama ditampilkan lebih dulu. Doa dari donasi belum PAID tidak dapat disetujui."
      />

      <Card className="border-amber-200 bg-warning-soft/50 p-3.5">
        <div className="flex items-start gap-2.5 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>Pedoman Moderasi:</strong> Tolak doa yang mengandung SARA,
            iklan/spam, promosi tautan komersial, data pribadi sensitif (nomor HP,
            rekening, alamat pribadi), atau ujaran kebencian.
          </p>
        </div>
      </Card>

      <FilterBar
        actionPath="/admin/doa"
        searchPlaceholder="(Gunakan filter status/program)"
        resetHref="/admin/doa"
        selects={[
          {
            name: "status",
            label: "Status",
            value: data.activeStatus,
            options: [
              { value: PrayerStatus.PENDING, label: "Menunggu" },
              { value: PrayerStatus.APPROVED, label: "Disetujui" },
              { value: PrayerStatus.REJECTED, label: "Ditolak" },
            ],
          },
          {
            name: "programId",
            label: "Program",
            value: programId ?? "",
            options: [
              { value: "", label: "Semua Program" },
              ...data.programs.map((p) => ({ value: p.id, label: p.title })),
            ],
          },
        ]}
      />

      <PrayerModerationList items={data.items} />
    </div>
  );
}
