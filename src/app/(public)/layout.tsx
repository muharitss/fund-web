import type { ReactNode } from "react";
import { PublicShell } from "@/components/shared/public-shell";
import {
  getSiteSettings,
  sanitizeEmailHref,
  sanitizeWhatsAppUrl,
} from "@/features/settings/services/get-site-settings";

export const dynamic = "force-dynamic";

export default async function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  const settings = await getSiteSettings();

  return (
    <PublicShell
      orgInfo={{
        name: settings.org.name,
        description: settings.org.description,
        whatsappHref: sanitizeWhatsAppUrl(settings.contact.whatsapp),
        emailHref: sanitizeEmailHref(settings.contact.email),
        emailLabel: settings.contact.email,
      }}
    >
      {children}
    </PublicShell>
  );
}
