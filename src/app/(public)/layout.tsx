import type { ReactNode } from "react";
import { PublicShell } from "@/components/shared/public-shell";
import { getSuggestedFaqs } from "@/features/ai-assistant/services/get-suggested-faqs";
import {
  getSiteSettings,
  sanitizeEmailHref,
  sanitizeWhatsAppUrl,
} from "@/features/settings/services/get-site-settings";
import { isAIProviderAvailable } from "@/lib/ai";

export const dynamic = "force-dynamic";

export default async function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  const aiAvailable = isAIProviderAvailable();
  const [settings, suggestedFaqs] = await Promise.all([
    getSiteSettings(),
    aiAvailable ? getSuggestedFaqs(4) : Promise.resolve([]),
  ]);

  return (
    <PublicShell
      orgInfo={{
        name: settings.org.name,
        description: settings.org.description,
        whatsappHref: sanitizeWhatsAppUrl(settings.contact.whatsapp),
        emailHref: sanitizeEmailHref(settings.contact.email),
        emailLabel: settings.contact.email,
      }}
      aiAssistant={{
        available: aiAvailable,
        suggestedFaqs,
      }}
    >
      {children}
    </PublicShell>
  );
}
