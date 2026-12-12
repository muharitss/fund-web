"use client";

import { getMidtransSnapScriptUrl } from "@/config/donation";

interface SnapPayCallbacks {
  onSuccess?: () => void;
  onPending?: () => void;
  onError?: () => void;
  onClose?: () => void;
}

declare global {
  interface Window {
    snap?: {
      pay: (token: string, callbacks: SnapPayCallbacks) => void;
    };
  }
}

let snapScriptPromise: Promise<void> | null = null;

export function loadMidtransSnapScript(
  clientKey: string,
  isProduction: boolean,
): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Snap hanya tersedia di browser"));
  }
  if (window.snap) {
    return Promise.resolve();
  }
  if (snapScriptPromise) {
    return snapScriptPromise;
  }

  snapScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      "script[data-midtrans-snap='true']",
    );
    if (existing) {
      if (window.snap) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          snapScriptPromise = null;
          reject(new Error("Gagal memuat skrip pembayaran Midtrans"));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = getMidtransSnapScriptUrl(isProduction);
    script.async = true;
    script.dataset.clientKey = clientKey;
    script.dataset.midtransSnap = "true";
    script.onload = () => resolve();
    script.onerror = () => {
      snapScriptPromise = null;
      reject(new Error("Gagal memuat skrip pembayaran Midtrans"));
    };
    document.body.appendChild(script);
  });

  return snapScriptPromise;
}

export async function openMidtransSnap(options: {
  snapToken: string;
  clientKey?: string;
  isProduction: boolean;
  onComplete: () => void;
}): Promise<boolean> {
  const { snapToken, clientKey, isProduction, onComplete } = options;
  if (!clientKey || snapToken.startsWith("mock-snap-")) {
    return false;
  }

  await loadMidtransSnapScript(clientKey, isProduction);
  if (!window.snap) {
    throw new Error("Popup pembayaran belum siap");
  }

  // Callback client hanya mengarahkan ke halaman status; status resmi berasal dari webhook/DB.
  window.snap.pay(snapToken, {
    onSuccess: onComplete,
    onPending: onComplete,
    onError: onComplete,
    onClose: onComplete,
  });
  return true;
}
