import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Card } from "@/components/ui/card";

export default function LupaPasswordPage() {
  return (
    <div className="px-4 py-6">
      <Card className="space-y-4 p-5">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary">
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-ink-900">Lupa Password</h2>
          <p className="text-sm text-ink-700">
            Layanan reset password otomatis via email belum aktif pada tahap
            pengembangan ini.
          </p>
          <p className="text-sm text-ink-700">
            Untuk pemulihan akses akun, silakan hubungi admin lembaga melalui
            WhatsApp resmi layanan donatur dan sertakan email terdaftar Anda.
          </p>
        </div>
        <div className="pt-2">
          <Link
            href="/masuk"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border-subtle bg-white px-4 text-sm font-semibold text-ink-900 hover:bg-slate-50"
          >
            Kembali ke Halaman Masuk
          </Link>
        </div>
      </Card>
    </div>
  );
}
