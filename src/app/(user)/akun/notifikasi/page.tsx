import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Settings } from "lucide-react";
import { NotificationCenterList } from "@/components/account/notification-center-list";
import { UrlPagination } from "@/components/shared/url-pagination";
import {
  listNotificationCenter,
  type NotificationFilterCategory,
} from "@/features/notifications/services/notifications";
import { requirePageUser } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pusat Notifikasi",
};

const VALID_CATEGORIES = new Set<NotificationFilterCategory>([
  "ALL",
  "TRANSACTION",
  "PROGRAM_UPDATE",
  "SYSTEM",
]);

export default async function NotificationCenterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [user, raw] = await Promise.all([
    requirePageUser("/akun/notifikasi"),
    searchParams,
  ]);

  const rawCategory = typeof raw.kategori === "string" ? raw.kategori : "ALL";
  const category = VALID_CATEGORIES.has(rawCategory as NotificationFilterCategory)
    ? (rawCategory as NotificationFilterCategory)
    : "ALL";
  const page = Math.max(1, Number(typeof raw.halaman === "string" ? raw.halaman : 1) || 1);

  const data = await listNotificationCenter(user.id, { category, page });

  return (
    <div className="space-y-4 px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link
            href="/akun"
            aria-label="Kembali ke halaman akun"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border-subtle bg-white text-ink-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-ink-900">Pusat Notifikasi</h1>
            <p className="text-xs text-ink-500">
              Riwayat pemberitahuan transaksi dan kabar program Anda.
            </p>
          </div>
        </div>

        <Link
          href="/akun/profil"
          aria-label="Pengaturan preferensi notifikasi"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border-subtle bg-white text-ink-700 hover:bg-slate-50"
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <NotificationCenterList
        items={data.items}
        activeCategory={data.category}
        unreadCount={data.unreadCount}
      />

      <UrlPagination
        page={data.page}
        totalPages={data.totalPages}
      />
    </div>
  );
}
