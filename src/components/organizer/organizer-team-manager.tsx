"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  OrganizerMemberRole,
  OrganizerMemberStatus,
  OrganizerType,
} from "@prisma/client";
import { ShieldCheck, UserPlus, Users, XCircle } from "lucide-react";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  inviteOrganizerMemberAction,
  respondOrganizerInvitationAction,
  revokeOrganizerMemberAction,
  updateOrganizerMemberRoleAction,
  type OrganizerTeamActionState,
} from "@/features/organizers/actions/organizer-team-actions";
import { ORGANIZER_MEMBER_ROLE_LABELS } from "@/lib/validations/organizer-member";

const INITIAL_STATE: OrganizerTeamActionState = { status: "idle" };

export interface TeamInvitationItem {
  id: string;
  memberRole: OrganizerMemberRole;
  organizer: { id: string; name: string };
}

export interface TeamMemberItem {
  id: string;
  userId: string;
  memberRole: OrganizerMemberRole;
  status: OrganizerMemberStatus;
  user: { name: string | null; email: string };
}

export function OrganizerTeamManager({
  organizerName,
  organizerType,
  isOwner,
  canManageTeam,
  pendingInvitations,
  members,
}: {
  organizerName?: string;
  organizerType?: OrganizerType;
  isOwner: boolean;
  canManageTeam: boolean;
  pendingInvitations: TeamInvitationItem[];
  members: TeamMemberItem[];
}) {
  const router = useRouter();
  const [inviteState, inviteAction, invitePending] = useActionState(
    inviteOrganizerMemberAction,
    INITIAL_STATE,
  );
  const [roleState, roleAction, rolePending] = useActionState(
    updateOrganizerMemberRoleAction,
    INITIAL_STATE,
  );
  const [busy, startTransition] = useTransition();
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrganizerMemberRole>(
    OrganizerMemberRole.PROGRAM_EDITOR,
  );

  useEffect(() => {
    if (inviteState.status === "success") {
      setInviteEmail("");
      setInviteRole(OrganizerMemberRole.PROGRAM_EDITOR);
    }
  }, [inviteState]);

  useEffect(() => {
    if (inviteState.status === "success" || roleState.status === "success") {
      router.refresh();
    }
  }, [inviteState.status, roleState.status, router]);

  function handleRespond(membershipId: string, accept: boolean) {
    setActionMsg(null);
    startTransition(async () => {
      const res = await respondOrganizerInvitationAction(membershipId, accept);
      setActionMsg(res.message);
      if (res.ok) router.refresh();
    });
  }

  function handleRevoke(membershipId: string) {
    setActionMsg(null);
    startTransition(async () => {
      const res = await revokeOrganizerMemberAction(membershipId);
      setActionMsg(res.message);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {pendingInvitations.length > 0 && (
        <Card className="space-y-3 border-emerald-200 bg-emerald-50/50 p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-bold text-ink-900">
              Undangan Tim Operator ({pendingInvitations.length})
            </h2>
          </div>
          {pendingInvitations.map((inv) => (
            <div
              key={inv.id}
              className="space-y-2 rounded-lg border border-border-subtle bg-white p-3 text-xs"
            >
              <p className="font-semibold text-ink-900">{inv.organizer.name}</p>
              <p className="text-ink-600">
                Peran ditawarkan:{" "}
                <strong>{ORGANIZER_MEMBER_ROLE_LABELS[inv.memberRole]}</strong>
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="flex-1"
                  loading={busy}
                  onClick={() => handleRespond(inv.id, true)}
                >
                  Terima Undangan
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  loading={busy}
                  onClick={() => handleRespond(inv.id, false)}
                >
                  Tolak
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      {actionMsg && (
        <p className="text-xs font-medium text-primary">{actionMsg}</p>
      )}

      {organizerType === OrganizerType.INDIVIDUAL && (
        <Card className="p-4 text-xs text-ink-600">
          Akun organizer perorangan tidak mendukung penambahan tim operator. Fitur co-manager khusus untuk penyelenggara berbadan lembaga terverifikasi.
        </Card>
      )}

      {canManageTeam && (
        <Card className="space-y-3 p-4">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-bold text-ink-900">
              Undang Operator Lembaga
            </h2>
          </div>
          <p className="text-xs text-ink-500">
            Editor Program dapat mengelola draft &amp; kabar program. Pemantau Keuangan hanya memantau pencairan. Pengajuan pencairan &amp; legalitas tetap khusus Pemilik Utama.
          </p>
          <form action={inviteAction} className="space-y-3">
            <Input
              label="Email Akun Pengguna Terdaftar"
              name="email"
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="operator@lembaga.or.id"
            />
            <Select
              label="Peran Operator"
              name="memberRole"
              value={inviteRole}
              onChange={(e) =>
                setInviteRole(e.target.value as OrganizerMemberRole)
              }
              options={[
                {
                  value: OrganizerMemberRole.PROGRAM_EDITOR,
                  label: ORGANIZER_MEMBER_ROLE_LABELS.PROGRAM_EDITOR,
                },
                {
                  value: OrganizerMemberRole.FINANCE_VIEWER,
                  label: ORGANIZER_MEMBER_ROLE_LABELS.FINANCE_VIEWER,
                },
              ]}
            />
            {inviteState.status !== "idle" && inviteState.message && (
              <p
                className={
                  inviteState.status === "success"
                    ? "text-xs font-medium text-emerald-700"
                    : "text-xs font-medium text-danger"
                }
              >
                {inviteState.message}
              </p>
            )}
            <Button type="submit" fullWidth loading={invitePending}>
              Kirim Undangan Operator
            </Button>
          </form>
        </Card>
      )}

      {organizerName && organizerType === OrganizerType.INSTITUTION && (
        <Card className="space-y-3 p-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-bold text-ink-900">
              Anggota Tim {organizerName} ({members.length})
            </h2>
          </div>

          {roleState.status !== "idle" && roleState.message && (
            <p
              className={
                roleState.status === "success"
                  ? "text-xs font-medium text-emerald-700"
                  : "text-xs font-medium text-danger"
              }
            >
              {roleState.message}
            </p>
          )}

          {members.length === 0 ? (
            <p className="text-xs text-ink-500">
              Belum ada anggota operator tambahan.
            </p>
          ) : (
            <ul className="space-y-2">
              {members.map((m) => (
                <li
                  key={m.id}
                  className="space-y-2 rounded-lg border border-border-subtle bg-secondary p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink-900">
                        {m.user.name ?? m.user.email}
                      </p>
                      <p className="truncate text-[11px] text-ink-500">
                        {m.user.email} · {ORGANIZER_MEMBER_ROLE_LABELS[m.memberRole]}
                      </p>
                    </div>
                    <StatusBadge status={m.status} />
                  </div>

                  {isOwner && m.status !== OrganizerMemberStatus.REVOKED && (
                    <div className="flex flex-wrap items-end gap-2 pt-1">
                      <form action={roleAction} className="flex flex-1 items-end gap-1.5">
                        <input type="hidden" name="membershipId" value={m.id} />
                        <Select
                          label="Ubah Peran"
                          name="memberRole"
                          defaultValue={m.memberRole}
                          options={[
                            {
                              value: OrganizerMemberRole.PROGRAM_EDITOR,
                              label: ORGANIZER_MEMBER_ROLE_LABELS.PROGRAM_EDITOR,
                            },
                            {
                              value: OrganizerMemberRole.FINANCE_VIEWER,
                              label: ORGANIZER_MEMBER_ROLE_LABELS.FINANCE_VIEWER,
                            },
                          ]}
                        />
                        <Button
                          type="submit"
                          size="sm"
                          variant="outline"
                          loading={rolePending}
                        >
                          Simpan
                        </Button>
                      </form>
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        loading={busy}
                        onClick={() => handleRevoke(m.id)}
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cabut</span>
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
