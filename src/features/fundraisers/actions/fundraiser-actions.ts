"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { canApplyAsFundraiser } from "@/features/account/services/get-account-role-context";
import { applyAsFundraiser } from "@/features/fundraisers/services/apply";
import {
  moderatePersonalCampaign,
  updatePersonalCampaign,
} from "@/features/fundraisers/services/personal-campaign";
import {
  approveFundraiserApplication,
  rejectFundraiserApplication,
} from "@/features/fundraisers/services/review-application";
import { getOrCreateProgramReferral } from "@/features/fundraisers/services/track-referral";
import { getCurrentUser } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

const SESSION_EXPIRED_MESSAGE =
  "Sesi Anda telah berakhir. Silakan masuk kembali.";

export interface FundraiserActionState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
}

export async function applyFundraiserAction(
  _prev: FundraiserActionState,
  formData: FormData,
): Promise<FundraiserActionState> {
  const [user, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  if (!user) {
    return { status: "error", message: SESSION_EXPIRED_MESSAGE };
  }
  if (!canApplyAsFundraiser(user.role)) {
    return {
      status: "error",
      message: "Akun admin platform tidak dapat mendaftar sebagai fundraiser.",
    };
  }
  const result = await applyAsFundraiser(
    user.id,
    {
      motivation: formData.get("motivation"),
      socialMediaUrl: formData.get("socialMediaUrl") ?? undefined,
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

  revalidatePath("/akun/fundraiser");
  revalidatePath("/admin/fundraiser");
  return {
    status: "success",
    message: "Pengajuan relawan fundraiser berhasil dikirim.",
  };
}

export async function createProgramReferralAction(
  _prev: FundraiserActionState,
  formData: FormData,
): Promise<FundraiserActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: SESSION_EXPIRED_MESSAGE };
  }
  const programId = String(formData.get("programId") ?? "").trim();
  const result = await getOrCreateProgramReferral(user.id, programId);

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidatePath("/akun/fundraiser");
  return {
    status: "success",
    message: "Tautan referral program berhasil disiapkan.",
  };
}

export async function approveFundraiserAction(
  _prev: FundraiserActionState,
  formData: FormData,
): Promise<FundraiserActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const applicationId = String(formData.get("applicationId") ?? "").trim();

  const result = await approveFundraiserApplication(actor, applicationId, {
    ip: extractClientIp(hdrs),
  });

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidatePath("/admin/fundraiser");
  revalidatePath("/akun/fundraiser");
  revalidatePath("/akun");
  return {
    status: "success",
    message: "Pengajuan fundraiser disetujui.",
  };
}

export async function rejectFundraiserAction(
  _prev: FundraiserActionState,
  formData: FormData,
): Promise<FundraiserActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const applicationId = String(formData.get("applicationId") ?? "").trim();
  const rejectionReason = formData.get("rejectionReason");

  const result = await rejectFundraiserApplication(
    actor,
    applicationId,
    rejectionReason,
    { ip: extractClientIp(hdrs) },
  );

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidatePath("/admin/fundraiser");
  revalidatePath("/akun/fundraiser");
  revalidatePath("/akun");
  return {
    status: "success",
    message: "Pengajuan fundraiser ditolak.",
  };
}

export async function updatePersonalCampaignAction(
  _prev: FundraiserActionState,
  formData: FormData,
): Promise<FundraiserActionState> {
  const [user, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  if (!user) {
    return { status: "error", message: SESSION_EXPIRED_MESSAGE };
  }
  const result = await updatePersonalCampaign(
    user.id,
    {
      referralId: formData.get("referralId"),
      customTitle: formData.get("customTitle") ?? "",
      personalStory: formData.get("personalStory") ?? "",
      personalTarget: formData.get("personalTarget") ?? "",
      isPublished: formData.get("isPublished") === "on",
    },
    { ip: extractClientIp(hdrs) },
  );

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidatePath("/akun/fundraiser");
  revalidatePath(`/program/${result.programSlug}/f/${result.code}`);
  return {
    status: "success",
    message: "Kampanye personal berhasil diperbarui.",
  };
}

export async function moderatePersonalCampaignAction(
  _prev: FundraiserActionState,
  formData: FormData,
): Promise<FundraiserActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const result = await moderatePersonalCampaign(
    actor,
    {
      referralId: formData.get("referralId"),
      isPublished: formData.get("isPublished") === "true",
      moderatedNote: formData.get("moderatedNote") ?? "",
    },
    { ip: extractClientIp(hdrs) },
  );

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidatePath("/admin/fundraiser");
  revalidatePath("/akun/fundraiser");
  revalidatePath(`/program/${result.programSlug}/f/${result.code}`);
  return {
    status: "success",
    message: "Status kampanye personal berhasil diperbarui.",
  };
}
