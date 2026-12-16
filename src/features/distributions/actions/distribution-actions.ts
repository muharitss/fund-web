"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createDistribution } from "@/features/distributions/services/create-distribution";
import {
  createDistributionReport,
  updateDraftDistributionReport,
} from "@/features/distributions/services/create-report";
import { publishDistributionReport } from "@/features/distributions/services/publish-report";
import { getCurrentUser } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface DistributionActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

function revalidateDistributionPaths(reportId?: string) {
  revalidatePath("/admin/penyaluran");
  revalidatePath("/admin/zakat");
  revalidatePath("/transparansi");
  revalidatePath("/program");
  if (reportId) {
    revalidatePath(`/admin/penyaluran/${reportId}`);
  }
}

export async function createDistributionAction(
  _prev: DistributionActionState,
  formData: FormData,
): Promise<DistributionActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await createDistribution(
    actor,
    {
      programId: formData.get("programId"),
      withdrawalId: formData.get("withdrawalId") ?? undefined,
      amount: formData.get("amount"),
      distributedAt: formData.get("distributedAt"),
      recipientDescription: formData.get("recipientDescription"),
      description: formData.get("description"),
      fundType: formData.get("fundType") || "DONATION",
      zakatAsnaf: formData.get("zakatAsnaf") || null,
      beneficiaryCount: formData.get("beneficiaryCount") || null,
      isDemo: formData.get("isDemo") === "on",
    },
    { ip: extractClientIp(hdrs) },
  );

  if (!res.ok) {
    return { status: "error", message: res.message };
  }
  revalidateDistributionPaths();
  return { status: "success", message: "Catatan penyaluran dana berhasil disimpan." };
}

export async function createDistributionReportAction(
  _prev: DistributionActionState,
  formData: FormData,
): Promise<DistributionActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const distributionIds = formData
    .getAll("distributionIds")
    .map((v) => String(v).trim())
    .filter(Boolean);

  const reportId = String(formData.get("reportId") ?? "").trim();
  const payload = {
    programId: formData.get("programId"),
    title: formData.get("title"),
    summary: formData.get("summary"),
    periodStart: formData.get("periodStart"),
    periodEnd: formData.get("periodEnd"),
    distributionIds,
    revisionOfId: formData.get("revisionOfId") ?? undefined,
    revisionNote: formData.get("revisionNote") ?? undefined,
    isDemo: formData.get("isDemo") === "on",
  };

  if (reportId) {
    const res = await updateDraftDistributionReport(actor, reportId, payload, {
      ip: extractClientIp(hdrs),
    });
    if (!res.ok) return { status: "error", message: res.message };
    revalidateDistributionPaths(reportId);
    return { status: "success", message: "Draft laporan penyaluran berhasil diperbarui." };
  }

  const res = await createDistributionReport(actor, payload, {
    ip: extractClientIp(hdrs),
  });
  if (!res.ok) return { status: "error", message: res.message };
  revalidateDistributionPaths(res.reportId);
  return { status: "success", message: "Draft laporan penyaluran berhasil dibuat." };
}

export async function publishDistributionReportAction(
  reportId: string,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await publishDistributionReport(actor, reportId, {
    ip: extractClientIp(hdrs),
  });
  if (!res.ok) return { ok: false, message: res.message };
  revalidateDistributionPaths(reportId);
  return { ok: true, message: "Laporan penyaluran berhasil dipublikasikan." };
}
