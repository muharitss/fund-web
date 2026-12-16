"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { VerificationDocumentType } from "@prisma/client";
import { BellRing, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  requestDocumentRenewalAction,
  updateDocumentExpiryAction,
  type OrganizerActionState,
} from "@/features/organizers/actions/organizer-actions";
import { formatDate, formatJakartaDateInput } from "@/lib/utils/format";
import { DOC_TYPE_LABELS } from "@/lib/validations/organizer";

const INITIAL_STATE: OrganizerActionState = { status: "idle" };

export interface DocumentExpiryItem {
  id: string;
  docType: VerificationDocumentType;
  expiresAt: Date | null;
}

export function DocumentExpiryPanel({
  organizerId,
  documents,
}: {
  organizerId: string;
  documents: DocumentExpiryItem[];
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [expiryState, expiryAction, expiryPending] = useActionState(
    updateDocumentExpiryAction,
    INITIAL_STATE,
  );
  const [renewState, renewAction, renewPending] = useActionState(
    requestDocumentRenewalAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    const active = expiryState.status !== "idle" ? expiryState : renewState;
    if (active.status === "success" && active.message) {
      showToast({ message: active.message, variant: "success" });
      router.refresh();
    } else if (active.status === "error" && active.message) {
      showToast({ message: active.message, variant: "error" });
    }
  }, [expiryState, renewState, router, showToast]);

  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-center gap-2">
        <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
        <h3 className="text-base font-bold text-ink-900">
          Masa Berlaku &amp; Pembaruan Dokumen
        </h3>
      </div>

      {documents.length === 0 ? (
        <p className="text-xs text-ink-500">Belum ada dokumen yang dapat diatur masa berlakunya.</p>
      ) : (
        <div className="space-y-3">
          {documents.map((doc) => (
            <form
              key={doc.id}
              action={expiryAction}
              className="flex flex-wrap items-end gap-2 rounded-lg border border-border-subtle bg-secondary p-3"
            >
              <input type="hidden" name="organizerId" value={organizerId} />
              <input type="hidden" name="documentId" value={doc.id} />
              <div className="min-w-[180px] flex-1">
                <p className="mb-1 text-xs font-semibold text-ink-900">
                  {DOC_TYPE_LABELS[doc.docType]}
                </p>
                <p className="mb-1.5 text-[11px] text-ink-500">
                  {doc.expiresAt
                    ? `Saat ini berlaku s.d. ${formatDate(doc.expiresAt, "short")} WIB`
                    : "Belum ada tanggal kedaluwarsa"}
                </p>
                <Input
                  label="Berlaku Sampai (WIB)"
                  name="expiresAt"
                  type="date"
                  defaultValue={doc.expiresAt ? formatJakartaDateInput(doc.expiresAt) : ""}
                />
              </div>
              <Button type="submit" size="sm" variant="outline" loading={expiryPending}>
                Simpan Tanggal
              </Button>
            </form>
          ))}
        </div>
      )}

      <form action={renewAction} className="space-y-2.5 border-t border-border-subtle pt-3">
        <input type="hidden" name="organizerId" value={organizerId} />
        <Textarea
          label="Minta Pembaruan Dokumen ke Organizer"
          name="note"
          rows={2}
          required
          minLength={10}
          maxLength={500}
          placeholder="Contoh: Mohon unggah ulang akta/legalitas lembaga terbaru sebelum masa berlaku habis."
        />
        <Button type="submit" size="sm" variant="outline" loading={renewPending}>
          <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Kirim Notifikasi Pembaruan</span>
        </Button>
      </form>
    </Card>
  );
}
