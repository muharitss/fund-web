"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { isVerifiedOrganizerUser } from "@/features/organizers/services/organizer-profile";
import { createOrganizerProgram } from "@/features/programs/services/create-program";
import { createProgramUpdate } from "@/features/programs/services/create-update";
import { deleteProgramUpdate } from "@/features/programs/services/delete-update";
import {
  reopenRejectedProgram,
  submitProgramForReview,
} from "@/features/programs/services/submit-program";
import { updateOrganizerProgram } from "@/features/programs/services/update-program";
import { updateProgramUpdate } from "@/features/programs/services/update-update";
import { requireUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface OrganizerProgramActionState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  programId?: string;
}

async function resolveVerifiedOrganizer(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      organizerProfile: {
        select: { id: true, verificationStatus: true },
      },
    },
  });
  if (
    !user?.organizerProfile ||
    !isVerifiedOrganizerUser(user.role, user.organizerProfile.verificationStatus)
  ) {
    return null;
  }
  return { id: user.organizerProfile.id, userId };
}

export async function createProgramAction(
  _prev: OrganizerProgramActionState,
  formData: FormData,
): Promise<OrganizerProgramActionState> {
  const [user, hdrs] = await Promise.all([requireUser(), headers()]);
  const ip = extractClientIp(hdrs);

  const coverEntry = formData.get("cover");
  const coverFile =
    coverEntry instanceof File && coverEntry.size > 0
      ? {
          type: coverEntry.type,
          size: coverEntry.size,
          bytes: new Uint8Array(await coverEntry.arrayBuffer()),
        }
      : null;

  try {
    const result = await createOrganizerProgram(
      user.id,
      {
        title: formData.get("title"),
        categoryId: formData.get("categoryId"),
        summary: formData.get("summary"),
        description: formData.get("description"),
        targetAmount: formData.get("targetAmount"),
        startDate: formData.get("startDate"),
        endDate: formData.get("endDate") ?? undefined,
        supportingDocUrl: formData.get("supportingDocUrl") ?? undefined,
      },
      coverFile,
      { ip },
    );

    if (!result.ok) {
      return {
        status: "error",
        message: result.message,
        fieldErrors: result.fieldErrors,
      };
    }

    revalidatePath("/organizer");
    revalidatePath("/organizer/program");
    return {
      status: "success",
      message: "Draft program berhasil dibuat.",
      programId: result.programId,
    };
  } catch (error) {
    console.error("[organizer/program/baru] Gagal membuat program", error);
    return { status: "error", message: "Terjadi kesalahan saat menyimpan program." };
  }
}

export async function updateProgramAction(
  _prev: OrganizerProgramActionState,
  formData: FormData,
): Promise<OrganizerProgramActionState> {
  const [user, hdrs] = await Promise.all([requireUser(), headers()]);
  const organizer = await resolveVerifiedOrganizer(user.id);
  if (!organizer) {
    return { status: "error", message: "Akun organizer belum terverifikasi." };
  }

  const programId = String(formData.get("programId") ?? "").trim();
  const coverEntry = formData.get("cover");
  const coverFile =
    coverEntry instanceof File && coverEntry.size > 0
      ? {
          type: coverEntry.type,
          size: coverEntry.size,
          bytes: new Uint8Array(await coverEntry.arrayBuffer()),
        }
      : null;

  try {
    const result = await updateOrganizerProgram(
      organizer,
      programId,
      {
        title: formData.get("title"),
        categoryId: formData.get("categoryId"),
        summary: formData.get("summary"),
        description: formData.get("description"),
        targetAmount: formData.get("targetAmount"),
        startDate: formData.get("startDate"),
        endDate: formData.get("endDate") ?? undefined,
        supportingDocUrl: formData.get("supportingDocUrl") ?? undefined,
      },
      coverFile,
      { ip: extractClientIp(hdrs) },
    );

    if (!result.ok) {
      return {
        status: "error",
        message: result.message,
        fieldErrors: result.fieldErrors,
      };
    }

    revalidatePath("/organizer");
    revalidatePath("/organizer/program");
    revalidatePath(`/organizer/program/${programId}`);
    revalidatePath(`/organizer/program/${programId}/edit`);
    return { status: "success", message: "Perubahan program berhasil disimpan." };
  } catch (error) {
    console.error("[organizer/program/edit] Gagal memperbarui program", error);
    return { status: "error", message: "Terjadi kesalahan saat memperbarui program." };
  }
}

