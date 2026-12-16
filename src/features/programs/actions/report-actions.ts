"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { reviewProgramReport } from "@/features/programs/services/program-abuse-report";
import { requireAdminPermission } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface ReviewReportActionState {
  status: "idle" | "done" | "error";
  message?: string;
}

export async function reviewProgramReportAction(
  _prevState: ReviewReportActionState,
  formData: FormData,
): Promise<ReviewReportActionState> {
  const admin = await requireAdminPermission("VERIFIER_MANAGE");
  const ip = extractClientIp(await headers());

  const result = await reviewProgramReport(
    {
      reportId: formData.get("reportId"),
      status: formData.get("status"),
      adminNote: formData.get("adminNote"),
      suspendProgram: formData.get("suspendProgram") === "true",
    },
    { adminId: admin.id, ip },
  );

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidatePath("/admin/aduan");
  revalidatePath("/admin/program");
  revalidatePath("/program");
  return { status: "done", message: "Status aduan program diperbarui." };
}
