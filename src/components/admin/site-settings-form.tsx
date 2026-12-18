"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveSiteSettingsAction } from "@/features/settings/actions/site-settings-actions";
import type { LegalItem, SiteSettings } from "@/features/settings/services/get-site-settings";

export function SiteSettingsForm({
  settings,
  cloudinaryEnabled,
}: {
  settings: SiteSettings;
  cloudinaryEnabled: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );

  const [orgName, setOrgName] = useState(settings.org.name);
  const [orgDescription, setOrgDescription] = useState(settings.org.description);
  const [orgLogoUrl, setOrgLogoUrl] = useState(settings.org.logoUrl ?? "");
  const [orgAddress, setOrgAddress] = useState(settings.org.address ?? "");

  const [contactWhatsapp, setContactWhatsapp] = useState(
    settings.contact.whatsapp ?? "",
  );
  const [contactEmail, setContactEmail] = useState(settings.contact.email ?? "");
  const [contactWebsite, setContactWebsite] = useState(
    settings.contact.website ?? "",
  );

  const [socialInstagram, setSocialInstagram] = useState(
    settings.social.instagram ?? "",
  );
  const [socialFacebook, setSocialFacebook] = useState(
    settings.social.facebook ?? "",
  );
  const [socialYoutube, setSocialYoutube] = useState(
    settings.social.youtube ?? "",
  );
  const [socialTiktok, setSocialTiktok] = useState(settings.social.tiktok ?? "");

  const [legalItems, setLegalItems] = useState<LegalItem[]>(
    settings.legal.items,
  );
  const [confirmLegalAccuracy, setConfirmLegalAccuracy] = useState(false);
  const [bannerIsActive, setBannerIsActive] = useState(
    settings.banner.isActive,
  );
  const [bannerText, setBannerText] = useState(settings.banner.text ?? "");
  const [bannerLinkUrl, setBannerLinkUrl] = useState(
    settings.banner.linkUrl ?? "",
  );

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/settings/upload-logo", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as { secureUrl?: string; error?: string };
      if (!res.ok || !data.secureUrl) {
        setFeedback({ ok: false, message: data.error ?? "Gagal mengunggah logo." });
        return;
      }
      setOrgLogoUrl(data.secureUrl);
      setFeedback({ ok: true, message: "Logo diunggah. Klik Simpan untuk menerapkan." });
    } catch {
      setFeedback({ ok: false, message: "Gagal menghubungi layanan unggahan." });
    } finally {
      input.value = "";
      setUploading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveSiteSettingsAction({
        orgName,
        orgDescription,
        orgLogoUrl,
        orgAddress,
        contactWhatsapp,
        contactEmail,
        contactWebsite,
        socialInstagram,
        socialFacebook,
        socialYoutube,
        socialTiktok,
        legalItems,
        confirmLegalAccuracy,
        bannerIsActive,
        bannerText,
        bannerLinkUrl,
      });
      setFeedback(res);
      if (res.ok) router.refresh();
    });
  }

  const hasOfficialLegal = legalItems.some((item) => !item.isPlaceholder);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">Identitas Lembaga</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Nama Lembaga"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            required
          />
          <Input
            label="URL Logo (https:// atau /...)"
            value={orgLogoUrl}
            onChange={(e) => setOrgLogoUrl(e.target.value)}
            placeholder="https://..."
          />
        </div>
        {cloudinaryEnabled ? (
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{uploading ? "Mengunggah..." : "Unggah Logo (JPEG/PNG/WebP maks. 1 MB)"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={uploading}
              onChange={handleLogoUpload}
            />
          </label>
        ) : (
          <p className="text-[11px] text-ink-500">
            Unggah logo nonaktif karena Cloudinary belum dikonfigurasi; gunakan URL
            gambar yang valid.
          </p>
        )}
        <Textarea
          label="Deskripsi Singkat Lembaga"
          rows={3}
          value={orgDescription}
          onChange={(e) => setOrgDescription(e.target.value)}
          required
        />
        <Textarea
          label="Alamat Lembaga"
          rows={2}
          value={orgAddress}
          onChange={(e) => setOrgAddress(e.target.value)}
        />
      </Card>

      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">Kontak Resmi</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Input
            label="WhatsApp (format Indonesia)"
            value={contactWhatsapp}
            onChange={(e) => setContactWhatsapp(e.target.value)}
            placeholder="081234567890"
            hint="Otomatis dinormalisasi ke format 62..."
          />
          <Input
            label="Email Resmi"
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="salam@lembaga.org"
          />
          <Input
            label="Website (https://)"
            value={contactWebsite}
            onChange={(e) => setContactWebsite(e.target.value)}
            placeholder="https://lembaga.org"
          />
        </div>
      </Card>

      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">Media Sosial (Opsional)</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Instagram (https://)"
            value={socialInstagram}
            onChange={(e) => setSocialInstagram(e.target.value)}
          />
          <Input
            label="Facebook (https://)"
            value={socialFacebook}
            onChange={(e) => setSocialFacebook(e.target.value)}
          />
          <Input
            label="YouTube (https://)"
            value={socialYoutube}
            onChange={(e) => setSocialYoutube(e.target.value)}
          />
          <Input
            label="TikTok (https://)"
            value={socialTiktok}
            onChange={(e) => setSocialTiktok(e.target.value)}
          />
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-ink-900">Informasi Legalitas</h3>
            <p className="text-xs text-ink-500">
              Item berstatus placeholder akan diberi label &ldquo;Contoh / Demo&rdquo; di
              halaman publik.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() =>
              setLegalItems((prev) => [
                ...prev,
                { label: "", number: "", isPlaceholder: true },
              ])
            }
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah Legalitas</span>
          </Button>
        </div>

        <div className="space-y-2.5">
          {legalItems.map((item, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 items-end gap-2 rounded-lg border border-border-subtle p-3 sm:grid-cols-12"
            >
              <div className="sm:col-span-4">
                <Input
                  label="Label Izin / Akta"
                  value={item.label}
                  onChange={(e) =>
                    setLegalItems((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, label: e.target.value } : row,
                      ),
                    )
                  }
                  placeholder="SK Kemenkumham / Izin LAZ"
                />
              </div>
              <div className="sm:col-span-5">
                <Input
                  label="Nomor Dokumen"
                  value={item.number}
                  onChange={(e) =>
                    setLegalItems((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, number: e.target.value } : row,
                      ),
                    )
                  }
                />
              </div>
              <div className="flex items-center justify-between gap-2 sm:col-span-3">
                <label className="flex items-center gap-1.5 text-xs text-ink-700">
                  <input
                    type="checkbox"
                    checked={item.isPlaceholder}
                    onChange={(e) =>
                      setLegalItems((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? { ...row, isPlaceholder: e.target.checked }
                            : row,
                        ),
                      )
                    }
                    className="h-4 w-4"
                  />
                  <span>Placeholder/Demo</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setLegalItems((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label="Hapus item legalitas"
                  className="inline-flex h-9 w-9 items-center justify-center rounded text-danger hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {hasOfficialLegal && (
          <label className="flex items-center gap-2 rounded-lg bg-warning-soft/60 p-3 text-xs font-medium text-amber-950">
            <input
              type="checkbox"
              checked={confirmLegalAccuracy}
              onChange={(e) => setConfirmLegalAccuracy(e.target.checked)}
              className="h-4 w-4"
            />
            <span>Data ini benar dan sah</span>
          </label>
        )}
      </Card>

      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">
          Banner Pengumuman Beranda
        </h3>
        <label className="flex items-center gap-2 text-xs font-medium text-ink-900">
          <input
            type="checkbox"
            checked={bannerIsActive}
            onChange={(e) => setBannerIsActive(e.target.checked)}
            className="h-4 w-4 accent-emerald-600"
          />
          <span>Aktifkan banner info tipis di atas beranda</span>
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Teks Pengumuman (maks. 160 karakter)"
            value={bannerText}
            maxLength={160}
            onChange={(e) => setBannerText(e.target.value)}
            placeholder="Misal: Salurkan Zakat Fitrah & Fidyah sebelum 1 Syawal"
          />
          <Input
            label="Tautan Opsional (/program?... atau https://...)"
            value={bannerLinkUrl}
            onChange={(e) => setBannerLinkUrl(e.target.value)}
            placeholder="/program?tag=ramadan"
          />
        </div>
      </Card>

      {feedback && (
        <p
          className={
            feedback.ok
              ? "text-xs font-medium text-emerald-700"
              : "text-xs font-medium text-danger"
          }
        >
          {feedback.message}
        </p>
      )}

      <Button type="submit" loading={isPending}>
        Simpan Pengaturan Situs
      </Button>
    </form>
  );
}
