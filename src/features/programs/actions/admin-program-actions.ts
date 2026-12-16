"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { ProgramStatus } from "@prisma/client";
import {
  changeProgramStatus,
  setProgramUpdateHidden,
  toggleProgramFeatured,
} from "@/features/programs/services/change-program-status";
import {
  approveProgram,
  rejectProgram,
} from "@/features/programs/services/review-program";
import { saveAdminProgramPackages } from "@/features/programs/services/program-packages";
import {
  saveCampaignTag,
  updateProgramCuration,
} from "@/features/programs/services/curate-program";
import { getCurrentUser } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface AdminProgramActionResult {
  ok: boolean;
  message: string;
}

function revalidateProgramRoutes(programId: string) {
  revalidatePath("/admin/program");
  revalidatePath(`/admin/program/${programId}`);
  revalidatePath("/admin");
  revalidatePath("/program");
  revalidatePath("/");
}

export async function approveProgramAction(
  programId: string,
  activateImmediately: boolean,
): Promise<AdminProgramActionResult> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const result = await approveProgram(actor, programId, {
    activateImmediately,
    ip: extractClientIp(hdrs),
  });
  if (!result.ok) {
    return { ok: false, message: result.message };
  }
  revalidateProgramRoutes(programId);
  return {
    ok: true,
    message: activateImmediately
      ? "Program disetujui dan langsung diaktifkan."
      : "Program disetujui.",
  };
}

export async function rejectProgramAction(
  programId: string,
  reason: string,
): Promise<AdminProgramActionResult> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const result = await rejectProgram(actor, programId, reason, {
    ip: extractClientIp(hdrs),
  });
  if (!result.ok) {
    return { ok: false, message: result.message };
  }
  revalidateProgramRoutes(programId);
  return { ok: true, message: "Program ditolak dan organizer telah diberitahu." };
}

export async function changeProgramStatusAction(
  programId: string,
  nextStatus: ProgramStatus,
  reason?: string,
): Promise<AdminProgramActionResult> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const result = await changeProgramStatus(
    actor,
    { programId, nextStatus, reason },
    { ip: extractClientIp(hdrs) },
  );
  if (!result.ok) {
    return { ok: false, message: result.message };
  }
  revalidateProgramRoutes(programId);
  return { ok: true, message: "Status program berhasil diperbarui." };
}

export async function toggleProgramFeaturedAction(
  programId: string,
  isFeatured: boolean,
): Promise<AdminProgramActionResult> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const result = await toggleProgramFeatured(actor, programId, isFeatured, {
    ip: extractClientIp(hdrs),
  });
  if (!result.ok) {
    return { ok: false, message: result.message };
  }
  revalidateProgramRoutes(programId);
  return {
    ok: true,
    message: isFeatured
      ? "Program ditandai sebagai unggulan."
      : "Program dihapus dari daftar unggulan.",
  };
}

export async function toggleProgramUpdateHiddenAction(
  updateId: string,
  isHidden: boolean,
): Promise<AdminProgramActionResult> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const result = await setProgramUpdateHidden(actor, updateId, isHidden, undefined, {
    ip: extractClientIp(hdrs),
  });
  if (!result.ok) {
    return { ok: false, message: result.message };
  }
  revalidateProgramRoutes(result.programId);
  return {
    ok: true,
    message: isHidden
      ? "Kabar program disembunyikan dari publik."
      : "Kabar program ditampilkan kembali.",
  };
}

export async function saveAdminProgramPackagesAction(
  programId: string,
  packages: unknown,
): Promise<AdminProgramActionResult> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const result = await saveAdminProgramPackages(actor, programId, packages, {
    ip: extractClientIp(hdrs),
  });
  if (!result.ok) {
    return { ok: false, message: result.message };
  }
  revalidateProgramRoutes(programId);
  revalidatePath(`/donasi/${programId}`);
  return { ok: true, message: "Paket donasi program berhasil disimpan." };
}

export async function updateProgramCurationAction(input: {
  programId: string;
  isUrgent: boolean;
  heroOrder: number | null;
  tagIds: string[];
}): Promise<AdminProgramActionResult> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const result = await updateProgramCuration(actor, input, {
    ip: extractClientIp(hdrs),
  });
  if (!result.ok) {
    return { ok: false, message: result.message };
  }
  revalidateProgramRoutes(input.programId);
  return { ok: true, message: "Kurasi program berhasil disimpan." };
}

export async function saveCampaignTagAction(input: {
  id?: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
}): Promise<AdminProgramActionResult> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const result = await saveCampaignTag(actor, input, {
    ip: extractClientIp(hdrs),
  });
  if (!result.ok) {
    return { ok: false, message: result.message };
  }
  revalidatePath("/admin/program");
  revalidatePath("/program");
  return { ok: true, message: "Tag kampanye tematik berhasil disimpan." };
}
