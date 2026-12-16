"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FileDown, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DONATION_STATUS_META } from "@/config/donation";
import {
  lookupGuestTransactionAction,
  type GuestLookupActionState,
} from "@/features/donations/actions/lookup-actions";
import { formatDate, formatRupiah } from "@/lib/utils/format";

const INITIAL_STATE: GuestLookupActionState = { status: "idle" };

export function GuestLookupForm() {
  const [state, formAction, isPending] = useActionState(
    lookupGuestTransactionAction,
    INITIAL_STATE,
  );

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-5">
        <div className="space-y-1">
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary">
            <Search className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-bold text-ink-900">
            Lacak Status Donasi &amp; Zakat
          </h1>
          <p className="text-xs leading-relaxed text-ink-500">
            Masukkan Order ID transaksi dan email atau 4 digit terakhir nomor
            WhatsApp yang Anda gunakan saat bertransaksi.
          </p>
        </div>

        {state.status === "error" && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-red-800"
          >
            {state.message}
          </div>
        )}

        <form action={formAction} className="space-y-4">
          <Input
            name="orderId"
            label="Order ID Transaksi"
            placeholder="Contoh: DON-20261216-ABCD123456"
            autoCapitalize="characters"
            error={
              state.status === "error" ? state.fieldErrors?.orderId : undefined
            }
            required
          />
          <Input
            name="contact"
            label="Email atau 4 Digit Terakhir WhatsApp"
            placeholder="nama@contoh.id atau 7890"
            error={
              state.status === "error" ? state.fieldErrors?.contact : undefined
            }
            required
          />
          <Button type="submit" fullWidth loading={isPending}>
            <Search className="mr-1.5 inline h-4 w-4" aria-hidden="true" />
            Lacak Transaksi
          </Button>
        </form>
      </Card>

      {state.status === "found" && (
        <Card className="space-y-4 border-emerald-200 bg-emerald-50/40 p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2
                className="h-5 w-5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div>
                <p className="text-xs font-medium text-ink-500">
                  {state.transaction.kind === "ZAKAT"
                    ? "Transaksi Zakat"
                    : "Transaksi Donasi"}
                </p>
                <h2 className="text-sm font-bold text-ink-900">
                  {state.transaction.label}
                </h2>
              </div>
            </div>
            <Badge
              variant={
                DONATION_STATUS_META[state.transaction.status].variant
              }
            >
              {DONATION_STATUS_META[state.transaction.status].label}
            </Badge>
          </div>

          <dl className="space-y-2 rounded-lg border border-border-subtle bg-white p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-500">Order ID</dt>
              <dd className="font-mono font-semibold text-ink-900">
                {state.transaction.orderId}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-500">Nominal</dt>
              <dd className="font-bold text-ink-900">
                {formatRupiah(state.transaction.amount)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-500">Waktu Dibuat</dt>
              <dd className="text-ink-700">
                {formatDate(state.transaction.createdAt, "datetime")}
              </dd>
            </div>
            {state.transaction.paidAt && (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-500">Waktu Bayar</dt>
                <dd className="text-ink-700">
                  {formatDate(state.transaction.paidAt, "datetime")}
                </dd>
              </div>
            )}
          </dl>

          <div className="flex flex-col gap-2">
            <Link
              href={state.transaction.statusPath}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              <span>Buka Halaman Status Transaksi</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {state.transaction.receiptToken && (
              <a
                href={`/api/receipts/${encodeURIComponent(state.transaction.orderId)}?token=${encodeURIComponent(state.transaction.receiptToken)}`}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-white px-4 text-sm font-semibold text-ink-900 hover:bg-slate-50"
              >
                <FileDown className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  {state.transaction.kind === "ZAKAT"
                    ? "Unduh Bukti Setor Zakat (PDF)"
                    : "Unduh Kwitansi Donasi (PDF)"}
                </span>
              </a>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
