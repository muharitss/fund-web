import { NextResponse, type NextRequest } from "next/server";
import { processUnsubscribeToken } from "@/features/notifications/services/unsubscribe-token";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token")?.trim() ?? "";
  if (!token) {
    return new NextResponse(
      "Tautan berhenti berlangganan tidak lengkap.",
      { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } },
    );
  }

  const result = await processUnsubscribeToken(token);
  if (!result.ok) {
    return new NextResponse(result.message, {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return new NextResponse(
    "Anda telah berhasil berhenti berlangganan email kabar program. Anda tetap akan menerima bukti transaksi donasi/zakat jika berdonasi kembali.",
    {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
}
