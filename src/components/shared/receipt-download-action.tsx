"use client";

import { useState, type FormEvent } from "react";
import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ReceiptDownloadActionProps {
  orderId: string;
  kind: "DONATION" | "ZAKAT";
  isWakaf?: boolean;
  canDirectDownload?: boolean;
}

export function ReceiptDownloadAction({
  orderId,
  kind,
  isWakaf = false,
  canDirectDownload = false,
}: ReceiptDownloadActionProps) {
  const [expanded, setExpanded] = useState(false);
  const [contact, setContact] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const label =
    kind === "ZAKAT"
      ? "Unduh Bukti Setor Zakat (PDF)"
      : isWakaf
        ? "Unduh Sertifikat Wakaf (PDF)"
        : "Unduh Kwitansi Donasi (PDF)";

  if (canDirectDownload) {
    return (
      <a
        href={`/api/receipts/${encodeURIComponent(orderId)}`}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-primary-soft px-4 text-sm font-semibold text-primary-hover hover:bg-emerald-100"
      >
        <FileDown className="h-4 w-4" aria-hidden="true" />
        <span>{label}</span>
      </a>
    );
  }

  async function handleGuestDownload(event: FormEvent) {
    event.preventDefault();
    const trimmed = contact.trim();
    if (trimmed.length < 4) {
      setError("Masukkan email atau 4 digit terakhir nomor WhatsApp.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const url = `/api/receipts/${encodeURIComponent(orderId)}?contact=${encodeURIComponent(trimmed)}`;
      const res = await fetch(url);
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(
          body?.error ??
            "Verifikasi kontak tidak cocok atau dokumen belum tersedia.",
        );
        return;
      }

      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      const prefix = kind === "ZAKAT" ? "BSZ" : isWakaf ? "SWK" : "KW-DON";
      anchor.download = `${prefix}-${orderId}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      setError("Gagal mengunduh dokumen. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  if (!expanded) {
    return (
      <Button
        type="button"
        variant="secondary"
        fullWidth
        onClick={() => setExpanded(true)}
      >
        <FileDown className="h-4 w-4" aria-hidden="true" />
        <span>{label}</span>
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleGuestDownload}
      className="space-y-2.5 rounded-lg border border-border-subtle bg-secondary p-3 text-left"
    >
      <Input
        name="contact"
        label="Verifikasi Email atau 4 Digit Terakhir WhatsApp"
        placeholder="nama@contoh.id atau 7890"
        value={contact}
        onChange={(e) => setContact(e.target.value)}
        error={error ?? undefined}
        required
      />
      <Button type="submit" size="sm" fullWidth loading={loading}>
        <FileDown className="h-4 w-4" aria-hidden="true" />
        <span>Verifikasi &amp; Unduh PDF</span>
      </Button>
    </form>
  );
}
