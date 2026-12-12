"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { updateSiteSettings } from "@/features/settings/services/update-site-settings";
import { getCurrentUser } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface SiteSettingsActionResult {
  ok: boolean;
  message: string;
}

export async function saveSiteSettingsAction(
  input: unknown,
): Promise<SiteSettingsActionResult> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await updateSiteSettings(actor, input, {
    ip: extractClientIp(hdrs),
    onUpdated: () => {
      try {
        revalidateTag("site-settings");
      } catch {
        // Abaikan di luar konteks request Next.js penuh.
      }
      revalidatePath("/");
      revalidatePath("/tentang");
      revalidatePath("/admin/pengaturan");
    },
  });

  if (!res.ok) return { ok: false, message: res.message };
  return {
    ok: true,
    message: "Pengaturan situs berhasil disimpan dan dipublikasikan.",
  };
}
