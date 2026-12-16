import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgramStatus } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { OrganizerProgramForm } from "@/components/program/organizer-program-form";
import { Card } from "@/components/ui/card";
import { requireVerifiedOrganizerPage } from "@/features/organizers/services/require-organizer-page";
import { getOwnedProgramForEdit } from "@/features/programs/services/get-program-stats";
import { isCloudinaryConfigured } from "@/lib/cloudinary/client";
import { prisma } from "@/lib/db/prisma";
import { formatJakartaDateInput } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit Program",
};

export default async function EditOrganizerProgramPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { organizer } = await requireVerifiedOrganizerPage(
    `/organizer/program/${id}/edit`,
    "MANAGE_PROGRAMS",
  );

  const [program, categories] = await Promise.all([
    getOwnedProgramForEdit(organizer.id, id),
    prisma.programCategory.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, type: true },
    }),
  ]);

  if (!program) {
    notFound();
  }

  const isEditable =
    program.status === ProgramStatus.DRAFT ||
    program.status === ProgramStatus.REJECTED;

  return (
    <div className="space-y-4 px-4 py-4">
      <Link
        href={`/organizer/program/${program.id}`}
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Detail Program</span>
      </Link>

      {isEditable ? (
        <OrganizerProgramForm
          mode="edit"
          categories={categories}
          canUploadCover={isCloudinaryConfigured()}
          initialData={{
            id: program.id,
            title: program.title,
            categoryId: program.categoryId,
            summary: program.summary,
            description: program.description,
            targetAmount: program.targetAmount,
            startDate: formatJakartaDateInput(program.startDate),
            endDate: program.endDate
              ? formatJakartaDateInput(program.endDate)
              : "",
            coverImageUrl: program.coverImageUrl,
            supportingDocUrl: program.supportingDocUrl ?? "",
            packages: program.packages,
          }}
        />
      ) : (
        <Card className="space-y-2 p-4">
          <h2 className="text-base font-bold text-ink-900">Program Terkunci</h2>
          <p className="text-xs text-ink-500">
            Field inti program tidak dapat diubah saat berstatus Menunggu Review, Aktif, atau Selesai. Gunakan menu Kabar Terbaru untuk membagikan perkembangan program.
          </p>
        </Card>
      )}
    </div>
  );
}
