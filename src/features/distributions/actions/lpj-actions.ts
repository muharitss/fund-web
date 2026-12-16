"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import {
  approveOrganizerLpj,
  requestOrganizerLpjRevision,
  saveOrSubmitOrganizerLpj,
} from "@/features/distributions/services/organizer-lpj";
import { getCurrentUser } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface LpjActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

function revalidateLpjPaths() {
  revalidatePath("/organizer/pencairan");
  revalidatePath("/organizer");
  revalidatePath("/admin/penyaluran");
  revalidatePath("/transparansi");
  revalidatePath("/program");
}

export async function saveOrganizerLpjAction(
  _prev: LpjActionState,
  formData: FormData,
): Promise<LpjActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const evidenceEntries = formData.getAll("evidenceFiles");
  const evidenceFiles = [];
  for (const entry of evidenceEntries) {
    if (entry instanceof File && entry.size > 0) {
      evidenceFiles.push({
        type: entry.type,
        size: entry.size,
        bytes: new Uint8Array(await entry.arrayBuffer()),
      });
    }
  }

  const rawUrls = String(formData.get("evidenceUrlsText") ?? "")
    .split(/[\n,]/)
    .map((v) => v.trim())
    .filter(Boolean);

  const submitNow = formData.get("submitMode") !== "draft";

  try {
    const res = await saveOrSubmitOrganizerLpj(
      actor,
      {
        lpjId: formData.get("lpjId") ?? undefined,
        withdrawalId: formData.get("withdrawalId"),
        title: formData.get("title"),
        realizedAmount: formData.get("realizedAmount"),
        distributedAt: formData.get("distributedAt"),
        recipientDescription: formData.get("recipientDescription"),
        activitySummary: formData.get("activitySummary"),
        evidenceUrls: rawUrls,
        submitNow,
      },
      evidenceFiles,
      { ip: extractClientIp(hdrs) },
    );

    if (!res.ok) {
      return { status: "error", message: res.message };
    }

    revalidateLpjPaths();
    return {
      status: "success",
      message: submitNow
        ? "LPJ berhasil dikirim untuk direview admin."
        : "Draft LPJ berhasil disimpan.",
    };
  } catch (error) {
    console.error("[organizer/lpj] Gagal menyimpan LPJ", error);
    return {
      status: "error",
      message: "Terjadi kesalahan saat menyimpan LPJ.",
    };
  }
}

export async function approveOrganizerLpjAction(
  lpjId: string,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await approveOrganizerLpj(
    actor,
    { lpjId },
    { ip: extractClientIp(hdrs) },
  );
  if (!res.ok) {
    return { ok: false, message: res.message };
  }
  revalidateLpjPaths();
  return {
    ok: true,
    message: "LPJ disetujui dan langsung diterbitkan ke laporan penyaluran publik.",
  };
}

export async function requestLpjRevisionAction(
  _prev: LpjActionState,
  formData: FormData,
): Promise<LpjActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await requestOrganizerLpjRevision(
    actor,
    {
      lpjId: formData.get("lpjId"),
      revisionNote: formData.get("revisionNote"),
    },
    { ip: extractClientIp(hdrs) },
  );
  if (!res.ok) {
    return { status: "error", message: res.message };
  }
  revalidateLpjPaths();
  return {
    status: "success",
    message: "LPJ dikembalikan ke organizer untuk perbaikan.",
  };
}
