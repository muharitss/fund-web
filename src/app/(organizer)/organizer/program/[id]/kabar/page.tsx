import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgramStatus } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { OrganizerUpdateManager } from "@/components/program/organizer-update-manager";
import { Card } from "@/components/ui/card";
import { requireVerifiedOrganizerPage } from "@/features/organizers/services/require-organizer-page";
import { isCloudinaryConfigured } from "@/lib/cloudinary/client";
import { prisma } from "@/lib/db/prisma";
import { sanitizeHtml } from "@/lib/utils/sanitize";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kabar Terbaru Program",
};

export default async function OrganizerProgramKabarPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { organizer } = await requireVerifiedOrganizerPage(
    `/organizer/program/${id}/kabar`,
    "MANAGE_UPDATES",
  );

  const program = await prisma.program.findFirst({
    where: { id, organizerId: organizer.id },
    select: {
      id: true,
      title: true,
      status: true,
      updates: {
        orderBy: { publishedAt: "desc" },
        select: {
          id: true,
          title: true,
          content: true,
          imageUrl: true,
          imageUrls: true,
          isHidden: true,
          publishedAt: true,
        },
      },
    },
  });

  if (!program) {
    notFound();
  }

  const canManage =
    program.status === ProgramStatus.ACTIVE ||
    program.status === ProgramStatus.COMPLETED;

  return (
    <div className="space-y-4 px-4 py-4">
      <Link
        href={`/organizer/program/${program.id}`}
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Detail Program</span>
      </Link>

      <Card className="p-4">
        <p className="text-xs text-ink-500">Kabar Terbaru Program</p>
        <h1 className="text-base font-bold text-ink-900">{program.title}</h1>
      </Card>

      {canManage ? (
        <OrganizerUpdateManager
          programId={program.id}
          canUploadImages={isCloudinaryConfigured()}
          updates={program.updates.map((u) => ({
            id: u.id,
            title: u.title,
            rawContent: u.content,
            contentHtml: sanitizeHtml(u.content),
            imageUrls:
              u.imageUrls.length > 0
                ? u.imageUrls
                : u.imageUrl
                  ? [u.imageUrl]
                  : [],
            isHidden: u.isHidden,
            publishedAt: u.publishedAt,
          }))}
        />
      ) : (
        <Card className="p-4 text-xs text-ink-500">
          Kabar terbaru hanya dapat dikelola ketika program berstatus Aktif atau Selesai.
        </Card>
      )}
    </div>
  );
}
