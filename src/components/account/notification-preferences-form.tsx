"use client";

import { useState, useTransition } from "react";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { updateNotificationPreferencesAction } from "@/features/notifications/actions/notification-actions";
import type { NotificationPreferenceDTO } from "@/features/notifications/services/preferences";

export function NotificationPreferencesForm({
  initialPreferences,
}: {
  initialPreferences: NotificationPreferenceDTO;
}) {
  const [isPending, startTransition] = useTransition();
  const [prefs, setPrefs] = useState<NotificationPreferenceDTO>(initialPreferences);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await updateNotificationPreferencesAction(prefs);
      setFeedback(res);
    });
  }

  return (
    <Card className="space-y-4 p-4">
      <div className="flex items-center gap-2">
        <BellRing className="h-4 w-4 text-primary" aria-hidden="true" />
        <div>
          <h2 className="text-sm font-bold text-ink-900">
            Preferensi Notifikasi
          </h2>
          <p className="text-xs text-ink-500">
            Atur kanal pemberitahuan email dan WhatsApp untuk aktivitas Anda.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg border border-border-subtle p-3 text-xs text-ink-900">
          <input
            type="checkbox"
            checked={prefs.emailReceipt}
            onChange={(e) =>
              setPrefs((prev) => ({ ...prev, emailReceipt: e.target.checked }))
            }
            className="mt-0.5 h-4 w-4 accent-emerald-600"
          />
          <div>
            <p className="font-semibold">Email Bukti Transaksi (PAID)</p>
            <p className="text-ink-500">
              Kirim ringkasan kwitansi donasi dan zakat saat pembayaran berhasil.
            </p>
          </div>
        </label>

        <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg border border-border-subtle p-3 text-xs text-ink-900">
          <input
            type="checkbox"
            checked={prefs.emailProgramUpdate}
            onChange={(e) =>
              setPrefs((prev) => ({
                ...prev,
                emailProgramUpdate: e.target.checked,
              }))
            }
            className="mt-0.5 h-4 w-4 accent-emerald-600"
          />
          <div>
            <p className="font-semibold">Email Kabar &amp; Penyaluran Program</p>
            <p className="text-ink-500">
              Terima kabar terbaru dari program yang pernah Anda dukung.
            </p>
          </div>
        </label>

        <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg border border-border-subtle p-3 text-xs text-ink-900">
          <input
            type="checkbox"
            checked={prefs.emailReminder}
            onChange={(e) =>
              setPrefs((prev) => ({ ...prev, emailReminder: e.target.checked }))
            }
            className="mt-0.5 h-4 w-4 accent-emerald-600"
          />
          <div>
            <p className="font-semibold">Pengingat Pembayaran Pending</p>
            <p className="text-ink-500">
              Ingatkan sebelum batas waktu transaksi donasi atau zakat berakhir.
            </p>
          </div>
        </label>

        <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg border border-border-subtle p-3 text-xs text-ink-900">
          <input
            type="checkbox"
            checked={prefs.whatsappOptIn}
            onChange={(e) =>
              setPrefs((prev) => ({ ...prev, whatsappOptIn: e.target.checked }))
            }
            className="mt-0.5 h-4 w-4 accent-emerald-600"
          />
          <div>
            <p className="font-semibold">Notifikasi WhatsApp (Opsional)</p>
            <p className="text-ink-500">
              Izinkan pemberitahuan transaksional via WhatsApp bila layanan aktif.
            </p>
          </div>
        </label>

        {feedback && (
          <p
            className={`text-xs font-medium ${
              feedback.ok ? "text-emerald-700" : "text-danger"
            }`}
          >
            {feedback.message}
          </p>
        )}

        <Button type="submit" fullWidth loading={isPending}>
          Simpan Preferensi Notifikasi
        </Button>
      </form>
    </Card>
  );
}
