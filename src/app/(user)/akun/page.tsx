import type { Metadata } from "next";
import Link from "next/link";
import { User } from "lucide-react";
import { Card } from "@/components/ui/card";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Akun",
  description: "Kelola akun dan pantau riwayat kebaikan Anda.",
};

export default async function AkunLandingPage() {
  const session = await auth();
  const user = session?.user;

  return (
    <div className="space-y-4 px-4 py-6">
      <Card className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
          <User className="h-6 w-6" aria-hidden="true" />
        </div>
        {user ? (
          <>
            <div className="space-y-1">
              <h1 className="text-lg font-bold text-ink-900">
                {user.name || "Pengguna"}
              </h1>
              <p className="text-xs text-ink-500">{user.email}</p>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <Link
                href="/akun/riwayat"
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Riwayat Donasi
              </Link>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-1">
              <h1 className="text-lg font-bold text-ink-900">Masuk ke Akun</h1>
              <p className="text-sm text-ink-500">
                Masuk untuk melihat ringkasan dan riwayat donasi serta zakat
                Anda, atau lanjutkan berdonasi langsung tanpa login.
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <Link
                href="/masuk"
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Masuk
              </Link>
              <Link
                href="/daftar"
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border-subtle bg-white px-4 text-sm font-semibold text-ink-900 hover:bg-slate-50"
              >
                Daftar Akun Baru
              </Link>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
