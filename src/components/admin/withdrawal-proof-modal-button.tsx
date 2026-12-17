"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

export interface WithdrawalProofModalButtonProps {
  withdrawalId: string;
  label?: string;
  title?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

interface ProofState {
  url: string;
  resourceType: "image" | "raw";
}

export function WithdrawalProofModalButton({
  withdrawalId,
  label = "Lihat Bukti",
  title = "Bukti Transfer",
  variant = "secondary",
  size = "sm",
  className,
}: WithdrawalProofModalButtonProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const [proof, setProof] = useState<ProofState | null>(null);
  const requestIdRef = useRef(0);

  function handleClose() {
    requestIdRef.current += 1;
    setOpen(false);
    setLoading(false);
    setError(null);
    setImgError(false);
    setProof(null);
  }

  async function loadProof() {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    setImgError(false);
    setProof(null);

    try {
      const res = await fetch(`/api/admin/withdrawals/${withdrawalId}/proof`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        url?: string;
        resourceType?: string;
        error?: string;
      };
      if (requestId !== requestIdRef.current) return;

      if (!res.ok || !data.url) {
        setError(data.error ?? "Gagal memuat bukti transfer.");
        return;
      }

      setProof({
        url: data.url,
        resourceType: data.resourceType === "raw" ? "raw" : "image",
      });
    } catch {
      if (requestId !== requestIdRef.current) return;
      setError("Terjadi kesalahan saat memuat bukti transfer.");
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }

  function handleOpen() {
    setOpen(true);
    void loadProof();
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={handleOpen}
      >
        <span className="inline-flex items-center gap-1.5">
          <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{label}</span>
        </span>
      </Button>

      <Modal
        open={open}
        onClose={handleClose}
        title={title}
        contained={false}
        className="max-w-3xl"
      >
        {loading && (
          <div className="flex min-h-48 flex-col items-center justify-center gap-2 text-xs text-ink-500">
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
            <span>Memuat bukti transfer...</span>
          </div>
        )}

        {!loading && error && (
          <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-center">
            <AlertCircle className="h-6 w-6 text-danger" aria-hidden="true" />
            <p className="text-xs font-medium text-danger">{error}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void loadProof()}
            >
              Coba Lagi
            </Button>
          </div>
        )}

        {!loading && !error && proof?.resourceType === "raw" && (
          <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-center">
            <FileText className="h-8 w-8 text-ink-500" aria-hidden="true" />
            <p className="max-w-md text-xs text-ink-700">
              Bukti transfer berformat PDF dan tidak dapat ditampilkan sebagai
              pratinjau gambar.
            </p>
            <a
              href={proof.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-white hover:bg-primary-hover"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Buka / Unduh PDF</span>
            </a>
          </div>
        )}

        {!loading && !error && proof?.resourceType === "image" && (
          <div className="space-y-3">
            {imgError ? (
              <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-center">
                <AlertCircle className="h-6 w-6 text-danger" aria-hidden="true" />
                <p className="text-xs font-medium text-danger">
                  Gambar gagal dimuat. Tautan mungkin sudah kedaluwarsa.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void loadProof()}
                >
                  Muat Ulang
                </Button>
              </div>
            ) : (
              <div className="flex max-h-[70vh] items-center justify-center overflow-auto rounded-lg border border-border-subtle bg-slate-50 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={proof.url}
                  alt="Bukti transfer pencairan"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="max-h-[66vh] w-auto max-w-full rounded object-contain"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500">
              <span>Tautan privat berlaku sementara.</span>
              <a
                href={proof.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 font-semibold text-ink-700 hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Buka di Tab Baru</span>
              </a>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
