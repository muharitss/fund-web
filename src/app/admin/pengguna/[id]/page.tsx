import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { UserAdminActions } from "@/components/admin/user-admin-actions";
import { Card } from "@/components/ui/card";
import { getAdminUserDetail } from "@/features/users/services/list-users";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detail Pengguna | Admin",
};

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requireAdminPagePermission("/admin/pengguna", "USERS_MANAGE");
  const { id } = await params;
  const user = await getAdminUserDetail(id);
  if (!user) notFound();

  return (
    <div className="space-y-6">
      <Link
        href="/admin/pengguna"
        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kembali</span>
      </Link>

      <PageHeader
        title={user.name ?? user.email}
        description={`${user.email} · Role: ${user.role}${user.role === Role.ADMIN ? ` (${user.adminSubRole ?? "SUPER_ADMIN"})` : ""} · Terdaftar ${formatDate(user.createdAt, "long")}`}
        actions={
          <StatusBadge status={user.isActive ? "USER_ACTIVE" : "USER_INACTIVE"} />
        }
      />

      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">Kontrol Akses &amp; Status</h3>
        <UserAdminActions
          userId={user.id}
          currentRole={user.role}
          currentAdminSubRole={user.adminSubRole}
          isActive={user.isActive}
          isSelf={actor.id === user.id}
        />
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="space-y-1">
          <p className="text-xs text-ink-500">Donasi PAID</p>
          <p className="text-lg font-bold text-primary">
            {formatRupiah(user.donationStats.totalAmount)}
          </p>
          <p className="text-xs text-ink-500">{user.donationStats.count} transaksi</p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-500">Zakat PAID</p>
          <p className="text-lg font-bold text-ink-900">
            {formatRupiah(user.zakatStats.totalAmount)}
          </p>
          <p className="text-xs text-ink-500">{user.zakatStats.count} transaksi</p>
        </Card>
        <Card className="space-y-1 text-xs">
          <p className="text-ink-500">Status Peran Mitra</p>
          <p className="font-medium text-ink-900">
            Organizer:{" "}
            {user.organizerProfile ? (
              <>
                <Link
                  href={`/admin/organizer/${user.organizerProfile.id}`}
                  className="text-primary hover:underline"
                >
                  {user.organizerProfile.name}
                </Link>{" "}
                ({user.organizerProfile.verificationStatus}) ·{" "}
                <Link
                  href={`/admin/program?organizerId=${encodeURIComponent(user.organizerProfile.id)}`}
                  className="text-primary hover:underline"
                >
                  Lihat Program
                </Link>
              </>
            ) : (
              "Belum ada"
            )}
          </p>
          <p className="font-medium text-ink-900">
            Fundraiser:{" "}
            {user.fundraiserProfile
              ? `${user.fundraiserProfile.referralCode} (${user.fundraiserProfile.isActive ? "Aktif" : "Nonaktif"})`
              : "Belum ada"}
          </p>
        </Card>
      </div>

      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">Riwayat Audit Pengguna</h3>
        {user.auditLogs.length === 0 ? (
          <p className="text-xs text-ink-500">Belum ada catatan audit.</p>
        ) : (
          <ul className="divide-y divide-border-subtle text-xs">
            {user.auditLogs.map((log) => (
              <li key={log.id} className="flex items-center justify-between py-2">
                <span className="font-semibold text-ink-900">{log.action}</span>
                <span className="text-ink-500">{formatDate(log.createdAt, "datetime")}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
