"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Role } from "@prisma/client";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import {
  changeUserRoleAction,
  setUserActiveAction,
} from "@/features/users/actions/admin-user-actions";

export interface UserAdminActionsProps {
  userId: string;
  currentRole: Role;
  isActive: boolean;
  isSelf: boolean;
}

const ROLE_OPTIONS = [
  { value: Role.USER, label: "USER" },
  { value: Role.FUNDRAISER, label: "FUNDRAISER" },
  { value: Role.ORGANIZER, label: "ORGANIZER" },
  { value: Role.ADMIN, label: "ADMIN" },
];

export function UserAdminActions({
  userId,
  currentRole,
  isActive,
  isSelf,
}: UserAdminActionsProps) {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<Role>(currentRole);
  const [dialog, setDialog] = useState<"role" | "active" | null>(null);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
    warning?: string;
  } | null>(null);

  function handleConfirmRole({ reason, password }: { reason: string; password: string }) {
    startTransition(async () => {
      const res = await changeUserRoleAction({
        userId,
        newRole: selectedRole,
        reason,
        adminPassword: password || undefined,
      });
      setFeedback(res);
      if (res.ok) {
        setDialog(null);
        router.refresh();
      }
    });
  }

  function handleConfirmActive({ reason }: { reason: string }) {
    startTransition(async () => {
      const res = await setUserActiveAction({
        userId,
        isActive: !isActive,
        reason,
      });
      setFeedback(res);
      if (res.ok) {
        setDialog(null);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-56">
          <Select
            label="Ubah Role"
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value as Role)}
            options={ROLE_OPTIONS}
          />
        </div>
        <Button
          type="button"
          size="sm"
          disabled={selectedRole === currentRole || isPending}
          onClick={() => setDialog("role")}
        >
          Simpan Role
        </Button>
        <Button
          type="button"
          size="sm"
          variant={isActive ? "danger" : "secondary"}
          disabled={(isSelf && isActive) || isPending}
          onClick={() => setDialog("active")}
        >
          {isActive ? "Nonaktifkan Akun" : "Aktifkan Akun"}
        </Button>
      </div>

      {isSelf && (
        <p className="text-xs text-ink-500">
          Anda tidak dapat menurunkan atau menonaktifkan akun Anda sendiri.
        </p>
      )}

      {feedback && (
        <div className="space-y-1 text-xs">
          <p className={feedback.ok ? "font-medium text-emerald-700" : "font-medium text-danger"}>
            {feedback.message}
          </p>
          {feedback.warning && (
            <p className="rounded-lg bg-warning-soft p-2.5 text-amber-900">
              {feedback.warning}
            </p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={dialog === "role"}
        onClose={() => setDialog(null)}
        title={`Ubah Role menjadi ${selectedRole}`}
        description={
          selectedRole === Role.ADMIN
            ? "Memberikan hak ADMIN memerlukan konfirmasi ulang password Anda dan tercatat di audit log."
            : "Perubahan role ini memerlukan alasan dan akan tercatat di audit log."
        }
        confirmLabel="Ubah Role"
        confirmVariant={selectedRole === Role.ADMIN ? "danger" : "primary"}
        requireReason
        requirePassword={selectedRole === Role.ADMIN}
        loading={isPending}
        onConfirm={handleConfirmRole}
      />

      <ConfirmDialog
        open={dialog === "active"}
        onClose={() => setDialog(null)}
        title={isActive ? "Nonaktifkan Akun Pengguna" : "Aktifkan Kembali Akun"}
        description={
          isActive
            ? "Pengguna nonaktif tidak dapat masuk dan sesi aktifnya langsung dihentikan. Riwayat donasi & zakat tetap aman."
            : "Pengguna dapat masuk kembali setelah diaktifkan."
        }
        confirmLabel={isActive ? "Nonaktifkan" : "Aktifkan"}
        confirmVariant={isActive ? "danger" : "primary"}
        requireReason
        loading={isPending}
        onConfirm={handleConfirmActive}
      />
    </div>
  );
}
