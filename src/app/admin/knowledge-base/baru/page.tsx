import type { Metadata } from "next";
import Link from "next/link";
import { AIKnowledgeCategory } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { AIKnowledgeForm } from "@/components/admin/ai-knowledge-form";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdminPagePermission } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tambah Knowledge Base | Admin",
};

export default async function AdminNewKnowledgePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPagePermission("/admin/knowledge-base", "MODERATOR_MANAGE");
  const raw = await searchParams;
  const rawTitle = typeof raw.title === "string" ? raw.title.trim().slice(0, 150) : "";
  const rawCategory = typeof raw.category === "string" ? raw.category : "";
  const prefillCategory = Object.values(AIKnowledgeCategory).includes(
    rawCategory as AIKnowledgeCategory,
  )
    ? (rawCategory as AIKnowledgeCategory)
    : undefined;

  return (
    <div className="space-y-4">
      <Link
        href="/admin/knowledge-base"
        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kembali</span>
      </Link>
      <PageHeader title="Tambah Pengetahuan AI Assistant" />
      <AIKnowledgeForm
        prefill={
          rawTitle || prefillCategory
            ? { title: rawTitle || undefined, category: prefillCategory }
            : undefined
        }
      />
    </div>
  );
}
