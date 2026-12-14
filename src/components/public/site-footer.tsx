import Link from "next/link";
import {
  sanitizeEmailHref,
  sanitizeWhatsAppUrl,
  type SiteSettings,
} from "@/features/settings/services/get-site-settings";

const FOOTER_LINKS = [
  { label: "Program", href: "/program" },
  { label: "Zakat", href: "/zakat" },
  { label: "Kabar", href: "/kabar" },
  { label: "Tentang", href: "/tentang" },
] as const;

export interface SiteFooterProps {
  settings: SiteSettings;
}

export function SiteFooter({ settings }: SiteFooterProps) {
  const whatsappHref = sanitizeWhatsAppUrl(settings.contact.whatsapp);
  const emailHref = sanitizeEmailHref(settings.contact.email);
  const currentYear = new Intl.DateTimeFormat("id-ID", {
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  const hasContactInfo = Boolean(
    settings.org.address ||
      (whatsappHref && settings.contact.whatsapp) ||
      (emailHref && settings.contact.email),
  );

  return (
    <footer className="bg-primary-hover px-4 py-6 text-xs text-emerald-50">
      <p className="leading-relaxed">{settings.org.description}</p>

      <nav aria-label="Tautan footer" className="mt-4">
        <ul className="flex flex-wrap items-center gap-x-5">
          {FOOTER_LINKS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="inline-flex min-h-11 items-center font-medium text-white hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {hasContactInfo && (
        <address className="mt-3 space-y-1 not-italic">
          <p className="font-semibold text-white">Kontak</p>
          {settings.org.address && (
            <p className="leading-relaxed">{settings.org.address}</p>
          )}
          {((whatsappHref && settings.contact.whatsapp) ||
            (emailHref && settings.contact.email)) && (
            <div className="flex flex-wrap items-center gap-x-4">
              {whatsappHref && settings.contact.whatsapp && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center text-white hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {settings.contact.whatsapp}
                </a>
              )}
              {emailHref && settings.contact.email && (
                <a
                  href={emailHref}
                  className="inline-flex min-h-11 max-w-full items-center text-white hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span className="truncate">{settings.contact.email}</span>
                </a>
              )}
            </div>
          )}
        </address>
      )}

      <p className="mt-4 border-t border-white/20 pt-3 text-[11px] text-emerald-50">
        &copy; {currentYear} {settings.org.name}
      </p>
    </footer>
  );
}
