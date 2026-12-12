"use client";

import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export interface ShareButtonProps {
  title: string;
  path: string;
  text?: string;
  className?: string;
}

function buildShareUrl(path: string): string {
  const base =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (typeof window !== "undefined" ? window.location.origin : "");
  const cleanBase = base.replace(/\/$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

export function ShareButton({
  title,
  path,
  text,
  className,
}: ShareButtonProps) {
  const { showToast } = useToast();

  async function handleShare() {
    const url = buildShareUrl(path);

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: text ?? title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      showToast({ message: "Tautan berhasil disalin", variant: "success" });
    } catch {
      showToast({
        message: "Gagal menyalin tautan. Silakan salin dari bilah alamat.",
        variant: "error",
      });
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleShare}
      className={className}
      aria-label={`Bagikan ${title}`}
    >
      <Share2 className="h-4 w-4" aria-hidden="true" />
      <span>Bagikan</span>
    </Button>
  );
}
