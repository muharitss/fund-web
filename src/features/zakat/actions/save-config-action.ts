"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { saveAndActivateZakatConfig } from "@/features/zakat/services/save-config";
import { getCurrentUser } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface SaveZakatConfigActionState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
}

export async function saveZakatConfigAction(
  _prev: SaveZakatConfigActionState,
  formData: FormData,
): Promise<SaveZakatConfigActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const ip = extractClientIp(hdrs);

  const rawPayload = {
    effectiveFrom: formData.get("effectiveFrom") ?? undefined,
    goldPricePerGram: formData.get("goldPricePerGram"),
    silverPricePerGram: formData.get("silverPricePerGram") || undefined,
    nisabGoldGrams: formData.get("nisabGoldGrams"),
    nisabSilverGrams: formData.get("nisabSilverGrams") || undefined,
    nisabIncomeMonthly: formData.get("nisabIncomeMonthly"),
    nisabMaal: formData.get("nisabMaal"),
    nisabAgricultureKg: formData.get("nisabAgricultureKg") || undefined,
    agricultureCommodityPricePerKg:
      formData.get("agricultureCommodityPricePerKg") || undefined,
    rateIncome: formData.get("rateIncome"),
    rateMaal: formData.get("rateMaal"),
    rateAgricultureRain: formData.get("rateAgricultureRain") || undefined,
    rateAgricultureIrrigated:
      formData.get("rateAgricultureIrrigated") || undefined,
    fitrahAmountPerPerson: formData.get("fitrahAmountPerPerson"),
    fitrahRiceKgPerPerson: formData.get("fitrahRiceKgPerPerson"),
    fidyahAmountPerDay: formData.get("fidyahAmountPerDay") || undefined,
    kafaratMealUnitAmount: formData.get("kafaratMealUnitAmount") || undefined,
    hijriYear: formData.get("hijriYear"),
    sourceNote: formData.get("sourceNote"),
  };

  try {
    const result = await saveAndActivateZakatConfig(rawPayload, { actor, ip });
    if (!result.ok) {
      return {
        status: "error",
        message: result.message,
        fieldErrors: result.fieldErrors,
      };
    }

    revalidatePath("/admin/zakat/konfigurasi");
    revalidatePath("/zakat");
    return {
      status: "success",
      message: "Konfigurasi nisab zakat berhasil disimpan dan diaktifkan.",
    };
  } catch (error) {
    console.error("[admin/zakat/konfigurasi] Gagal menyimpan konfigurasi", error);
    return {
      status: "error",
      message: "Terjadi kesalahan saat menyimpan konfigurasi nisab.",
    };
  }
}
