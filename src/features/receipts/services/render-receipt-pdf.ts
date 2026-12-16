import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import type { ReceiptDocumentData } from "./build-receipt-data";

function toAsciiSafe(value: string): string {
  // Font standar PDF (Helvetica/WinAnsi) tidak mendukung karakter di luar Latin-1.
  return value.replace(/[^\x20-\xFF]/g, " ");
}

function wrapText(text: string, maxChars: number): string[] {
  const words = toAsciiSafe(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : ["-"];
}

export async function renderReceiptPdf(
  data: ReceiptDocumentData,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]); // A4
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const emerald = rgb(0.02, 0.59, 0.41);
  const dark = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.39, 0.45, 0.55);
  const border = rgb(0.88, 0.91, 0.94);
  const softBg = rgb(0.95, 0.99, 0.97);

  // Header band
  page.drawRectangle({
    x: 42,
    y: 720,
    width: 511,
    height: 80,
    color: softBg,
    borderColor: emerald,
    borderWidth: 1,
  });

  page.drawText(toAsciiSafe(data.org.name), {
    x: 58,
    y: 774,
    size: 16,
    font: fontBold,
    color: emerald,
  });

  page.drawText(toAsciiSafe(data.documentTitle), {
    x: 58,
    y: 752,
    size: 12,
    font: fontBold,
    color: dark,
  });

  page.drawText(
    toAsciiSafe(
      `No. Dokumen: ${data.documentNumber}${data.isDemo ? "  [DEMO]" : ""}`,
    ),
    {
      x: 58,
      y: 734,
      size: 9.5,
      font: fontRegular,
      color: muted,
    },
  );

  let y = 692;
  if (data.org.address) {
    for (const line of wrapText(data.org.address, 82)) {
      page.drawText(line, { x: 42, y, size: 9, font: fontRegular, color: muted });
      y -= 13;
    }
  }
  if (data.org.legalItems.length > 0) {
    const legalLine = data.org.legalItems
      .map((item) => `${item.label}: ${item.number}`)
      .join(" | ");
    for (const line of wrapText(legalLine, 82)) {
      page.drawText(line, { x: 42, y, size: 8.5, font: fontRegular, color: muted });
      y -= 12;
    }
  }

  y -= 12;

  // Amount highlight box
  page.drawRectangle({
    x: 42,
    y: y - 54,
    width: 511,
    height: 60,
    color: softBg,
    borderColor: border,
    borderWidth: 1,
  });

  page.drawText(
    data.kind === "ZAKAT"
      ? "NOMINAL ZAKAT DITERIMA"
      : data.isWakaf
        ? "NOMINAL KONTRIBUSI WAKAF"
        : "NOMINAL DONASI DITERIMA",
    {
      x: 58,
      y: y - 16,
      size: 9,
      font: fontBold,
      color: muted,
    },
  );

  page.drawText(toAsciiSafe(data.formattedAmount), {
    x: 58,
    y: y - 40,
    size: 20,
    font: fontBold,
    color: emerald,
  });

  page.drawText("STATUS: LUNAS (PAID)", {
    x: 410,
    y: y - 34,
    size: 10,
    font: fontBold,
    color: emerald,
  });

  y -= 82;

  const rows: Array<[string, string]> = [
    ["Order ID", data.orderId],
    [
      data.kind === "ZAKAT"
        ? "Nama Muzakki"
        : data.isWakaf
          ? "Nama Wakif"
          : "Nama Donatur",
      data.isAnonymous
        ? `${data.payerName} (Tampil Anonim di Publik)`
        : data.payerName,
    ],
    ...(data.onBehalfOf ? [["Atas Nama", data.onBehalfOf] as [string, string]] : []),
    [
      data.kind === "ZAKAT" ? "Jenis Zakat" : "Program Tujuan",
      data.fundLabel,
    ],
    [
      "Jenis Dana",
      data.kind === "ZAKAT"
        ? "Dana Zakat (Terpisah)"
        : data.isWakaf
          ? "Dana Wakaf Digital Lembaga"
          : "Dana Donasi / Sedekah / Wakaf",
    ],
    ["Metode Pembayaran", data.paymentType],
    ["Waktu Pembayaran", data.formattedPaidAt],
  ];

  for (const [label, rawValue] of rows) {
    const lines = wrapText(rawValue, 52);
    page.drawText(toAsciiSafe(label), {
      x: 42,
      y,
      size: 10,
      font: fontRegular,
      color: muted,
    });
    lines.forEach((line, idx) => {
      page.drawText(line, {
        x: 210,
        y: y - idx * 14,
        size: 10,
        font: fontBold,
        color: dark,
      });
    });
    const rowHeight = Math.max(22, lines.length * 14 + 8);
    page.drawLine({
      start: { x: 42, y: y - rowHeight + 10 },
      end: { x: 553, y: y - rowHeight + 10 },
      thickness: 0.5,
      color: border,
    });
    y -= rowHeight;
  }

  if (data.isWakaf && data.wakafPledgeText) {
    const pledgeLines = wrapText(data.wakafPledgeText, 80);
    const boxHeight = Math.max(54, pledgeLines.length * 13 + 34);
    page.drawRectangle({
      x: 42,
      y: y - boxHeight,
      width: 511,
      height: boxHeight,
      color: softBg,
      borderColor: emerald,
      borderWidth: 0.75,
    });
    page.drawText(
      toAsciiSafe(
        data.formattedWakafAcceptedAt
          ? `IKRAR NIAT WAKAF (Disetujui: ${data.formattedWakafAcceptedAt})`
          : "IKRAR NIAT WAKAF",
      ),
      {
        x: 54,
        y: y - 16,
        size: 8.5,
        font: fontBold,
        color: emerald,
      },
    );
    pledgeLines.forEach((line, idx) => {
      page.drawText(line, {
        x: 54,
        y: y - 32 - idx * 13,
        size: 9,
        font: fontRegular,
        color: dark,
      });
    });
    y -= boxHeight + 16;
  }

  // QR Verification Box
  const qrBuffer = await QRCode.toBuffer(data.verificationUrl, {
    type: "png",
    width: 140,
    margin: 1,
  });
  const qrImage = await doc.embedPng(qrBuffer);

  const qrY = Math.max(96, Math.min(y - 110, y - 100));
  page.drawImage(qrImage, {
    x: 42,
    y: qrY,
    width: 96,
    height: 96,
  });

  page.drawText("Verifikasi Keaslian Dokumen", {
    x: 154,
    y: qrY + 74,
    size: 10.5,
    font: fontBold,
    color: dark,
  });
  page.drawText(
    "Pindai QR code atau buka tautan di bawah untuk memverifikasi status pembayaran resmi:",
    {
      x: 154,
      y: qrY + 56,
      size: 8.5,
      font: fontRegular,
      color: muted,
    },
  );
  for (const [idx, line] of wrapText(data.verificationUrl, 66).entries()) {
    page.drawText(line, {
      x: 154,
      y: qrY + 40 - idx * 12,
      size: 8.5,
      font: fontRegular,
      color: emerald,
    });
  }

  page.drawText(
    toAsciiSafe(
      data.kind === "ZAKAT"
        ? "Catatan: Bukti Setor Zakat ini diterbitkan otomatis oleh sistem berdasarkan transaksi PAID terverifikasi."
        : data.isWakaf
          ? "Catatan: Sertifikat ini merupakan bukti kontribusi wakaf digital lembaga atas transaksi PAID, bukan Akta Ikrar Wakaf (AIW) resmi KUA/BWI."
          : "Catatan: Kwitansi ini diterbitkan otomatis oleh sistem berdasarkan transaksi PAID terverifikasi.",
    ),
    {
      x: 42,
      y: 52,
      size: 8,
      font: fontRegular,
      color: muted,
    },
  );

  return doc.save();
}
