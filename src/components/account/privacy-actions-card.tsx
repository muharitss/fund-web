"use client";

import { useActionState, useEffect, useState } from "react";
import { Download, ShieldAlert, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import {
  anonymizeAccountAction,
  type ProfileActionState,
} from "@/features/users/actions/profile-actions";
import { ANONYMIZE_CONFIRMATION_TEXT } from "@/lib/validations/profile";

const INITIAL_STATE: ProfileActionState = { status: "idle" };

export function PrivacyActionsCard() {
  const { showToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmationInput, setConfirmationInput] = useState("");
  const [state, action, pending] = useActionState(
    anonymizeAccountAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.status === "success") {
      setModalOpen(false);
      if (state.message) {
        showToast({ message: state.message, variant: "success" });
      }
      window.location.assign("/");
    } else if (state.status === "error" && state.message) {
      showToast({ message: state.message, variant: "error" });
    }
  }, [state, showToast]);

  return (
    <Card className="space-y-4 p-4">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-ink-900">
          Privasi &amp; Data Pribadi (UU PDP)
        </h2>
        <p className="text-xs leading-relaxed text-ink-500">
          Anda berhak mengunduh salinan data pribadi Anda atau menutup akun dan
          menganonimkan identitas Anda tanpa menghapus catatan audit transaksi
          keuangan lembaga.
        </p>
      </div>

      <div className="space-y-2.5">
        <a
          href="/api/account/export-data"
          download
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border-subtle bg-white px-4 text-sm font-semibold text-ink-900 transition-colors hover:bg-slate-50"
        >
          <Download className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Unduh Data Saya (JSON)</span>
        </a>

        <div className="rounded-lg border border-red-200 bg-red-50/70 p-3 space-y-2.5">
          <div className="flex items-start gap-2 text-xs text-red-900">
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-danger"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              Penutupan akun bersifat permanen. Nama, email, nomor HP, alamat,
              dan avatar akan dihapus/disamarkan, sementara nominal transaksi
              tetap terjaga sebagai arsip akuntansi &amp; audit.
            </p>
          </div>
          <Button
            type="button"
            variant="danger"
            fullWidth
            onClick={() => setModalOpen(true)}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Tutup &amp; Anonimkan Akun
          </Button>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          if (!pending) setModalOpen(false);
        }}
        title="Konfirmasi Penutupan Akun"
      >
        <form action={action} className="space-y-3.5">
          <p className="text-xs leading-relaxed text-ink-600">
            Tindakan ini tidak dapat dibatalkan. Seluruh sesi login akan dicabut
            dan identitas pribadi Anda pada riwayat donasi/zakat akan disamarkan
            menjadi <strong>Hamba Allah</strong>.
          </p>

          <Input
            label="Password Saat Ini"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            maxLength={72}
            required
            error={state.fieldErrors?.currentPassword}
          />

          <Input
            label={`Ketik "${ANONYMIZE_CONFIRMATION_TEXT}"`}
            name="confirmationText"
            type="text"
            value={confirmationInput}
            onChange={(event) => setConfirmationInput(event.target.value)}
            placeholder={ANONYMIZE_CONFIRMATION_TEXT}
            required
            error={state.fieldErrors?.confirmationText}
          />

          {state.status === "error" && state.message && (
            <p className="text-xs text-danger">{state.message}</p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={pending}
              disabled={
                confirmationInput.trim().toUpperCase() !==
                ANONYMIZE_CONFIRMATION_TEXT
              }
            >
              Ya, Tutup &amp; Anonimkan
            </Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}
