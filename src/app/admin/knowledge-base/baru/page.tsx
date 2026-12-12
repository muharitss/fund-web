import type { Metadata } from "next";
import Link from "next/link";
import { Role } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { AIKnowledgeForm } from "@/components/admin/ai-knowledge-form";
import { PageHeader } from "@/components/admin/page-header";
import { requirePageRole } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tambah Knowledge Base | Admin",
};

export default async function AdminNewKnowledgePage() {
  await requirePageRole("/admin/knowledge-base", Role.ADMIN);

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
      <AIKnowledgeForm />
    </div>
  );
}
