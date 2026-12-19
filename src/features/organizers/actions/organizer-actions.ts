"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { canApplyAsOrganizer } from "@/features/account/services/get-account-role-context";
import { upsertOrganizerProfile } from "@/features/organizers/services/organizer-profile";
import {
  approveOrganizer,
  rejectOrganizer,
  requestOrganizerDocumentRenewal,
  updateVerificationDocumentExpiry,
} from "@/features/organizers/services/review-organizer";
import { submitOrganizerVerification } from "@/features/organizers/services/submit-verification";
import { getCurrentUser, requireUser, UnauthorizedError } from "@/lib/auth/guards";
import {
  checkOrganizerProfileSaveRateLimit,
  checkOrganizerVerificationSubmitRateLimit,
  extractClientIp,
} from "@/lib/utils/rate-limit";

export interface OrganizerActionState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  warning?: string;
}

export async function saveOrganizerProfileAction(
  _prev: OrganizerActionState,
  formData: FormData,
): Promise<OrganizerActionState> {
  try {
    const [user, hdrs] = await Promise.all([requireUser(), headers()]);
    if (!canApplyAsOrganizer(user.role)) {
      return {
        status: "error",
        message: "Akun admin platform tidak dapat mendaftar sebagai organizer.",
      };
    }
    const ip = extractClientIp(hdrs);
    const rateLimit = await checkOrganizerProfileSaveRateLimit(user.id, ip);
    if (!rateLimit.allowed) {
      return {
        status: "error",
        message: `Terlalu banyak percobaan menyimpan profil. Coba lagi dalam ${rateLimit.retryAfterSeconds} detik.`,
      };
    }

    const result = await upsertOrganizerProfile(
      user.id,
      {
        type: formData.get("type"),
        name: formData.get("name"),
        description: formData.get("description"),
        phone: formData.get("phone"),
        address: formData.get("address"),
        websiteUrl: formData.get("websiteUrl") ?? undefined,
      },
      { ip },
    );

    if (!result.ok) {
      return {
        status: "error",
        message: result.message,
        fieldErrors: result.fieldErrors,
      };
    }

    revalidatePath("/organizer/profil");
    revalidatePath("/organizer");
    revalidatePath("/akun");
    return {
      status: "success",
      message: "Profil organizer berhasil disimpan.",
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return {
        status: "error",
        message: "Sesi login Anda telah berakhir. Silakan masuk kembali.",
      };
    }
    console.error("[organizer/profil] Gagal menyimpan profil", error);
    return {
      status: "error",
      message: "Terjadi kesalahan saat menyimpan profil organizer.",
    };
  }
}

export async function submitOrganizerVerificationAction(
  prev: OrganizerActionState,
): Promise<OrganizerActionState> {
  void prev;
  try {
    const [user, hdrs] = await Promise.all([requireUser(), headers()]);
    if (!canApplyAsOrganizer(user.role)) {
      return {
        status: "error",
        message:
          "Akun admin platform tidak dapat mengajukan verifikasi organizer.",
      };
    }
    const ip = extractClientIp(hdrs);
    const rateLimit = await checkOrganizerVerificationSubmitRateLimit(
      user.id,
      ip,
    );
    if (!rateLimit.allowed) {
      return {
        status: "error",
        message: `Terlalu banyak percobaan pengajuan verifikasi. Coba lagi dalam ${rateLimit.retryAfterSeconds} detik.`,
      };
    }

    const result = await submitOrganizerVerification(user.id, { ip });
    if (!result.ok) {
      return {
        status: "error",
        message: result.message,
      };
    }

    revalidatePath("/organizer/profil");
    revalidatePath("/organizer");
    revalidatePath("/akun");
    revalidatePath("/admin/organizer");
    return {
      status: "success",
      message: "Pengajuan verifikasi dikirim. Tim admin akan meninjau profil Anda.",
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return {
        status: "error",
        message: "Sesi login Anda telah berakhir. Silakan masuk kembali.",
      };
    }
    console.error("[organizer/profil] Gagal mengajukan verifikasi", error);
    return {
      status: "error",
      message: "Terjadi kesalahan saat mengajukan verifikasi.",
    };
  }
}

export async function approveOrganizerAction(
  _prev: OrganizerActionState,
  formData: FormData,
): Promise<OrganizerActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const organizerId = String(formData.get("organizerId") ?? "").trim();

  try {
    const result = await approveOrganizer(actor, organizerId, {
      ip: extractClientIp(hdrs),
    });

    if (!result.ok) {
      return { status: "error", message: result.message };
    }

    revalidatePath("/admin/organizer");
    revalidatePath(`/admin/organizer/${organizerId}`);
    revalidatePath("/akun");
    return {
      status: "success",
      message: "Organizer berhasil diverifikasi dan disetujui.",
    };
  } catch (error) {
    console.error("[admin/organizer] Gagal menyetujui organizer", error);
    return {
      status: "error",
      message: "Terjadi kesalahan saat menyetujui organizer.",
    };
  }
}

export async function rejectOrganizerAction(
  _prev: OrganizerActionState,
  formData: FormData,
): Promise<OrganizerActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const organizerId = String(formData.get("organizerId") ?? "").trim();
  const rejectionReason = formData.get("rejectionReason");

  try {
    const result = await rejectOrganizer(actor, organizerId, rejectionReason, {
      ip: extractClientIp(hdrs),
    });

    if (!result.ok) {
      return { status: "error", message: result.message };
    }

    revalidatePath("/admin/organizer");
    revalidatePath(`/admin/organizer/${organizerId}`);
    revalidatePath("/organizer/profil");
    revalidatePath("/akun");
    return {
      status: "success",
      message: "Status verifikasi organizer telah diperbarui menjadi Ditolak.",
      warning: result.warning,
    };
  } catch (error) {
    console.error("[admin/organizer] Gagal menolak organizer", error);
    return {
      status: "error",
      message: "Terjadi kesalahan saat menolak organizer.",
    };
  }
}

export async function updateDocumentExpiryAction(
  _prev: OrganizerActionState,
  formData: FormData,
): Promise<OrganizerActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const organizerId = String(formData.get("organizerId") ?? "").trim();
  const result = await updateVerificationDocumentExpiry(
    actor,
    {
      documentId: formData.get("documentId"),
      expiresAt: formData.get("expiresAt"),
    },
    { ip: extractClientIp(hdrs) },
  );

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidatePath("/admin/organizer");
  if (organizerId) revalidatePath(`/admin/organizer/${organizerId}`);
  revalidatePath("/organizer");
  revalidatePath("/organizer/profil");
  return {
    status: "success",
    message: "Masa berlaku dokumen berhasil diperbarui.",
  };
}

export async function requestDocumentRenewalAction(
  _prev: OrganizerActionState,
  formData: FormData,
): Promise<OrganizerActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const organizerId = String(formData.get("organizerId") ?? "").trim();
  const result = await requestOrganizerDocumentRenewal(
    actor,
    {
      organizerId,
      documentId: formData.get("documentId") ?? undefined,
      note: formData.get("note"),
    },
    { ip: extractClientIp(hdrs) },
  );

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  if (organizerId) revalidatePath(`/admin/organizer/${organizerId}`);
  return {
    status: "success",
    message: "Permintaan pembaruan dokumen dikirim ke notifikasi organizer.",
  };
}
