import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { formatRupiah } from "@/lib/utils/format";
import type {
  FundCashflowSummary,
  PeriodicFinanceReportData,
} from "./get-periodic-finance-report";

function toAsciiSafe(value: string): string {
  return value.replace(/[^\x20-\xFF]/g, " ");
}

export async function renderFinanceReportPdf(
  report: PeriodicFinanceReportData,
  orgName = "Fund & Zakat",
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  let page = doc.addPage([595.28, 841.89]);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const emerald = rgb(0.02, 0.59, 0.41);
  const dark = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.39, 0.45, 0.55);
  const border = rgb(0.88, 0.91, 0.94);

  let y = 795;

  const ensureSpace = (needed: number) => {
    if (y - needed < 56) {
      page = doc.addPage([595.28, 841.89]);
      y = 795;
    }
  };

  page.drawText(toAsciiSafe(orgName), {
    x: 42,
    y,
    size: 14,
    font: fontBold,
    color: emerald,
  });
  y -= 18;

  page.drawText("Laporan Keuangan Periodik (Donasi & Zakat Terpisah)", {
    x: 42,
    y,
    size: 12,
    font: fontBold,
    color: dark,
  });
  y -= 15;

  page.drawText(
    toAsciiSafe(`Periode (Asia/Jakarta): ${report.dateFrom} s.d. ${report.dateTo}`),
    { x: 42, y, size: 9.5, font: fontRegular, color: muted },
  );
  y -= 22;

  const drawFundSection = (title: string, summary: FundCashflowSummary) => {
    ensureSpace(140);
    page.drawText(toAsciiSafe(title), {
      x: 42,
      y,
      size: 11,
      font: fontBold,
      color: emerald,
    });
    y -= 14;

    const rows: Array<[string, string]> = [
      ["Saldo Awal Sebelum Periode", formatRupiah(summary.openingBalance)],
      ["Total Masuk Periode", formatRupiah(summary.inflow)],
      [
        "Koreksi & Refund Periode (ADJUSTMENT / REFUND_OUT)",
        formatRupiah(summary.adjustmentsAndRefunds),
      ],
      ["Pencairan Keluar Periode (WITHDRAWAL_OUT)", formatRupiah(summary.outflow)],
      ["Mutasi Bersih Periode", formatRupiah(summary.netChange)],
      ["Saldo Akhir Periode (Internal Ledger)", formatRupiah(summary.closingBalance)],
    ];

    for (const [label, val] of rows) {
      page.drawText(toAsciiSafe(label), {
        x: 48,
        y,
        size: 9.5,
        font: fontRegular,
        color: dark,
      });
      page.drawText(toAsciiSafe(val), {
        x: 380,
        y,
        size: 9.5,
        font: fontBold,
        color: dark,
      });
      page.drawLine({
        start: { x: 42, y: y - 4 },
        end: { x: 553, y: y - 4 },
        thickness: 0.4,
        color: border,
      });
      y -= 16;
    }
    y -= 10;
  };

  drawFundSection("1. Arus Kas Dana Donasi Umum / Wakaf / Sedekah", report.donationCashflow);
  drawFundSection("2. Arus Kas Dana Zakat (Terpisah)", report.zakatCashflow);

  ensureSpace(60);
  page.drawText("3. Rekapitulasi per Program (Maks. 25 baris pertama di PDF)", {
    x: 42,
    y,
    size: 11,
    font: fontBold,
    color: emerald,
  });
  y -= 16;

  const recapSlice = report.programRecaps.slice(0, 25);
  if (recapSlice.length === 0) {
    page.drawText("Tidak ada program sesuai filter.", {
      x: 48,
      y,
      size: 9,
      font: fontRegular,
      color: muted,
    });
    y -= 16;
  } else {
    for (const row of recapSlice) {
      ensureSpace(34);
      const titleLine = `${row.programTitle.slice(0, 52)} (${row.categoryName})`;
      page.drawText(toAsciiSafe(titleLine), {
        x: 48,
        y,
        size: 9,
        font: fontBold,
        color: dark,
      });
      y -= 12;
      const metricsLine = `Masuk: ${formatRupiah(row.paidDonations)} | Cair: ${formatRupiah(row.withdrawalsPaid)} | Salur: ${formatRupiah(row.distributionsRecorded)} | Saldo Ledger: ${formatRupiah(row.internalBalance)}`;
      page.drawText(toAsciiSafe(metricsLine), {
        x: 48,
        y,
        size: 8,
        font: fontRegular,
        color: muted,
      });
      y -= 14;
    }
  }

  ensureSpace(32);
  page.drawText(
    "Catatan: Angka berasal dari FinancialLedger pencatatan internal (bukan mutasi rekening bank real-time).",
    { x: 42, y: Math.max(36, y - 8), size: 8, font: fontRegular, color: muted },
  );

  return doc.save();
}
