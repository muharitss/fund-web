import type { Metadata } from "next";
import Link from "next/link";
import { ProgramStatus } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { WorshipRemindersManager } from "@/components/account/worship-reminders-manager";
import { listUserWorshipReminders } from "@/features/reminders/services/manage-reminders";
import { requirePageUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pengingat Ibadah | Akun",
  description: "Kelola jadwal pengingat sedekah rutin dan haul zakat maal.",
};

export default async function AkunPengingatPage() {
  const user = await requirePageUser("/akun/pengingat");
  const [reminders, programs] = await Promise.all([
    listUserWorshipReminders(user.id),
    prisma.program.findMany({
      where: { status: ProgramStatus.ACTIVE },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 30,
      select: { id: true, title: true },
    }),
  ]);

  return (
    <div className="space-y-4 px-4 py-4">
      <Link
        href="/akun"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Akun</span>
      </Link>

      <div className="space-y-1">
        <h1 className="text-lg font-bold text-ink-900">
          Pengingat Sedekah &amp; Haul Zakat
        </h1>
        <p className="text-xs text-ink-500">
          Atur jadwal pengingat rutin harian, Jumat Berkah, bulanan, atau haul
          zakat tahunan.
        </p>
      </div>

      <WorshipRemindersManager
        reminders={reminders.map((r) => ({
          id: r.id,
          type: r.type,
          title: r.title,
          programId: r.programId,
          programTitle: r.programTitle,
          suggestedAmount: r.suggestedAmount,
          frequency: r.frequency,
          nextRunAt: r.nextRunAt.toISOString(),
          isActive: r.isActive,
        }))}
        programs={programs}
      />
    </div>
  );
}
