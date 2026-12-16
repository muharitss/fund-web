"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import {
  inviteOrganizerMember,
  respondOrganizerInvitation,
  revokeOrganizerMember,
  updateOrganizerMemberRole,
} from "@/features/organizers/services/organizer-members";
import { getCurrentUser } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface OrganizerTeamActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

function revalidateTeamPaths() {
  revalidatePath("/organizer/tim");
  revalidatePath("/organizer");
  revalidatePath("/akun");
}

export async function inviteOrganizerMemberAction(
  _prev: OrganizerTeamActionState,
  formData: FormData,
): Promise<OrganizerTeamActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await inviteOrganizerMember(
    actor,
    {
      email: formData.get("email"),
      memberRole: formData.get("memberRole"),
    },
    { ip: extractClientIp(hdrs) },
  );
  if (!res.ok) return { status: "error", message: res.message };
  revalidateTeamPaths();
  return {
    status: "success",
    message: "Undangan anggota tim operator berhasil dikirim.",
  };
}

export async function respondOrganizerInvitationAction(
  membershipId: string,
  accept: boolean,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await respondOrganizerInvitation(actor, membershipId, accept, {
    ip: extractClientIp(hdrs),
  });
  if (!res.ok) return { ok: false, message: res.message };
  revalidateTeamPaths();
  return {
    ok: true,
    message: accept
      ? "Anda berhasil bergabung sebagai operator lembaga."
      : "Undangan tim operator telah ditolak.",
  };
}

export async function updateOrganizerMemberRoleAction(
  _prev: OrganizerTeamActionState,
  formData: FormData,
): Promise<OrganizerTeamActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await updateOrganizerMemberRole(
    actor,
    {
      membershipId: formData.get("membershipId"),
      memberRole: formData.get("memberRole"),
    },
    { ip: extractClientIp(hdrs) },
  );
  if (!res.ok) return { status: "error", message: res.message };
  revalidateTeamPaths();
  return { status: "success", message: "Peran operator berhasil diperbarui." };
}

export async function revokeOrganizerMemberAction(
  membershipId: string,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await revokeOrganizerMember(actor, membershipId, {
    ip: extractClientIp(hdrs),
  });
  if (!res.ok) return { ok: false, message: res.message };
  revalidateTeamPaths();
  return { ok: true, message: "Akses operator berhasil dicabut." };
}