export async function submitProgramAction(
  _prev: OrganizerProgramActionState,
  formData: FormData,
): Promise<OrganizerProgramActionState> {
  const [user, hdrs] = await Promise.all([requireUser(), headers()]);
  const organizer = await resolveVerifiedOrganizer(user.id);
  if (!organizer) {
    return { status: "error", message: "Akun organizer belum terverifikasi." };
  }

  const programId = String(formData.get("programId") ?? "").trim();
  const result = await submitProgramForReview(organizer, programId, {
    ip: extractClientIp(hdrs),
  });

  if (!result.ok) {
    return {
      status: "error",
      message: result.errors ? result.errors.join(" ") : result.message,
    };
  }

  revalidatePath("/organizer");
  revalidatePath("/organizer/program");
  revalidatePath(`/organizer/program/${programId}`);
  return {
    status: "success",
    message: "Program berhasil diajukan untuk ditinjau admin.",
  };
}

export async function reopenProgramAction(
  _prev: OrganizerProgramActionState,
  formData: FormData,
): Promise<OrganizerProgramActionState> {
  const [user, hdrs] = await Promise.all([requireUser(), headers()]);
  const organizer = await resolveVerifiedOrganizer(user.id);
  if (!organizer) {
    return { status: "error", message: "Akun organizer belum terverifikasi." };
  }

  const programId = String(formData.get("programId") ?? "").trim();
  const result = await reopenRejectedProgram(organizer, programId, {
    ip: extractClientIp(hdrs),
  });

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidatePath("/organizer/program");
  revalidatePath(`/organizer/program/${programId}`);
  return {
    status: "success",
    message: "Program dikembalikan ke Draft dan siap diperbaiki.",
  };
}

export async function createProgramUpdateAction(
  _prev: OrganizerProgramActionState,
  formData: FormData,
): Promise<OrganizerProgramActionState> {
  const [user, hdrs] = await Promise.all([requireUser(), headers()]);
  const organizer = await resolveVerifiedOrganizer(user.id);
  if (!organizer) {
    return { status: "error", message: "Akun organizer belum terverifikasi." };
  }

  const programId = String(formData.get("programId") ?? "").trim();
  const entries = formData.getAll("images");
  const images = [];
  for (const entry of entries) {
    if (entry instanceof File && entry.size > 0) {
      images.push({
        type: entry.type,
        size: entry.size,
        bytes: new Uint8Array(await entry.arrayBuffer()),
      });
    }
  }

  try {
    const result = await createProgramUpdate(
      organizer,
      programId,
      {
        title: formData.get("title"),
        content: formData.get("content"),
      },
      images,
      { ip: extractClientIp(hdrs) },
    );

    if (!result.ok) {
      return {
        status: "error",
        message: result.message,
        fieldErrors: result.fieldErrors,
      };
    }

    revalidatePath(`/organizer/program/${programId}/kabar`);
    revalidatePath(`/organizer/program/${programId}`);
    return { status: "success", message: "Kabar terbaru berhasil dipublikasikan." };
  } catch (error) {
    console.error("[organizer/kabar] Gagal membuat kabar", error);
    return { status: "error", message: "Terjadi kesalahan saat menerbitkan kabar." };
  }
}

export async function editProgramUpdateAction(
  _prev: OrganizerProgramActionState,
  formData: FormData,
): Promise<OrganizerProgramActionState> {
  const [user, hdrs] = await Promise.all([requireUser(), headers()]);
  const organizer = await resolveVerifiedOrganizer(user.id);
  if (!organizer) {
    return { status: "error", message: "Akun organizer belum terverifikasi." };
  }

  const programId = String(formData.get("programId") ?? "").trim();
  const updateId = String(formData.get("updateId") ?? "").trim();
  const result = await updateProgramUpdate(
    organizer,
    updateId,
    {
      title: formData.get("title"),
      content: formData.get("content"),
    },
    { ip: extractClientIp(hdrs) },
  );

  if (!result.ok) {
    return {
      status: "error",
      message: result.message,
      fieldErrors: result.fieldErrors,
    };
  }

  revalidatePath(`/organizer/program/${programId}/kabar`);
  return { status: "success", message: "Kabar berhasil diperbarui." };
}

export async function deleteProgramUpdateAction(
  _prev: OrganizerProgramActionState,
  formData: FormData,
): Promise<OrganizerProgramActionState> {
  const [user, hdrs] = await Promise.all([requireUser(), headers()]);
  const organizer = await resolveVerifiedOrganizer(user.id);
  if (!organizer) {
    return { status: "error", message: "Akun organizer belum terverifikasi." };
  }

  const programId = String(formData.get("programId") ?? "").trim();
  const updateId = String(formData.get("updateId") ?? "").trim();
  const result = await deleteProgramUpdate(organizer, updateId, {
    ip: extractClientIp(hdrs),
  });

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidatePath(`/organizer/program/${programId}/kabar`);
  return { status: "success", message: "Kabar berhasil dihapus." };
}
