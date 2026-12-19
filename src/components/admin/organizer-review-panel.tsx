"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { VerificationStatus } from "@prisma/client";
import { AlertTriangle, CheckCircle2, ExternalLink, FileText, XCircle } from "lucide-react";
import { DocumentExpiryPanel } from "@/components/admin/document-expiry-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { VERIFICATION_STATUS_META } from "@/config/program";
import {
  approveOrganizerAction,
  rejectOrganizerAction,
  type OrganizerActionState,
} from "@/features/organizers/actions/organizer-actions";
import type { OrganizerApplicationDetail } from "@/features/organizers/services/review-organizer";
import { formatDate } from "@/lib/utils/format";
import { DOC_TYPE_LABELS } from "@/lib/validations/organizer";

const INITIAL_STATE: OrganizerActionState = { status: "idle" };

export function OrganizerReviewPanel({
  detail,
}: {
  detail: OrganizerApplicationDetail;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);

  const [approveState, approveAction, approvePending] = useActionState(
    approveOrganizerAction,
    INITIAL_STATE,
  );
  const [rejectState, rejectAction, rejectPending] = useActionState(
    rejectOrganizerAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (approveState.status === "success" && approveState.message) {
      showToast({ message: approveState.message, variant: "success" });
      router.refresh();
    } else if (approveState.status === "error" && approveState.message) {
      showToast({ message: approveState.message, variant: "error" });
    }
  }, [approveState, router, showToast]);

  useEffect(() => {
    if (rejectState.status === "success" && rejectState.message) {
      showToast({ message: rejectState.message, variant: "success" });
      router.refresh();
    } else if (rejectState.status === "error" && rejectState.message) {
      showToast({ message: rejectState.message, variant: "error" });
    }
  }, [rejectState, router, showToast]);

  async function openDocument(documentId: string) {
    setOpeningDocId(documentId);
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
      setOpeningDocId(null);
    }
  }

  const meta = VERIFICATION_STATUS_META[detail.verificationStatus];
  const canApprove = detail.verificationStatus === VerificationStatus.SUBMITTED;
  const canRejectOrRevoke =
    detail.verificationStatus === VerificationStatus.SUBMITTED ||
    detail.verificationStatus === VerificationStatus.APPROVED;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-ink-900">{detail.name}</h2>
              <p className="text-xs text-ink-500">
                Akun: {detail.user.name ?? "-"} ({detail.user.email}) · Role: {detail.user.role}
              </p>
            </div>
            <Badge variant={meta.variant}>{meta.label}</Badge>
          </div>

          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-ink-500">Jenis</dt>
              <dd className="font-medium text-ink-900">
                {detail.type === "INSTITUTION" ? "Lembaga / Yayasan" : "Perorangan"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Telepon</dt>
              <dd className="font-medium text-ink-900">{detail.phone}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-ink-500">Alamat</dt>
              <dd className="font-medium text-ink-900">{detail.address}</dd>
            </div>
            {detail.websiteUrl && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-ink-500">Situs Web</dt>
                <dd className="font-medium text-primary">{detail.websiteUrl}</dd>
              </div>
            )}
            <div className="sm:col-span-2">
              <dt className="text-xs text-ink-500">Deskripsi</dt>
              <dd className="whitespace-pre-line text-ink-700">{detail.description}</dd>
            </div>
            {detail.verifiedAt && (
              <div>
                <dt className="text-xs text-ink-500">Diverifikasi Pada</dt>
                <dd className="font-medium text-ink-900">
                  {formatDate(detail.verifiedAt, "datetime")}
                </dd>
              </div>
            )}
          </dl>
        </Card>

        <Card className="space-y-3 p-5">
          <h3 className="text-base font-bold text-ink-900">Dokumen Verifikasi Privat</h3>
          <p className="text-xs text-ink-500">
            Setiap pembukaan tautan dokumen dicatat di audit log.
          </p>
          {detail.documents.length === 0 ? (
            <p className="text-xs text-ink-500">Belum ada dokumen yang diunggah.</p>
          ) : (
            <ul className="space-y-2">
              {detail.documents.map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-secondary p-3"
                >
                  <div className="flex items-center gap-2.5">
                    <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-medium text-ink-900">
                        {DOC_TYPE_LABELS[doc.docType]}
                      </p>
                      <p className="text-xs text-ink-500">
                        {doc.mimeType} · {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB
                        {doc.expiresAt
                          ? ` · Berlaku s.d. ${formatDate(doc.expiresAt, "short")} WIB`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={openingDocId === doc.id}
                    onClick={() => openDocument(doc.id)}
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buka Dokumen</span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <DocumentExpiryPanel
          organizerId={detail.id}
          documents={detail.documents.map((d) => ({
            id: d.id,
            docType: d.docType,
            expiresAt: d.expiresAt,
          }))}
        />
      </div>

      <div className="space-y-4">
        {canApprove && (
          <Card className="space-y-3 p-5">
            <h3 className="text-base font-bold text-ink-900">Setujui Verifikasi</h3>
            <p className="text-xs text-ink-500">
              Menyetujui akan mengaktifkan status terverifikasi dan memberikan akses Organizer ke pengguna.
            </p>
            <form action={approveAction}>
              <input type="hidden" name="organizerId" value={detail.id} />
              <Button type="submit" fullWidth loading={approvePending}>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Setujui Organizer</span>
              </Button>
            </form>
          </Card>
        )}

        {canRejectOrRevoke && (
          <Card className="space-y-3 p-5">
            <h3 className="text-base font-bold text-ink-900">
              {detail.verificationStatus === VerificationStatus.APPROVED
                ? "Cabut Verifikasi"
                : "Tolak Verifikasi"}
            </h3>

            {detail.verificationStatus === VerificationStatus.APPROVED &&
              detail.activeProgramCount > 0 && (
                <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Organizer ini memiliki {detail.activeProgramCount} program aktif/disetujui. Pencabutan verifikasi akan otomatis menangguhkan program tersebut agar tidak menerima donasi baru.
                  </span>
                </div>
              )}

            <form action={rejectAction} className="space-y-3">
              <input type="hidden" name="organizerId" value={detail.id} />
              <Textarea
                label="Alasan (min. 10 karakter)"
                name="rejectionReason"
                rows={3}
                required
                minLength={10}
                maxLength={500}
                placeholder="Tuliskan alasan penolakan atau pencabutan yang jelas..."
              />
              {rejectState.warning && (
                <p className="text-xs text-amber-700">{rejectState.warning}</p>
              )}
              <Button type="submit" variant="danger" fullWidth loading={rejectPending}>
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>
                  {detail.verificationStatus === VerificationStatus.APPROVED
                    ? "Cabut Verifikasi"
                    : "Tolak Pengajuan"}
                </span>
              </Button>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
