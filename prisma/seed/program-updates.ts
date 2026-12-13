import { ProgramStatus, type PrismaClient } from "@prisma/client";
import type { SeededProgramRef } from "./programs";

export interface DemoProgramUpdateSpec {
  id: string;
  programKey: string;
  title: string;
  content: string;
  withPhoto: boolean;
  daysAfterStart: number;
}

export const DEMO_PROGRAM_UPDATES: DemoProgramUpdateSpec[] = [
  {
    id: "demo_pupdate_01",
    programKey: "alquran_1",
    title: "[DEMO] Pemetaan Lokasi Rumah Baca Penerima Mushaf",
    content:
      "<p>Tim relawan contoh telah mendata 5 rumah baca pesisir yang membutuhkan tambahan mushaf belajar dan rak buku.</p>",
    withPhoto: true,
    daysAfterStart: 10,
  },
  {
    id: "demo_pupdate_02",
    programKey: "alquran_1",
    title: "[DEMO] Pengadaan Tahap Pertama 150 Mushaf Contoh",
    content:
      "<p>Sebanyak 150 mushaf contoh telah selesai diperiksa kelayakan cetaknya dan dikemas untuk distribusi awal.</p>",
    withPhoto: true,
    daysAfterStart: 30,
  },
  {
    id: "demo_pupdate_03",
    programKey: "alquran_1",
    title: "[DEMO] Penyaluran Gelombang Pertama ke Tiga Rumah Baca",
    content:
      "<p>Distribusi gelombang pertama telah diterima pengelola rumah baca contoh bersama relawan setempat.</p>",
    withPhoto: false,
    daysAfterStart: 50,
  },
  {
    id: "demo_pupdate_04",
    programKey: "alquran_2",
    title: "[DEMO] Pengadaan Paket Buku Panduan Membaca Dasar",
    content:
      "<p>Paket alat tulis dan buku panduan belajar awal sedang dipersiapkan untuk kelas sore anak-anak.</p>",
    withPhoto: true,
    daysAfterStart: 15,
  },
  {
    id: "demo_pupdate_05",
    programKey: "alquran_3",
    title: "[DEMO] Peresmian Rak Baca dan Penutupan Program",
    content:
      "<p>Seluruh perlengkapan perpustakaan mini contoh telah terpasang dan program dinyatakan selesai.</p>",
    withPhoto: true,
    daysAfterStart: 40,
  },
  {
    id: "demo_pupdate_06",
    programKey: "sedekah_1",
    title: "[DEMO] Pengemasan Paket Pangan Pokok Tahap 1",
    content:
      "<p>Relawan telah menyiapkan paket sembako contoh untuk dibagikan kepada keluarga rentan terdata.</p>",
    withPhoto: true,
    daysAfterStart: 12,
  },
  {
    id: "demo_pupdate_07",
    programKey: "sedekah_1",
    title: "[DEMO] Penyaluran Paket Pangan Tahap 2 Berjalan Lancar",
    content:
      "<p>Distribusi tahap kedua menjangkau keluarga lansia dan pekerja harian di wilayah sasaran contoh.</p>",
    withPhoto: false,
    daysAfterStart: 42,
  },
  {
    id: "demo_pupdate_08",
    programKey: "sedekah_2",
    title: "[DEMO] Distribusi Awal Paket Gizi Anak Sekolah",
    content:
      "<p>Paket makanan tambahan sehat contoh telah dibagikan pada kegiatan belajar akhir pekan.</p>",
    withPhoto: true,
    daysAfterStart: 18,
  },
  {
    id: "demo_pupdate_09",
    programKey: "wakaf_1",
    title: "[DEMO] Survei Titik Sumber Air dan Persiapan Material",
    content:
      "<p>Pengukuran lokasi pengeboran dan penataan area tempat wudhu komunitas telah selesai disepakati warga.</p>",
    withPhoto: true,
    daysAfterStart: 14,
  },
  {
    id: "demo_pupdate_10",
    programKey: "wakaf_1",
    title: "[DEMO] Pengeboran Sumber Air dan Pemasangan Pompa",
    content:
      "<p>Tahap pengeboran sumur dan uji aliran air bersih telah berhasil dilakukan oleh tim teknis contoh.</p>",
    withPhoto: true,
    daysAfterStart: 45,
  },
  {
    id: "demo_pupdate_11",
    programKey: "wakaf_2",
    title: "[DEMO] Penyiapan Lahan dan Pondasi Ruang Kelas",
    content:
      "<p>Pekerjaan dasar pondasi ruang belajar terpadu mulai dilaksanakan sesuai jadwal.</p>",
    withPhoto: false,
    daysAfterStart: 20,
  },
  {
    id: "demo_pupdate_12",
    programKey: "wakaf_3",
    title: "[DEMO] Pemasangan Rangka Atap dan Penyerahan Balai Belajar",
    content:
      "<p>Perbaikan atap balai belajar warga contoh telah selesai 100% dan dapat digunakan kembali.</p>",
    withPhoto: true,
    daysAfterStart: 45,
  },
  {
    id: "demo_pupdate_13",
    programKey: "zakat_1",
    title: "[DEMO] Penyaluran Perlengkapan Sekolah Pelajar Mustahik",
    content:
      "<p>Bantuan perlengkapan belajar dan dukungan biaya pendidikan tahap awal telah diserahkan kepada peserta terpilih.</p>",
    withPhoto: true,
    daysAfterStart: 22,
  },
  {
    id: "demo_pupdate_14",
    programKey: "zakat_2",
    title: "[DEMO] Pendampingan Peralatan Usaha Mikro Keluarga",
    content:
      "<p>Penyerahan alat usaha kecil contoh disertai pencatatan kas sederhana bagi penerima manfaat.</p>",
    withPhoto: false,
    daysAfterStart: 16,
  },
];

export async function seedProgramUpdates(
  prisma: PrismaClient,
  anchor: Date,
  programs: Record<string, SeededProgramRef>,
): Promise<void> {
  for (const spec of DEMO_PROGRAM_UPDATES) {
    const program = programs[spec.programKey]!;
    if (
      program.status !== ProgramStatus.ACTIVE &&
      program.status !== ProgramStatus.COMPLETED
    ) {
      throw new Error(
        `Update ${spec.id} menargetkan program non-publik ${spec.programKey}.`,
      );
    }

    const rawDate = new Date(
      program.startDate.getTime() + spec.daysAfterStart * 86_400_000,
    );
    const publishedAt =
      rawDate.getTime() > anchor.getTime()
        ? new Date(anchor.getTime() - 3_600_000)
        : rawDate;

    const imageUrl = spec.withPhoto ? "/images/seed/update-photo.svg" : null;
    const imageUrls = spec.withPhoto ? ["/images/seed/update-photo.svg"] : [];

    await prisma.programUpdate.upsert({
      where: { id: spec.id },
      update: {
        programId: program.id,
        title: spec.title,
        content: spec.content,
        imageUrl,
        imageUrls,
        isHidden: false,
        publishedAt,
      },
      create: {
        id: spec.id,
        programId: program.id,
        title: spec.title,
        content: spec.content,
        imageUrl,
        imageUrls,
        isHidden: false,
        publishedAt,
      },
    });
  }
}
