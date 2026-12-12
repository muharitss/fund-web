import Link from "next/link";
import { Globe, Mail, MapPin, MessageCircle } from "lucide-react";
import {
  sanitizeEmailHref,
  sanitizeHttpUrl,
  sanitizeWhatsAppUrl,
  type SiteSettings,
} from "@/features/settings/services/get-site-settings";

export interface SiteFooterProps {
  settings: SiteSettings;
}

export function SiteFooter({ settings }: SiteFooterProps) {
  const whatsappHref = sanitizeWhatsAppUrl(settings.contact.whatsapp);
  const emailHref = sanitizeEmailHref(settings.contact.email);
  const websiteHref = sanitizeHttpUrl(settings.contact.website);

  return (
    <footer className="border-t border-border-subtle bg-white px-4 py-6 text-xs text-ink-500">
      <div className="space-y-3">
        <div>
          <p className="text-sm font-bold text-ink-900">{settings.org.name}</p>
          <p className="mt-1 leading-relaxed text-ink-500">
            {settings.org.description}
          </p>
        </div>

        {settings.org.address && (
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>{settings.org.address}</span>
          </div>
        )}

        {(whatsappHref || emailHref || websiteHref) && (
          <div className="flex flex-wrap gap-2 pt-1">
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-subtle px-2.5 py-1.5 font-medium text-ink-700 hover:bg-slate-50"
              >
                <MessageCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
            )}
            {emailHref && settings.contact.email && (
              <a
                href={emailHref}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-subtle px-2.5 py-1.5 font-medium text-ink-700 hover:bg-slate-50"
              >
                <Mail className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{settings.contact.email}</span>
              </a>
            )}
            {websiteHref && (
              <a
                href={websiteHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-subtle px-2.5 py-1.5 font-medium text-ink-700 hover:bg-slate-50"
              >
                <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Website</span>
              </a>
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-border-subtle pt-3">
          <Link
            href="/tentang"
            className="font-medium text-primary hover:text-primary-hover"
          >
            Tentang Kami
          </Link>
          <span>Zona waktu WIB</span>
        </div>
      </div>
    </footer>
  );
}
