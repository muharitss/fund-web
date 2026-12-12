import { NextResponse } from "next/server";
import { createSnapForDonation } from "@/features/payments/services/create-snap";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 },
    );
  }

  try {
    const result = await createSnapForDonation(body);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.message },
        { status: result.statusCode },
      );
    }

    return NextResponse.json({ snapToken: result.snapToken }, { status: 200 });
  } catch (error) {
    console.error("[payments/snap] Gagal membuat token Snap", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyiapkan pembayaran." },
      { status: 500 },
    );
  }
}
