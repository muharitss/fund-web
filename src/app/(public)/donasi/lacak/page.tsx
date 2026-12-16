import type { Metadata } from "next";
import Link from "next/link";
import { GuestLookupForm } from "@/components/donation/guest-lookup-form";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Lacak Donasi & Zakat",
  description:
    "Lacak status transaksi donasi atau zakat tanpa login menggunakan Order ID dan verifikasi kontak.",
};

export default function LacakDonasiPage() {
  return (
    <div className="space-y-4 px-4 py-4">
      <GuestLookupForm />

      <Card className="space-y-2 bg-secondary p-4">
        <p className="text-xs font-semibold text-ink-900">
          Sudah punya akun dengan email yang sama?
        </p>
        <p className="text-xs leading-relaxed text-ink-600">
          Masuk ke akun Anda lalu buka halaman Riwayat Transaksi untuk menautkan
          riwayat donasi dan zakat guest ke akun Anda.
        </p>
        <Link
          href="/akun/riwayat"
          className="inline-flex min-h-11 items-center text-xs font-semibold text-primary hover:text-primary-hover"
        >
          Masuk &amp; Kelola Riwayat →
        </Link>
      </Card>
    </div>
  );
}
