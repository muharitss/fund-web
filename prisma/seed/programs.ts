import {
  ProgramCategoryType,
  ProgramStatus,
  type PrismaClient,
} from "@prisma/client";
import { daysAgo, daysFromNow } from "./helpers";
import type { SeededUsersResult } from "./users";

export interface DemoProgramSpec {
  key: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  coverImageUrl: string;
  categoryType: ProgramCategoryType;
  organizerKey: "organizer1" | "organizer2" | "organizer3";
  targetAmount: string;
  status: ProgramStatus;
  isFeatured: boolean;
  startDaysAgo: number;
  endOffsetDays: number | null;
  publishedDaysAgo: number | null;
  rejectionReason?: string;
}

export const DEMO_PROGRAMS: DemoProgramSpec[] = [
  // AL_QURAN (4)
  {
    key: "alquran_1",
    slug: "demo-pengadaan-mushaf-belajar-wilayah-pesisir",
    title: "[DEMO] Pengadaan Mushaf Belajar untuk Rumah Baca Pesisir",
    summary:
      "Program contoh pengadaan mushaf belajar beserta rak penyimpanan untuk taman baca anak-anak di wilayah pesisir.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Program ini dibuat sebagai contoh fiktif untuk pengujian daftar dan detail program kategori Al-Qur'an.</p><p>Dana yang terhimpun pada skenario demo dialokasikan untuk pengadaan mushaf layak baca, meja lipat belajar, dan papan tulis bagi peserta didik pemula.</p><ul><li>Target pengadaan 400 eksemplar mushaf contoh</li><li>Distribusi bertahap ke 5 titik rumah baca fiktif</li><li>Laporan penyaluran diterbitkan berkala di tab laporan</li></ul>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255122/fund-zakat/programs/seed/mushaf-belajar.jpg",
    categoryType: ProgramCategoryType.AL_QURAN,
    organizerKey: "organizer1",
    targetAmount: "50000000.00",
    status: ProgramStatus.ACTIVE,
    isFeatured: true,
    startDaysAgo: 75,
    endOffsetDays: 25,
    publishedDaysAgo: 75,
  },
  {
    key: "alquran_2",
    slug: "demo-perlengkapan-iqra-dan-alat-tulis-santri",
    title: "[DEMO] Perlengkapan Belajar Mengaji dan Alat Tulis Santri Pemula",
    summary:
      "Program contoh penyediaan buku panduan membaca dasar, tas belajar, dan alat tulis untuk anak-anak di lingkungan belajar sore.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Deskripsi fiktif untuk mendukung tampilan detail program tanpa batas waktu.</p><p>Kegiatan belajar sore membutuhkan buku panduan yang rapi serta pencahayaan ruang yang memadai agar peserta didik dapat belajar dengan nyaman.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255127/fund-zakat/programs/seed/perlengkapan-santri-mengaji.jpg",
    categoryType: ProgramCategoryType.AL_QURAN,
    organizerKey: "organizer1",
    targetAmount: "20000000.00",
    status: ProgramStatus.ACTIVE,
    isFeatured: false,
    startDaysAgo: 50,
    endOffsetDays: null,
    publishedDaysAgo: 50,
  },
  {
    key: "alquran_3",
    slug: "demo-perpustakaan-mini-belajar-tahsin-selesai",
    title: "[DEMO] Perpustakaan Mini Belajar Tahsin (Selesai)",
    summary:
      "Contoh program kategori Al-Qur'an yang telah selesai dijalankan dan tidak menerima donasi aktif lagi.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Program contoh berstatus selesai untuk menguji filter status selesai dan penyembunyian tombol donasi aktif.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255122/fund-zakat/programs/seed/mushaf-belajar.jpg",
    categoryType: ProgramCategoryType.AL_QURAN,
    organizerKey: "organizer2",
    targetAmount: "15000000.00",
    status: ProgramStatus.COMPLETED,
    isFeatured: false,
    startDaysAgo: 88,
    endOffsetDays: -12,
    publishedDaysAgo: 88,
  },
  {
    key: "alquran_4",
    slug: "demo-pending-ruang-baca-quran-desa",
    title: "[DEMO] Pengajuan Ruang Baca Al-Qur'an (Menunggu Review)",
    summary:
      "Program contoh berstatus PENDING untuk menguji antrean moderasi dan verifikasi program oleh admin.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Program ini berstatus menunggu review admin dan tidak boleh tampil pada halaman publik.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255130/fund-zakat/programs/seed/ruang-kelas.jpg",
    categoryType: ProgramCategoryType.AL_QURAN,
    organizerKey: "organizer3",
    targetAmount: "25000000.00",
    status: ProgramStatus.PENDING,
    isFeatured: false,
    startDaysAgo: 5,
    endOffsetDays: 40,
    publishedDaysAgo: null,
  },

  // SEDEKAH (4)
  {
    key: "sedekah_1",
    slug: "demo-paket-pangan-keluarga-rentan",
    title: "[DEMO] Paket Pangan Pokok untuk Keluarga Rentan",
    summary:
      "Program contoh penyaluran paket bahan pangan pokok bulanan bagi keluarga berpenghasilan tidak tetap.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Program fiktif untuk pengujian fitur donasi, doa donatur, pencairan dana, dan laporan penyaluran.</p><p>Setiap paket bantuan dirancang berisi beras, minyak goreng, sumber protein kering, dan kebutuhan dapur dasar untuk meringankan beban harian keluarga penerima manfaat.</p><ul><li>Penyaluran terstruktur dan terdokumentasi</li><li>Laporan penggunaan dana dipublikasikan di halaman program</li></ul>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255116/fund-zakat/programs/seed/bahan-pangan-pokok.jpg",
    categoryType: ProgramCategoryType.SEDEKAH,
    organizerKey: "organizer1",
    targetAmount: "40000000.00",
    status: ProgramStatus.ACTIVE,
    isFeatured: true,
    startDaysAgo: 80,
    endOffsetDays: 14,
    publishedDaysAgo: 80,
  },
  {
    key: "sedekah_2",
    slug: "demo-dukungan-gizi-anak-usia-sekolah",
    title: "[DEMO] Dukungan Paket Gizi Anak Usia Sekolah Dasar",
    summary:
      "Program contoh penyediaan makanan tambahan bergizi dan perlengkapan kebersihan diri untuk anak usia sekolah.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Contoh program sedekah aktif dengan tenggat mendesak untuk menguji urutan program mendesak.</p><p>Bantuan dikemas secara higienis dan disalurkan bersama relawan lingkungan setempat.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255138/fund-zakat/programs/seed/sekolah-dasar.jpg",
    categoryType: ProgramCategoryType.SEDEKAH,
    organizerKey: "organizer2",
    targetAmount: "10000000.00",
    status: ProgramStatus.ACTIVE,
    isFeatured: false,
    startDaysAgo: 45,
    endOffsetDays: 5,
    publishedDaysAgo: 45,
  },
  {
    key: "sedekah_3",
    slug: "demo-layanan-sehat-keliling-warga-lansia",
    title: "[DEMO] Layanan Pemeriksaan Kesehatan Dasar Warga Lansia",
    summary:
      "Program contoh dukungan pemeriksaan tekanan darah, gula darah, dan vitamin untuk warga lanjut usia.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Contoh program sedekah tanpa tanggal berakhir (berkelanjutan) dengan panjang deskripsi memadai untuk pengujian UI detail program.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255119/fund-zakat/programs/seed/mufid-majnun-V6ijRFnqIPw-unsplash.jpg",
    categoryType: ProgramCategoryType.SEDEKAH,
    organizerKey: "organizer2",
    targetAmount: "35000000.00",
    status: ProgramStatus.ACTIVE,
    isFeatured: false,
    startDaysAgo: 30,
    endOffsetDays: null,
    publishedDaysAgo: 30,
  },
  {
    key: "sedekah_4",
    slug: "demo-ditolak-bantuan-tanpa-dokumen-lengkap",
    title: "[DEMO] Contoh Program Ditolak karena Dokumen Belum Lengkap",
    summary:
      "Program contoh berstatus REJECTED untuk menguji tampilan alasan penolakan di dashboard organizer.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Program fiktif ini sengaja berstatus ditolak oleh admin agar organizer dapat mencoba alur revisi menjadi draft.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255116/fund-zakat/programs/seed/bahan-pangan-pokok.jpg",
    categoryType: ProgramCategoryType.SEDEKAH,
    organizerKey: "organizer1",
    targetAmount: "12000000.00",
    status: ProgramStatus.REJECTED,
    isFeatured: false,
    startDaysAgo: 12,
    endOffsetDays: 30,
    publishedDaysAgo: null,
    rejectionReason:
      "Contoh alasan penolakan: rincian anggaran dan rencana penyaluran belum dilengkapi.",
  },

  // WAKAF (4)
  {
    key: "wakaf_1",
    slug: "demo-wakaf-sarana-air-bersih-komunitas",
    title: "[DEMO] Wakaf Sarana Air Bersih dan Tempat Wudhu Komunitas",
    summary:
      "Program contoh pembangunan sumur bor, tangki penampungan, dan kran wudhu bagi fasilitas umum desa contoh.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Contoh program wakaf infrastruktur air bersih berskala menengah-besar.</p><p>Pembangunan meliputi pengeboran titik air, instalasi pompa hemat daya, tangki penampungan, serta saluran drainase yang bersih dan ramah lingkungan.</p><ul><li>Manfaat jangka panjang bagi warga dan jamaah sekitar</li><li>Pemeliharaan dikelola oleh pengurus fasilitas setempat</li></ul>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255110/fund-zakat/programs/seed/air-wudhu.jpg",
    categoryType: ProgramCategoryType.WAKAF,
    organizerKey: "organizer2",
    targetAmount: "150000000.00",
    status: ProgramStatus.ACTIVE,
    isFeatured: true,
    startDaysAgo: 85,
    endOffsetDays: 60,
    publishedDaysAgo: 85,
  },
  {
    key: "wakaf_2",
    slug: "demo-wakaf-pembangunan-kelas-belajar-terpadu",
    title: "[DEMO] Wakaf Pembangunan Ruang Kelas Belajar Terpadu",
    summary:
      "Program contoh pembangunan dua ruang kelas permanen untuk kegiatan belajar anak dan pelatihan warga.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Contoh program wakaf bertarget besar (Rp 500 juta) untuk pengujian format angka besar dan persentase progres.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255130/fund-zakat/programs/seed/ruang-kelas.jpg",
    categoryType: ProgramCategoryType.WAKAF,
    organizerKey: "organizer1",
    targetAmount: "500000000.00",
    status: ProgramStatus.ACTIVE,
    isFeatured: false,
    startDaysAgo: 60,
    endOffsetDays: 120,
    publishedDaysAgo: 60,
  },
  {
    key: "wakaf_3",
    slug: "demo-wakaf-perbaikan-atap-balai-warga-selesai",
    title: "[DEMO] Wakaf Perbaikan Atap Balai Belajar Warga (Selesai)",
    summary:
      "Program contoh wakaf perbaikan atap dan ventilasi balai belajar yang telah rampung dikerjakan.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Program contoh berstatus COMPLETED yang memiliki riwayat pencairan dan laporan penyaluran terpublikasi.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255130/fund-zakat/programs/seed/ruang-kelas.jpg",
    categoryType: ProgramCategoryType.WAKAF,
    organizerKey: "organizer2",
    targetAmount: "25000000.00",
    status: ProgramStatus.COMPLETED,
    isFeatured: false,
    startDaysAgo: 89,
    endOffsetDays: -20,
    publishedDaysAgo: 89,
  },
  {
    key: "wakaf_4",
    slug: "demo-draft-wakaf-peralatan-keterampilan",
    title: "[DEMO] Draft Pengadaan Peralatan Keterampilan Kerja",
    summary:
      "Program contoh berstatus DRAFT milik organizer untuk pengujian penyuntingan sebelum diajukan.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Program draft internal yang belum diajukan ke admin dan tidak boleh tampil di halaman publik.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255150/fund-zakat/programs/seed/usaha-mikro.jpg",
    categoryType: ProgramCategoryType.WAKAF,
    organizerKey: "organizer3",
    targetAmount: "30000000.00",
    status: ProgramStatus.DRAFT,
    isFeatured: false,
    startDaysAgo: 2,
    endOffsetDays: 45,
    publishedDaysAgo: null,
  },

  // ZAKAT (4)
  {
    key: "zakat_1",
    slug: "demo-zakat-beasiswa-pendidikan-mustahik",
    title: "[DEMO] Program Zakat Bantuan Pendidikan Pelajar Mustahik",
    summary:
      "Program contoh penyaluran dana kategori zakat untuk perlengkapan sekolah dan biaya belajar pelajar dari keluarga prasejahtera.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Program kategori ZAKAT dengan pencatatan ledger terpisah (<code>fundType = ZAKAT</code>) sesuai aturan pemisahan dana.</p><p>Penyaluran difokuskan pada penerima manfaat yang termasuk golongan berhak menerima zakat sesuai verifikasi tim program lembaga contoh.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255118/fund-zakat/programs/seed/bantuan-pendidikan.jpg",
    categoryType: ProgramCategoryType.ZAKAT,
    organizerKey: "organizer1",
    targetAmount: "80000000.00",
    status: ProgramStatus.ACTIVE,
    isFeatured: true,
    startDaysAgo: 70,
    endOffsetDays: 35,
    publishedDaysAgo: 70,
  },
  {
    key: "zakat_2",
    slug: "demo-zakat-modal-usaha-mikro-keluarga",
    title: "[DEMO] Program Zakat Pemberdayaan Usaha Mikro Keluarga",
    summary:
      "Program contoh pendampingan dan dukungan alat usaha kecil bagi kepala keluarga mustahik.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Contoh program kategori ZAKAT untuk pemberdayaan ekonomi produktif secara bertahap dan terukur.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255150/fund-zakat/programs/seed/usaha-mikro.jpg",
    categoryType: ProgramCategoryType.ZAKAT,
    organizerKey: "organizer2",
    targetAmount: "60000000.00",
    status: ProgramStatus.ACTIVE,
    isFeatured: false,
    startDaysAgo: 40,
    endOffsetDays: 20,
    publishedDaysAgo: 40,
  },
  {
    key: "zakat_3",
    slug: "demo-zakat-dukungan-kebutuhan-pokok-lansia",
    title: "[DEMO] Program Zakat Dukungan Kebutuhan Pokok Lansia Tunggal",
    summary:
      "Program contoh bantuan rutin kebutuhan pokok bagi lansia kurang mampu yang hidup sendiri.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Program contoh kategori ZAKAT tanpa batas waktu akhir untuk pengujian daftar program aktif.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255153/fund-zakat/programs/seed/zakat.jpg",
    categoryType: ProgramCategoryType.ZAKAT,
    organizerKey: "organizer1",
    targetAmount: "45000000.00",
    status: ProgramStatus.ACTIVE,
    isFeatured: false,
    startDaysAgo: 25,
    endOffsetDays: null,
    publishedDaysAgo: 25,
  },
  {
    key: "zakat_4",
    slug: "demo-suspended-program-zakat-contoh",
    title: "[DEMO] Contoh Program Zakat Ditangguhkan Sementara",
    summary:
      "Program contoh berstatus SUSPENDED untuk menguji bahwa program ditangguhkan tidak muncul di situs publik.",
    description:
      "<p><strong>Data Contoh (Demo):</strong> Program fiktif berstatus SUSPENDED untuk pengujian filter visibilitas publik.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797255153/fund-zakat/programs/seed/zakat.jpg",
    categoryType: ProgramCategoryType.ZAKAT,
    organizerKey: "organizer2",
    targetAmount: "20000000.00",
    status: ProgramStatus.SUSPENDED,
    isFeatured: false,
    startDaysAgo: 55,
    endOffsetDays: 10,
    publishedDaysAgo: 55,
  },
];

