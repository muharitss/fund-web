import type { Metadata } from "next";
import Link from "next/link";
import {
  Building2,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { SafeImage } from "@/components/shared/safe-image";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  getSiteSettings,
  sanitizeEmailHref,
  sanitizeHttpUrl,
  sanitizeWhatsAppUrl,
} from "@/features/settings/services/get-site-settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tentang Kami",
  description:
    "Profil lembaga, informasi legalitas, kontak resmi, dan kanal komunikasi Fund & Zakat.",
};

export default async function TentangKamiPage() {
  const settings = await getSiteSettings();
  const whatsappHref = sanitizeWhatsAppUrl(settings.contact.whatsapp);
  const emailHref = sanitizeEmailHref(settings.contact.email);
  const websiteHref = sanitizeHttpUrl(settings.contact.website);

  const socialLinks = [
    { label: "Instagram", href: sanitizeHttpUrl(settings.social.instagram) },
    { label: "Facebook", href: sanitizeHttpUrl(settings.social.facebook) },
    { label: "YouTube", href: sanitizeHttpUrl(settings.social.youtube) },
    { label: "TikTok", href: sanitizeHttpUrl(settings.social.tiktok) },
  ].filter((item): item is { label: string; href: string } => Boolean(item.href));

  return (
    <div className="space-y-4 px-4 py-4">
      <Card className="space-y-3">
        <div className="flex items-center gap-3">
          {settings.org.logoUrl ? (
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-white">
              <SafeImage
                src={settings.org.logoUrl}
                alt={`Logo ${settings.org.name}`}
                fill
                sizes="48px"
                className="object-contain p-1"
              />
            </div>
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Building2 className="h-6 w-6" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-ink-900">
              {settings.org.name}
            </h1>
            <p className="text-xs text-ink-500">Profil Lembaga</p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-ink-700">
          {settings.org.description}
        </p>

        {settings.org.address && (
          <div className="flex items-start gap-2 rounded-lg bg-secondary p-3 text-xs text-ink-700">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>{settings.org.address}</span>
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink-900">
            Informasi Legalitas
          </h2>
        </div>

        {settings.legal.items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border-subtle bg-secondary p-3 text-xs text-ink-500">
            Informasi legalitas belum dilengkapi.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {settings.legal.items.map((item, idx) => (
              <li
                key={`${item.label}-${idx}`}
                className="flex flex-col gap-1 rounded-lg border border-border-subtle bg-secondary p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink-900">
                    {item.label}
                  </span>
                  {item.isPlaceholder && (
                    <Badge variant="warning" className="shrink-0">
                      Contoh / Demo
                    </Badge>
                  )}
                </div>
                <span className="text-xs text-ink-500">{item.number}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {(whatsappHref || emailHref || websiteHref) && (
        <Card className="space-y-3">
          <h2 className="text-base font-bold text-ink-900">Kontak Resmi</h2>
          <div className="space-y-2">
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-border-subtle px-3.5 py-2.5 text-sm font-medium text-ink-900 hover:bg-slate-50"
              >
                <span className="inline-flex items-center gap-2.5">
                  <MessageCircle className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>WhatsApp Layanan</span>
                </span>
                <ExternalLink className="h-4 w-4 text-ink-500" aria-hidden="true" />
              </a>
            )}
            {emailHref && settings.contact.email && (
              <a
                href={emailHref}
                className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-border-subtle px-3.5 py-2.5 text-sm font-medium text-ink-900 hover:bg-slate-50"
              >
                <span className="inline-flex min-w-0 items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate">{settings.contact.email}</span>
                </span>
              </a>
            )}
            {websiteHref && (
              <a
                href={websiteHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-border-subtle px-3.5 py-2.5 text-sm font-medium text-ink-900 hover:bg-slate-50"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Website Resmi</span>
                </span>
                <ExternalLink className="h-4 w-4 text-ink-500" aria-hidden="true" />
              </a>
            )}
          </div>
        </Card>
      )}

      {socialLinks.length > 0 && (
        <Card className="space-y-3">
          <h2 className="text-base font-bold text-ink-900">Media Sosial</h2>
          <div className="flex flex-wrap gap-2">
            {socialLinks.map((social) => (
              <a
                key={social.label}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3.5 text-xs font-semibold text-ink-700 hover:bg-slate-50"
              >
                <span>{social.label}</span>
                <ExternalLink className="h-3.5 w-3.5 text-ink-500" aria-hidden="true" />
              </a>
            ))}
          </div>
        </Card>
      )}

      <Card className="space-y-2">
        <h2 className="text-base font-bold text-ink-900">Layanan &amp; Transparansi</h2>
        <div className="flex flex-col gap-2">
          <Link
            href="/transparansi"
            className="flex min-h-11 items-center justify-between rounded-lg border border-border-subtle px-3.5 text-sm font-medium text-ink-900 hover:bg-slate-50"
          >
            <span>Transparansi Penghimpunan &amp; Penyaluran Dana</span>
            <span className="text-xs text-primary">Buka →</span>
          </Link>
          <Link
            href="/donasi/lacak"
            className="flex min-h-11 items-center justify-between rounded-lg border border-border-subtle px-3.5 text-sm font-medium text-ink-900 hover:bg-slate-50"
          >
            <span>Lacak Status Donasi &amp; Zakat Guest</span>
            <span className="text-xs text-primary">Buka →</span>
          </Link>
        </div>
      </Card>

      <Card className="space-y-2">
        <h2 className="text-base font-bold text-ink-900">Privasi &amp; Pelacakan</h2>
        <p className="text-xs leading-relaxed text-ink-600">
          Saat Anda membuka tautan program yang dibagikan relawan fundraiser (parameter{" "}
          <code>?ref=</code>), kami menyimpan kode referral tersebut dalam cookie aman selama
          7 hari untuk mencatat atribusi donasi secara transparan tanpa melacak aktivitas di luar
          platform.
        </p>
      </Card>
    </div>
  );
}
