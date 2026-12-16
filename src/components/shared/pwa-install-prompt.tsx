"use client";

import { useEffect, useState } from "react";
import { Download, RefreshCw, Share } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

function isIosSafari(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isWebKit = /WebKit/i.test(ua);
  const isCriOSOrFxiOS = /CriOS|FxiOS|EdgiOS/i.test(ua);
  return isIos && isWebKit && !isCriOSOrFxiOS;
}

export function PwaServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch((error: unknown) => {
        console.warn("[pwa] Registrasi service worker gagal:", error);
      });
  }, []);

  return null;
}

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [iosAvailable, setIosAvailable] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (isStandaloneMode()) {
      setInstalled(true);
      return;
    }

    if (isIosSafari()) {
      setIosAvailable(true);
    }

    function onBeforeInstallPrompt(event: Event) {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    }

    function onAppInstalled() {
      setInstalled(true);
      setDeferredPrompt(null);
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  if (installed || (!deferredPrompt && !iosAvailable)) {
    return null;
  }

  async function handleInstallClick() {
    if (!deferredPrompt) {
      setShowIosGuide((prev) => !prev);
      return;
    }

    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstalled(true);
    }
    setDeferredPrompt(null);
  }

  return (
    <div className="mt-4 rounded-xl border border-emerald-200 bg-primary-soft/60 p-3">
      <button
        type="button"
        onClick={handleInstallClick}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 text-left text-xs font-semibold text-primary-hover hover:bg-emerald-100/70"
      >
        <span className="flex items-center gap-2">
          <Download className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>Pasang Aplikasi</span>
        </span>
        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-primary">
          PWA
        </span>
      </button>
      {showIosGuide && !deferredPrompt && (
        <p className="mt-2 flex items-start gap-1.5 px-2 text-[11px] leading-relaxed text-ink-700">
          <Share className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            Ketuk tombol <strong>Bagikan</strong> di Safari lalu pilih{" "}
            <strong>Tambah ke Layar Utama</strong>.
          </span>
        </p>
      )}
    </div>
  );
}

export function OfflineRetryButton() {
  return (
    <Button
      type="button"
      variant="primary"
      fullWidth
      onClick={() => window.location.reload()}
    >
      <RefreshCw className="h-4 w-4" aria-hidden="true" />
      Coba Muat Ulang
    </Button>
  );
}
