"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { VerificationDocumentType, VerificationStatus } from "@prisma/client";
import { ExternalLink, FileText, Lock, Send, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { submitOrganizerVerificationAction, type OrganizerActionState } from "@/features/organizers/actions/organizer-actions";
import type { VerificationDocumentRecord } from "@/features/organizers/services/organizer-profile";
import { formatDate } from "@/lib/utils/format";
import { DOC_TYPE_LABELS, MAX_VERIFICATION_DOCUMENTS } from "@/lib/validations/organizer";

const INITIAL_STATE: OrganizerActionState = { status: "idle" };

export interface VerificationDocumentsCardProps {
  documents: VerificationDocumentRecord[];
  verificationStatus: VerificationStatus;
  canUploadDocuments: boolean;
  canRenewDocuments?: boolean;
  renewalCutoffMs?: number;
}

export function VerificationDocumentsCard({
  documents,
  verificationStatus,
  canUploadDocuments,
  canRenewDocuments = false,
  renewalCutoffMs,
}: VerificationDocumentsCardProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [docType, setDocType] = useState<VerificationDocumentType>(
    VerificationDocumentType.ID_CARD,
  );
  const [uploading, setUploading] = useState(false);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [submitState, submitAction, submitPending] = useActionState(
    submitOrganizerVerificationAction,
    INITIAL_STATE,
  );

  const isEditable =
    verificationStatus === VerificationStatus.DRAFT ||
    verificationStatus === VerificationStatus.REJECTED;
  const canUploadNow = isEditable || canRenewDocuments;
  const hasIdCard = documents.some(
    (doc) => doc.docType === VerificationDocumentType.ID_CARD,
  );
  const canSubmit = isEditable && canUploadDocuments && hasIdCard;

  useEffect(() => {
    if (submitState.status === "success" && submitState.message) {
      showToast({ message: submitState.message, variant: "success" });
      router.refresh();
    } else if (submitState.status === "error" && submitState.message) {
      showToast({ message: submitState.message, variant: "error" });
    }
  }, [submitState, router, showToast]);

  async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fileInput = form.elements.namedItem("file") as HTMLInputElement | null;
    const file = fileInput?.files?.[0];
    if (!file) {
      showToast({ message: "Pilih berkas dokumen terlebih dahulu.", variant: "error" });
      return;
    }

    setUploading(true);
    try {
      const payload = new FormData();
      payload.append("docType", docType);
      payload.append("file", file);
      const res = await fetch("/api/organizer/documents", {
        method: "POST",
        body: payload,
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast({ message: json.error ?? "Gagal mengunggah dokumen.", variant: "error" });
        return;
      }
      form.reset();
      showToast({ message: "Dokumen berhasil diunggah secara privat.", variant: "success" });
      router.refresh();
    } catch {
      showToast({ message: "Terjadi kesalahan jaringan saat mengunggah.", variant: "error" });
    } finally {
      setUploading(false);
    }
  }

  async function handleViewPrivate(documentId: string) {
    setBusyDocId(documentId);
    try {
      const res = await fetch(`/api/organizer/documents/${encodeURIComponent(documentId)}`);
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        showToast({ message: json.error ?? "Gagal membuka dokumen.", variant: "error" });
        return;
      }
      window.open(json.url, "_blank", "noopener,noreferrer");
    } catch {
      showToast({ message: "Gagal mengambil tautan dokumen privat.", variant: "error" });
    } finally {
      setBusyDocId(null);
    }
  }

  async function handleDelete(documentId: string) {
    setBusyDocId(documentId);
    try {
      const res = await fetch(`/api/organizer/documents/${encodeURIComponent(documentId)}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast({ message: json.error ?? "Gagal menghapus dokumen.", variant: "error" });
        return;
      }
      showToast({ message: "Dokumen dihapus.", variant: "success" });
      router.refresh();
    } catch {
      showToast({ message: "Gagal menghapus dokumen.", variant: "error" });
    } finally {
      setBusyDocId(null);
    }
  }

  return (
    <Card className="space-y-4 p-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink-900">Dokumen Verifikasi Privat</h2>
        </div>
        <p className="text-xs text-ink-500">
          Dokumen disimpan secara privat dan hanya dapat diakses oleh Anda dan tim admin verifikator. Format PDF, JPEG, PNG, atau WebP (maks. 5 MB, hingga {MAX_VERIFICATION_DOCUMENTS} berkas).
        </p>
      </div>

      {!canUploadDocuments && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          Penyimpanan dokumen privat (Cloudinary) belum dikonfigurasi pada server ini. Unggah dokumen dan pengajuan verifikasi dinonaktifkan sampai konfigurasi tersedia.
        </div>
      )}

      {canRenewDocuments && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          Ada dokumen yang akan segera habis atau telah kedaluwarsa. Unggah dokumen pembaruan di bawah ini (hapus dokumen yang kedaluwarsa terlebih dahulu jika jumlah berkas sudah mencapai batas {MAX_VERIFICATION_DOCUMENTS}).
        </div>
      )}

      {documents.length > 0 && (
        <ul className="space-y-2">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-secondary p-2.5"
            >
              <div className="flex min-w-0 items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink-900">
                    {DOC_TYPE_LABELS[doc.docType]}
                  </p>
                  <p className="text-[11px] text-ink-500">
                    {doc.mimeType} · {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB
                    {doc.expiresAt ? ` · Berlaku s.d. ${formatDate(doc.expiresAt, "short")} WIB` : ""}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleViewPrivate(doc.id)}
                  disabled={busyDocId === doc.id}
                  aria-label="Lihat dokumen privat"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-700 hover:bg-slate-200 disabled:opacity-50"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </button>
                {(() => {
                  const canDeleteDoc =
                    isEditable ||
                    (canRenewDocuments &&
                      doc.expiresAt != null &&
                      renewalCutoffMs != null &&
                      new Date(doc.expiresAt).getTime() <= renewalCutoffMs);
                  return canDeleteDoc ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(doc.id)}
                      disabled={busyDocId === doc.id}
                      aria-label="Hapus dokumen"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-danger hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null;
                })()}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canUploadNow && canUploadDocuments && documents.length < MAX_VERIFICATION_DOCUMENTS && (
        <form onSubmit={handleUpload} className="space-y-3 border-t border-border-subtle pt-3">
          <Select
            label="Jenis Dokumen"
            value={docType}
            onChange={(e) => setDocType(e.target.value as VerificationDocumentType)}
            options={[
              { value: VerificationDocumentType.ID_CARD, label: DOC_TYPE_LABELS.ID_CARD },
              { value: VerificationDocumentType.LEGAL_DOC, label: DOC_TYPE_LABELS.LEGAL_DOC },
              { value: VerificationDocumentType.SUPPORTING, label: DOC_TYPE_LABELS.SUPPORTING },
            ]}
          />
          <input
            type="file"
            name="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            required
            className="block w-full text-xs text-ink-700 file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-border-subtle file:bg-slate-50 file:px-3 file:text-xs file:font-semibold file:text-ink-900 hover:file:bg-slate-100"
          />
          <Button type="submit" variant="outline" fullWidth loading={uploading}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Unggah Dokumen Privat</span>
          </Button>
        </form>
      )}

      {isEditable && canUploadDocuments && (
        <form action={submitAction} className="space-y-2 border-t border-border-subtle pt-3">
          {!hasIdCard && (
            <p className="text-xs text-ink-500">
              Unggah minimal 1 dokumen Kartu Identitas Penanggung Jawab untuk mengajukan verifikasi.
            </p>
          )}
          <Button
            type="submit"
            fullWidth
            disabled={!canSubmit}
            loading={submitPending}
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>
              {verificationStatus === VerificationStatus.REJECTED
                ? "Ajukan Verifikasi Ulang"
                : "Ajukan Verifikasi Organizer"}
            </span>
          </Button>
        </form>
      )}
    </Card>
  );
}
