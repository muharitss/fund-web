"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: "primary" | "danger";
  requireReason?: boolean;
  reasonLabel?: string;
  reasonMinLength?: number;
  reasonMaxLength?: number;
  reasonPlaceholder?: string;
  requirePassword?: boolean;
  passwordLabel?: string;
  loading?: boolean;
  onConfirm: (payload: { reason: string; password: string }) => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel = "Konfirmasi",
  cancelLabel = "Batal",
  confirmVariant = "primary",
  requireReason = false,
  reasonLabel = "Alasan",
  reasonMinLength = 10,
  reasonMaxLength,
  reasonPlaceholder,
  requirePassword = false,
  passwordLabel = "Konfirmasi password admin",
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  const [reason, setReason] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit() {
    if (requireReason && reason.trim().length < reasonMinLength) {
      setError(`${reasonLabel} minimal ${reasonMinLength} karakter.`);
      return;
    }
    if (
      requireReason &&
      reasonMaxLength !== undefined &&
      reason.trim().length > reasonMaxLength
    ) {
      setError(`${reasonLabel} maksimal ${reasonMaxLength} karakter.`);
      return;
    }
    if (requirePassword && !password.trim()) {
      setError(`${passwordLabel} wajib diisi.`);
      return;
    }
    setError(null);
    void onConfirm({ reason: reason.trim(), password });
  }

  return (
    <Modal open={open} onClose={onClose} title={title} contained={false}>
      <div className="space-y-4">
        <p className="text-sm text-ink-700">{description}</p>

        {requireReason && (
          <Textarea
            label={reasonLabel}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError(null);
            }}
            rows={3}
            maxLength={reasonMaxLength}
            placeholder={
              reasonPlaceholder ??
              `Tulis ${reasonLabel.toLowerCase()} (min. ${reasonMinLength} karakter)`
            }
          />
        )}

        {requirePassword && (
          <Input
            label={passwordLabel}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        )}

        {error && <p className="text-xs font-medium text-danger">{error}</p>}

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={confirmVariant}
            loading={loading}
            onClick={handleSubmit}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
