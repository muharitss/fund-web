import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OrganizerProgramForm } from "@/components/program/organizer-program-form";
import { requireVerifiedOrganizerPage } from "@/features/organizers/services/require-organizer-page";
import { isCloudinaryConfigured } from "@/lib/cloudinary/client";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Buat Program Baru",
};

export default async function NewOrganizerProgramPage() {
  await requireVerifiedOrganizerPage("/organizer/program/baru", "MANAGE_PROGRAMS");
  const categories = await prisma.programCategory.findMany({
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true, type: true },
  });

  return (
    <div className="space-y-4 px-4 py-4">
      <Link
        href="/organizer/program"
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Daftar Program</span>
      </Link>

      <OrganizerProgramForm
        mode="create"
        categories={categories}
        canUploadCover={isCloudinaryConfigured()}
      />
    </div>
  );
}
