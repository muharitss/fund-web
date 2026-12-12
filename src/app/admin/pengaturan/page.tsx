import type { Metadata } from "next";
import Link from "next/link";
import { Role } from "@prisma/client";
import { ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { SiteSettingsForm } from "@/components/admin/site-settings-form";
import { fetchSiteSettings } from "@/features/settings/services/get-site-settings";
import { requirePageRole } from "@/lib/auth/guards";
import { isCloudinaryConfigured } from "@/lib/cloudinary/upload";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pengaturan Situs | Admin",
};

export default async function AdminSiteSettingsPage() {
  await requirePageRole("/admin/pengaturan", Role.ADMIN);
  const settings = await fetchSiteSettings();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengaturan Situs & Profil Lembaga"
        description="Informasi ini ditampilkan di footer, drawer menu, dan halaman Tentang Kami."
        actions={
          <Link
            href="/tentang"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
          >
            <span>Lihat di situs</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <SiteSettingsForm
        settings={settings}
        cloudinaryEnabled={isCloudinaryConfigured()}
      />
    </div>
  );
}
