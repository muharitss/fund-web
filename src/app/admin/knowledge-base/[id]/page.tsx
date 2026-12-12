import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { AIKnowledgeForm } from "@/components/admin/ai-knowledge-form";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { getKnowledgeEntryById } from "@/features/ai-assistant/services/knowledge/list";
import { requirePageRole } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detail Knowledge Base | Admin",
};

export default async function AdminEditKnowledgePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePageRole("/admin/knowledge-base", Role.ADMIN);
  const { id } = await params;
  const entry = await getKnowledgeEntryById(id);
  if (!entry) notFound();

  return (
    <div className="space-y-4">
      <Link
        href="/admin/knowledge-base"
        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kembali</span>
      </Link>
      <PageHeader
        title={`Edit: ${entry.title}`}
        actions={<StatusBadge status={entry.status} />}
      />
      <AIKnowledgeForm initial={entry} />
    </div>
  );
}
