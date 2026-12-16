"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellRing, CalendarClock, Info, Pause, Play, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { DONATION_MAX_AMOUNT, DONATION_MIN_AMOUNT } from "@/config/donation";
import {
  createWorshipReminderAction,
  deleteWorshipReminderAction,
  toggleWorshipReminderAction,
  updateWorshipReminderAmountAction,
  type ReminderActionState,
} from "@/features/reminders/actions/reminder-actions";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export interface ReminderItemView {
  id: string;
  type: "SEDEKAH_ROUTINE" | "ZAKAT_HAUL";
  title: string | null;
  programId: string | null;
  programTitle: string | null;
  suggestedAmount: string | null;
  frequency: "DAILY" | "WEEKLY_FRIDAY" | "MONTHLY" | "YEARLY";
  nextRunAt: string;
  isActive: boolean;
}

const FREQUENCY_LABELS: Record<ReminderItemView["frequency"], string> = {
  DAILY: "Setiap Hari",
  WEEKLY_FRIDAY: "Setiap Jumat",
  MONTHLY: "Setiap Bulan",
  YEARLY: "Tahunan (Haul)",
};

const INITIAL_STATE: ReminderActionState = { status: "idle" };

export function WorshipRemindersManager({
  reminders,
  programs,
}: {
  reminders: ReminderItemView[];
  programs: Array<{ id: string; title: string }>;
}) {
  const router = useRouter();
  const [type, setType] = useState<"SEDEKAH_ROUTINE" | "ZAKAT_HAUL">("SEDEKAH_ROUTINE");
  const [frequency, setFrequency] = useState<ReminderItemView["frequency"]>("WEEKLY_FRIDAY");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [amountDraft, setAmountDraft] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [isPendingTransition, startTransition] = useTransition();

  const [state, formAction, isSubmitting] = useActionState(
    createWorshipReminderAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
    }
  }, [state.status, router]);

  function handleTypeChange(nextType: "SEDEKAH_ROUTINE" | "ZAKAT_HAUL") {
    setType(nextType);
    if (nextType === "ZAKAT_HAUL") {
      setFrequency("YEARLY");
    } else if (frequency === "YEARLY") {
      setFrequency("WEEKLY_FRIDAY");
    }
  }

  function handleToggle(item: ReminderItemView) {
    setActionMessage("");
    startTransition(async () => {
      const res = await toggleWorshipReminderAction(item.id, !item.isActive);
      setActionMessage(res.message);
      if (res.ok) router.refresh();
    });
  }

  function handleDelete(id: string) {
    setActionMessage("");
    startTransition(async () => {
      const res = await deleteWorshipReminderAction(id);
      setActionMessage(res.message);
      if (res.ok) router.refresh();
    });
  }

  function handleSaveAmount(id: string) {
    setActionMessage("");
    const parsed = amountDraft.trim() ? Number(amountDraft) : null;
    startTransition(async () => {
      const res = await updateWorshipReminderAmountAction(id, parsed);
      setActionMessage(res.message);
      if (res.ok) {
        setEditingId(null);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      <Card className="flex items-start gap-2.5 border-emerald-200 bg-emerald-50/50 text-xs text-ink-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          Pengingat ini <strong>tidak melakukan auto-debit</strong>. Anda akan
          menerima notifikasi dengan tautan cepat ke halaman konfirmasi pembayaran
          Midtrans.
        </p>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-sm font-bold text-ink-900">Buat Pengingat Baru</h2>
        <form action={formAction} className="space-y-3">
          <Select
            label="Jenis Pengingat"
            name="type"
            value={type}
            onChange={(e) =>
              handleTypeChange(
                e.target.value as "SEDEKAH_ROUTINE" | "ZAKAT_HAUL",
              )
            }
            options={[
              { value: "SEDEKAH_ROUTINE", label: "Sedekah Rutin" },
              { value: "ZAKAT_HAUL", label: "Haul Zakat Maal Tahunan" },
            ]}
          />

          <Input
            label="Nama Jadwal (opsional)"
            name="title"
            maxLength={80}
            placeholder={
              type === "ZAKAT_HAUL"
                ? "Contoh: Haul Zakat Maal Keluarga"
                : "Contoh: Sedekah Subuh / Jumat Berkah"
            }
          />

          {type === "SEDEKAH_ROUTINE" ? (
            <>
              <Select
                label="Program Tujuan (opsional)"
                name="programId"
                options={[
                  { value: "", label: "Pilih saat checkout" },
                  ...programs.map((p) => ({ value: p.id, label: p.title })),
                ]}
              />
              <Input
                label="Nominal Saran (Rp, opsional)"
                name="suggestedAmount"
                type="number"
                min={DONATION_MIN_AMOUNT}
                max={DONATION_MAX_AMOUNT}
                placeholder="Contoh: 25000"
              />
              <Select
                label="Frekuensi"
                name="frequency"
                value={frequency}
                onChange={(e) =>
                  setFrequency(e.target.value as ReminderItemView["frequency"])
                }
                options={[
                  { value: "DAILY", label: "Harian (Subuh / Harian)" },
                  { value: "WEEKLY_FRIDAY", label: "Mingguan (Jumat Berkah)" },
                  { value: "MONTHLY", label: "Bulanan" },
                  { value: "YEARLY", label: "Tahunan" },
                ]}
              />
            </>
          ) : (
            <input type="hidden" name="frequency" value="YEARLY" />
          )}

          {state.status !== "idle" && state.message && (
            <p
              className={
                state.status === "success"
                  ? "text-xs font-medium text-emerald-700"
                  : "text-xs font-medium text-danger"
              }
            >
              {state.message}
            </p>
          )}

          <Button type="submit" size="md" fullWidth loading={isSubmitting}>
            <BellRing className="h-4 w-4" aria-hidden="true" />
            <span>Simpan Jadwal Pengingat</span>
          </Button>
        </form>
      </Card>

      {actionMessage && (
        <p className="rounded-lg border border-border-subtle bg-slate-50 px-3 py-2 text-xs text-ink-700">
          {actionMessage}
        </p>
      )}

      <div className="space-y-3">
        <h2 className="text-sm font-bold text-ink-900">
          Daftar Pengingat Anda ({reminders.length})
        </h2>

        {reminders.length === 0 ? (
          <Card>
            <EmptyState
              title="Belum ada pengingat ibadah"
              description="Tambahkan jadwal sedekah rutin atau pengingat haul zakat maal agar tidak terlewat."
              icon={<CalendarClock className="h-6 w-6" aria-hidden="true" />}
            />
          </Card>
        ) : (
          reminders.map((item) => {
            const quickLink =
              item.type === "ZAKAT_HAUL"
                ? "/zakat?tab=maal"
                : item.programId
                  ? `/donasi/${encodeURIComponent(item.programId)}${
                      item.suggestedAmount
                        ? `?amount=${Math.round(Number(item.suggestedAmount))}`
                        : ""
                    }`
                  : "/program";

            return (
              <Card key={item.id} className="space-y-2.5 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-ink-900">
                      {item.title ||
                        (item.type === "ZAKAT_HAUL"
                          ? "Haul Zakat Maal"
                          : "Sedekah Rutin")}
                    </p>
                    <p className="text-xs text-ink-500">
                      {FREQUENCY_LABELS[item.frequency]} · Berikutnya:{" "}
                      {formatDate(item.nextRunAt, "short")}
                    </p>
                  </div>
                  <Badge variant={item.isActive ? "success" : "neutral"}>
                    {item.isActive ? "Aktif" : "Dijeda"}
                  </Badge>
                </div>

                {item.programTitle && (
                  <p className="text-xs text-ink-700">
                    Program: <span className="font-medium">{item.programTitle}</span>
                  </p>
                )}

                {item.type === "SEDEKAH_ROUTINE" && (
                  <div className="text-xs text-ink-700">
                    {editingId === item.id ? (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="number"
                          min={DONATION_MIN_AMOUNT}
                          max={DONATION_MAX_AMOUNT}
                          value={amountDraft}
                          onChange={(e) => setAmountDraft(e.target.value)}
                          placeholder="Nominal (Rp)"
                          className="min-h-10 flex-1 rounded-lg border border-border-subtle px-2.5 text-xs"
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={isPendingTransition}
                          onClick={() => handleSaveAmount(item.id)}
                        >
                          Simpan
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingId(null)}
                        >
                          Batal
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          Nominal saran:{" "}
                          <strong>
                            {item.suggestedAmount
                              ? formatRupiah(item.suggestedAmount)
                              : "Bebas"}
                          </strong>
                        </span>
                        <button
                          type="button"
                          className="min-h-9 text-xs font-semibold text-primary hover:underline"
                          onClick={() => {
                            setEditingId(item.id);
                            setAmountDraft(
                              item.suggestedAmount
                                ? String(Math.round(Number(item.suggestedAmount)))
                                : "",
                            );
                          }}
                        >
                          Ubah Nominal
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    href={quickLink}
                    className="inline-flex min-h-10 flex-1 items-center justify-center rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover"
                  >
                    {item.type === "ZAKAT_HAUL" ? "Hitung Zakat Maal" : "Tunaikan Sekarang"}
                  </Link>
                  <button
                    type="button"
                    disabled={isPendingTransition}
                    onClick={() => handleToggle(item)}
                    aria-label={item.isActive ? "Jeda pengingat" : "Aktifkan pengingat"}
                    className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border-subtle bg-white px-2.5 text-xs font-semibold text-ink-700 hover:bg-slate-50"
                  >
                    {item.isActive ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Jeda</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Aktifkan</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={isPendingTransition}
                    onClick={() => handleDelete(item.id)}
                    aria-label="Hapus pengingat"
                    className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border-subtle bg-white px-2.5 text-danger hover:bg-danger-soft"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
