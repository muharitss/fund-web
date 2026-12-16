"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function WebhookReconcileButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [resultText, setResultText] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  function handleReconcile() {
    setResultText(null);
    setIsError(false);
    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/reconcile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId }),
        });
        const data = (await res.json().catch(() => null)) as
          | { status?: string; error?: string }
          | null;

        if (!res.ok) {
          setIsError(true);
          setResultText(data?.error ?? "Gagal rekonsiliasi status Midtrans.");
          return;
        }
        setResultText(`Status Midtrans: ${data?.status ?? "OK"}`);
        router.refresh();
      } catch {
        setIsError(true);
        setResultText("Koneksi bermasalah saat memeriksa Midtrans.");
      }
    });
  }

  return (
    <div className="space-y-1">
      <Button
        type="button"
        size="sm"
        variant="secondary"
        loading={isPending}
        onClick={handleReconcile}
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Verifikasi Midtrans</span>
      </Button>
      {resultText && (
        <p
          className={
            isError ? "text-[11px] text-danger" : "text-[11px] font-medium text-emerald-700"
          }
        >
          {resultText}
        </p>
      )}
    </div>
  );
}
