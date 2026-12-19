import Link from "next/link";
import { LogOut, Pencil, ShieldCheck } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type {
  AccountDashboardUser,
  RoleShortcut,
} from "@/features/account/services/get-account-dashboard";
import { logoutAction } from "@/features/auth/actions/auth-actions";

export interface AccountHeaderProps {
  user: AccountDashboardUser;
  roleShortcuts: RoleShortcut[];
  roleBadge?: {
    label: string;
    variant?: BadgeVariant;
  };
}

export function AccountHeader({
  user,
  roleShortcuts,
  roleBadge,
}: AccountHeaderProps) {
  const displayName = user.name?.trim() || "Sahabat Dermawan";

  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-center gap-3">
        <Avatar name={displayName} src={user.image} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold text-ink-900">
            {displayName}
          </h1>
          <p className="truncate text-xs text-ink-500">{user.email}</p>
          {roleBadge && (
            <Badge
              variant={roleBadge.variant ?? "primary"}
              className="mt-1 max-w-full truncate"
            >
              {roleBadge.label}
            </Badge>
          )}
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            aria-label="Keluar dari akun"
            className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 transition-colors hover:bg-slate-50 hover:text-danger"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </form>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-border-subtle pt-3">
        <Link
          href="/akun/profil"
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-100 px-3 text-xs font-semibold text-ink-900 transition-colors hover:bg-slate-200"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Edit Profil</span>
        </Link>

        {roleShortcuts.length > 0 &&
          roleShortcuts.map((shortcut) => (
            <Link
              key={shortcut.href}
              href={shortcut.href}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary-soft px-3 text-xs font-semibold text-primary-hover transition-colors hover:bg-emerald-100"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{shortcut.label}</span>
            </Link>
          ))}
      </div>
    </Card>
  );
}
