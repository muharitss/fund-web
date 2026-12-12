import Link from "next/link";
import { CheckCircle2, HeartHandshake } from "lucide-react";
import { Card } from "@/components/ui/card";

const ACCOUNT_BENEFITS = [
  "Pantau total donasi dan zakat Anda secara terpisah",
  "Akses riwayat transaksi lengkap kapan saja",
  "Simpan data profil agar donasi berikutnya lebih cepat",
] as const;

export function GuestState() {
  return (
    <Card className="space-y-5 p-5">
      <div className="space-y-2 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary">
          <HeartHandshake className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-bold text-ink-900">
          Masuk ke Akun Kebaikan Anda
        </h1>
        <p className="text-sm text-ink-500">
          Kelola riwayat donasi dan zakat Anda dengan rapi dalam satu tempat.
        </p>
      </div>

      <ul className="space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs text-ink-700">
        {ACCOUNT_BENEFITS.map((benefit) => (
          <li key={benefit} className="flex items-start gap-2">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>{benefit}</span>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-2.5">
        <Link
          href="/masuk"
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
        >
          Masuk
        </Link>
        <Link
          href="/daftar"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border-subtle bg-white px-4 text-sm font-semibold text-ink-900 transition-colors hover:bg-slate-50"
        >
          Daftar Akun Baru
        </Link>
        <Link
          href="/program"
          className="inline-flex min-h-11 items-center justify-center text-xs font-semibold text-primary hover:text-primary-hover"
        >
          Donasi tanpa akun
        </Link>
      </div>
    </Card>
  );
}
