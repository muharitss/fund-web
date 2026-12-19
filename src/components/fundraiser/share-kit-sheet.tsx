"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Copy, Download, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useDialogAccessibility } from "@/components/ui/use-dialog";
import {
  buildShareCaptions,
  type ShareCaptionVariant,
} from "@/lib/utils/share-kit";

type PosterFormat = "og" | "story" | "square";

const FORMAT_LABELS: Record<PosterFormat, string> = {
  og: "Lanskap (1200×630)",
  story: "Status WA / IG Story",
  square: "Persegi (1:1)",
};

export function ShareKitSheet({
  programTitle,
  programSlug,
  code,
  customTitle,
  personalStory,
  paidAmount,
  personalTarget,
  campaignUrl,
  onClose,
}: {
  programTitle: string;
  programSlug: string;
  code: string;
  customTitle?: string | null;
  personalStory?: string | null;
  paidAmount: string;
  personalTarget?: string | null;
  campaignUrl: string;
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const panelRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [captionTab, setCaptionTab] = useState<ShareCaptionVariant>("UMUM");
  const [posterFormat, setPosterFormat] = useState<PosterFormat>("story");
  const [posterState, setPosterState] = useState<"loading" | "loaded" | "error">("loading");
  const [copied, setCopied] = useState(false);

  useDialogAccessibility(true, onClose, panelRef);

  const captions = buildShareCaptions({
    programTitle,
    customTitle,
    personalStory,
    paidAmount,
    personalTarget,
    campaignUrl,
  });
  const activeCaption =
    captions.find((c) => c.id === captionTab) ?? captions[0]!;

  const posterPath = `/api/og/program/${encodeURIComponent(programSlug)}?ref=${encodeURIComponent(code)}&format=${posterFormat}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(activeCaption.text)}`;

  useEffect(() => {
    const img = imgRef.current;
    if (img?.complete) {
      setPosterState(img.naturalWidth > 0 ? "loaded" : "error");
    }
  }, [posterPath]);

  async function handleCopyCaption() {
    try {
      await navigator.clipboard.writeText(activeCaption.text);
      setCopied(true);
      showToast({ message: "Caption siap sebar disalin.", variant: "success" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast({ message: "Gagal menyalin caption.", variant: "error" });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Share Kit Fundraiser"
        tabIndex={-1}
        className="relative z-10 max-h-[90dvh] w-full max-w-[480px] overflow-y-auto rounded-t-2xl bg-white p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-xl focus:outline-none"
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-ink-900">Share Kit Kampanye</h3>
            <p className="text-[11px] text-ink-500">
              Salin template ajakan &amp; unduh poster dinamis terbaru
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Share Kit"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-ink-700">1. Pilih Template Caption</p>
            <div className="grid grid-cols-3 gap-1.5">
              {captions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCaptionTab(opt.id)}
                  className={`min-h-11 rounded-lg px-2 text-[11px] font-semibold transition-colors ${
                    captionTab === opt.id
                      ? "bg-primary text-white"
                      : "border border-border-subtle bg-white text-ink-700 hover:bg-slate-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="whitespace-pre-line rounded-lg border border-border-subtle bg-secondary p-3 text-xs text-ink-800">
              {activeCaption.text}
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={handleCopyCaption}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copied ? "Tersalin" : "Salin Caption"}</span>
              </Button>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kirim ke WhatsApp</span>
              </a>
            </div>
          </div>

          <div className="space-y-2 border-t border-border-subtle pt-3">
            <p className="text-xs font-semibold text-ink-700">2. Poster Dinamis</p>
            <div className="flex flex-wrap gap-1.5">
              {(["story", "square", "og"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    if (fmt !== posterFormat) {
                      setPosterState("loading");
                      setPosterFormat(fmt);
                    }
                  }}
                  className={`min-h-11 rounded-lg px-2.5 text-[11px] font-semibold ${
                    posterFormat === fmt
                      ? "bg-ink-900 text-white"
                      : "border border-border-subtle bg-white text-ink-700"
                  }`}
                >
                  {FORMAT_LABELS[fmt]}
                </button>
              ))}
            </div>

            <div className="overflow-hidden rounded-xl border border-border-subtle bg-slate-50">
              {posterState === "loading" && (
                <div
                  className="h-48 w-full animate-pulse bg-slate-200"
                  aria-label="Memuat poster"
                />
              )}
              {posterState === "error" && (
                <div className="flex h-48 w-full flex-col items-center justify-center gap-2 px-4 text-center text-xs text-danger">
                  <AlertCircle className="h-5 w-5" aria-hidden="true" />
                  <p>Poster gagal dimuat. Program mungkin sedang tidak aktif atau belum tersedia.</p>
                </div>
              )}
              {posterState !== "error" && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  key={posterPath}
                  ref={imgRef}
                  src={posterPath}
                  alt={`Poster ${programTitle}`}
                  onLoad={() => setPosterState("loaded")}
                  onError={() => setPosterState("error")}
                  className={
                    posterState === "loaded"
                      ? "max-h-72 w-full object-contain"
                      : "sr-only"
                  }
                />
              )}
            </div>

            {posterState === "loaded" ? (
              <a
                href={posterPath}
                download={`poster-${programSlug}-${posterFormat}.png`}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border-subtle bg-white px-4 text-xs font-semibold text-ink-900 hover:bg-slate-50"
              >
                <Download className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Unduh Poster PNG</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-border-subtle bg-slate-100 px-4 text-xs font-semibold text-ink-500"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>
                  {posterState === "loading"
                    ? "Memuat Poster..."
                    : "Poster Tidak Tersedia"}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