export interface SeededProgramRef {
  id: string;
  key: string;
  slug: string;
  title: string;
  categoryType: ProgramCategoryType;
  organizerId: string;
  status: ProgramStatus;
  startDate: Date;
}

export async function seedPrograms(
  prisma: PrismaClient,
  anchor: Date,
  categoryIds: Record<ProgramCategoryType, string>,
  users: SeededUsersResult,
): Promise<Record<string, SeededProgramRef>> {
  const result: Record<string, SeededProgramRef> = {};

  for (const spec of DEMO_PROGRAMS) {
    const organizerId = users.organizersByKey[spec.organizerKey]!.id;
    const startDate = daysAgo(anchor, spec.startDaysAgo);
    const endDate =
      spec.endOffsetDays === null
        ? null
        : spec.endOffsetDays >= 0
          ? daysFromNow(anchor, spec.endOffsetDays)
          : daysAgo(anchor, Math.abs(spec.endOffsetDays));
    const publishedAt =
      spec.publishedDaysAgo === null
        ? null
        : daysAgo(anchor, spec.publishedDaysAgo);

    const saved = await prisma.program.upsert({
      where: { slug: spec.slug },
      update: {
        title: spec.title,
        summary: spec.summary,
        description: spec.description,
        coverImageUrl: spec.coverImageUrl,
        targetAmount: spec.targetAmount,
        status: spec.status,
        isFeatured: spec.isFeatured,
        startDate,
        endDate,
        categoryId: categoryIds[spec.categoryType],
        organizerId,
        rejectionReason: spec.rejectionReason ?? null,
        publishedAt,
      },
      create: {
        slug: spec.slug,
        title: spec.title,
        summary: spec.summary,
        description: spec.description,
        coverImageUrl: spec.coverImageUrl,
        targetAmount: spec.targetAmount,
        collectedAmount: "0.00",
        donorCount: 0,
        status: spec.status,
        isFeatured: spec.isFeatured,
        startDate,
        endDate,
        categoryId: categoryIds[spec.categoryType],
        organizerId,
        rejectionReason: spec.rejectionReason ?? null,
        publishedAt,
      },
      select: { id: true, slug: true, title: true, status: true, startDate: true },
    });

    result[spec.key] = {
      id: saved.id,
      key: spec.key,
      slug: saved.slug,
      title: saved.title,
      categoryType: spec.categoryType,
      organizerId,
      status: saved.status,
      startDate: saved.startDate,
    };
  }

  return result;
}
