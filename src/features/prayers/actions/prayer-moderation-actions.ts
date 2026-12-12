"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { PrayerStatus } from "@prisma/client";
import { bulkModeratePrayers } from "@/features/prayers/services/bulk-moderate";
import { moderatePrayer } from "@/features/prayers/services/moderate-prayer";
import { getCurrentUser } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

function revalidatePrayerViews(programSlugs: string[]) {
  revalidatePath("/admin/doa");
  revalidatePath("/admin");
  revalidatePath("/");
  for (const slug of programSlugs) {
    revalidatePath(`/program/${slug}`);
  }
  try {
    revalidateTag("prayers");
  } catch {
    // Abaikan jika dipanggil di luar konteks request Next.js penuh.
  }
}

export async function moderatePrayerAction(input: {
  prayerId: string;
  nextStatus: PrayerStatus;
  reason?: string;
}): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await moderatePrayer(actor, input, { ip: extractClientIp(hdrs) });
  if (!res.ok) return { ok: false, message: res.message };
  revalidatePrayerViews([res.programSlug]);
  return { ok: true, message: "Status moderasi doa diperbarui." };
}

export async function bulkModeratePrayersAction(input: {
  prayerIds: string[];
  nextStatus: "APPROVED" | "REJECTED";
  reason?: string;
}): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await bulkModeratePrayers(actor, input, {
    ip: extractClientIp(hdrs),
  });
  if (!res.ok) return { ok: false, message: res.message };
  revalidatePrayerViews(res.programSlugs);
  return { ok: true, message: `${res.count} doa berhasil dimoderasi.` };
}
