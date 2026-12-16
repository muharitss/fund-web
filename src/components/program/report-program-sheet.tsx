"use client";

import { useState, type FormEvent } from "react";
import { ProgramReportReason } from "@prisma/client";
import { CheckCircle2, Flag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PROGRAM_REPORT_REASON_LABELS } from "@/lib/validations/program-report";

interface ReportProgramSheetProps {
  programId: string;
  programTitle: string;
  defaultEmail?: string | null;
}

export function ReportProgramSheet({
  programId,
  programTitle,
  defaultEmail,
}: ReportProgramSheetProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ProgramReportReason>(
    ProgramReportReason.INACCURATE_INFO,
  );
  const [details, setDetails] = useState("");
  const [reporterEmail, setReporterEmail] = useState(defaultEmail ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/programs/${encodeURIComponent(programId)}/report`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason, details, reporterEmail }),
        },
      );
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setError(data?.error ?? "Gagal mengirim laporan.");
        return;
      }
      setSubmitted(true);
      setDetails("");
    } catch {
      setError("Terjadi gangguan koneksi saat mengirim laporan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="pt-2 text-center">
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setError(null);
        }}
        className="inline-flex min-h-11 items-center justify-center gap-1.5 px-3 text-xs font-medium text-ink-500 hover:text-ink-900"
      >
        <Flag className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Laporkan Program Ini</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Laporkan program"
          className="fixed inset-0 z-50 mx-auto flex max-w-[430px] items-end bg-slate-900/50"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full space-y-4 rounded-t-2xl bg-white p-5 pb-7 text-left shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-ink-900">
                  Laporkan Program
                </h2>
                <p className="line-clamp-1 text-xs text-ink-500">
                  {programTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup form laporan"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {submitted ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-primary-soft p-3.5 text-xs text-emerald-900">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    Terima kasih. Laporan Anda telah masuk ke antrean peninjauan
                    tim admin kami.
                  </span>
                </div>
                <Button
                  type="button"
                  fullWidth
                  onClick={() => {
                    setSubmitted(false);
                    setOpen(false);
                  }}
                >
                  Tutup
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {error && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2 text-xs font-medium text-red-800"
                  >
                    {error}
                  </p>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="report-reason"
                    className="block text-sm font-medium text-ink-900"
                  >
                    Alasan Laporan <span className="text-danger">*</span>
                  </label>
                  <select
                    id="report-reason"
                    value={reason}
                    onChange={(e) =>
                      setReason(e.target.value as ProgramReportReason)
                    }
                    className="min-h-11 w-full rounded-lg border border-border-subtle bg-white px-3 text-sm text-ink-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  >
                    {Object.entries(PROGRAM_REPORT_REASON_LABELS).map(
                      ([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ),
                    )}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="report-details"
                    className="block text-sm font-medium text-ink-900"
                  >
                    Detail Temuan <span className="text-danger">*</span>
                  </label>
                  <textarea
                    id="report-details"
                    rows={3}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Jelaskan ketidaksesuaian atau indikasi yang Anda temukan (minimal 10 karakter)..."
                    minLength={10}
                    maxLength={1000}
                    required
                    className="w-full rounded-lg border border-border-subtle bg-white px-3 py-2.5 text-sm text-ink-900 placeholder:text-ink-500 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>

                <Input
                  name="reporterEmail"
                  type="email"
                  label="Email Kontak (Opsional)"
                  placeholder="nama@contoh.id"
                  value={reporterEmail}
                  onChange={(e) => setReporterEmail(e.target.value)}
                />

                <Button type="submit" fullWidth loading={loading}>
                  Kirim Laporan
                </Button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
