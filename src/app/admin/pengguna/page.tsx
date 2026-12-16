import type { Metadata } from "next";
import Link from "next/link";
import { Role } from "@prisma/client";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { listAdminUsers } from "@/features/users/services/list-users";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { formatDate } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pengguna | Admin",
};

type UserRow = Awaited<ReturnType<typeof listAdminUsers>>["items"][number];

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPagePermission("/admin/pengguna", "USERS_MANAGE");
  const raw = await searchParams;
  const q = typeof raw.q === "string" ? raw.q : undefined;
  const roleRaw = typeof raw.role === "string" ? raw.role : undefined;
  const role =
    roleRaw && Object.values(Role).includes(roleRaw as Role)
      ? (roleRaw as Role)
      : undefined;
  const status =
    raw.status === "active" || raw.status === "inactive" ? raw.status : undefined;
  const page = Math.max(1, Number(typeof raw.page === "string" ? raw.page : 1) || 1);

  const data = await listAdminUsers({ q, role, status, page });

  const columns: DataTableColumn<UserRow>[] = [
    {
      key: "user",
      header: "Pengguna",
      render: (row) => (
        <div>
          <Link
            href={`/admin/pengguna/${row.id}`}
            className="font-semibold text-ink-900 hover:text-primary"
          >
            {row.name ?? "-"}
          </Link>
          <p className="text-xs text-ink-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (row) => (
        <div className="space-y-0.5">
          <span className="text-xs font-semibold">{row.role}</span>
          {row.role === Role.ADMIN && (
            <p className="text-[11px] text-ink-500">
              {row.adminSubRole ?? "SUPER_ADMIN"}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "active",
      header: "Status",
      render: (row) => (
        <StatusBadge status={row.isActive ? "USER_ACTIVE" : "USER_INACTIVE"} />
      ),
    },
    {
      key: "createdAt",
      header: "Terdaftar",
      render: (row) => (
        <span className="text-xs text-ink-500">{formatDate(row.createdAt, "short")}</span>
      ),
    },
    {
      key: "action",
      header: "Aksi",
      render: (row) => (
        <Link
          href={`/admin/pengguna/${row.id}`}
          className="inline-flex min-h-9 items-center rounded-lg border border-border-subtle px-3 text-xs font-semibold text-ink-900 hover:bg-slate-100"
        >
          Detail
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Manajemen Pengguna"
        description="Kelola role dan status aktif akun tanpa menghapus riwayat transaksi."
      />

      <FilterBar
        actionPath="/admin/pengguna"
        searchValue={q}
        searchPlaceholder="Cari nama atau email..."
        resetHref="/admin/pengguna"
        selects={[
          {
            name: "role",
            label: "Role",
            value: role ?? "",
            options: [
              { value: "", label: "Semua Role" },
              ...Object.values(Role).map((r) => ({ value: r, label: r })),
            ],
          },
          {
            name: "status",
            label: "Status Akun",
            value: status ?? "",
            options: [
              { value: "", label: "Semua Status" },
              { value: "active", label: "Aktif" },
              { value: "inactive", label: "Nonaktif" },
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        rows={data.items}
        rowKey={(row) => row.id}
        basePath="/admin/pengguna"
        queryParams={{ q, role, status }}
        page={data.page}
        totalPages={data.totalPages}
        totalItems={data.total}
      />
    </div>
  );
}
