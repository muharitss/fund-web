import {
  AIKnowledgeCategory,
  AIKnowledgeStatus,
  type PrismaClient,
} from "@prisma/client";

export interface DemoAIKnowledgeSpec {
  id: string;
  title: string;
  content: string;
  category: AIKnowledgeCategory;
  sourceReference: string | null;
  status: AIKnowledgeStatus;
  isDemo: boolean;
}

export interface DemoAIFaqSpec {
  id: string;
  question: string;
  answer: string;
  category: AIKnowledgeCategory;
  sourceReference: string | null;
  status: AIKnowledgeStatus;
  sortOrder: number;
  isDemo: boolean;
}

export const DEMO_AI_KNOWLEDGE: DemoAIKnowledgeSpec[] = [
  {
    id: "demo_aikb_01",
    title: "Cara Berdonasi Tanpa Login (Guest Donation)",
    content:
      "Pengguna dapat langsung memilih program aktif di halaman Beranda atau Program, menekan tombol Donasi Sekarang, mengisi nominal serta nama dan kontak (email atau WhatsApp), lalu menyelesaikan pembayaran lewat Midtrans Snap tanpa harus masuk akun.",
    category: AIKnowledgeCategory.DONASI,
    sourceReference: "Panduan Fitur Aplikasi Fund & Zakat",
    status: AIKnowledgeStatus.PUBLISHED,
    isDemo: true,
  },
  {
    id: "demo_aikb_02",
    title: "Metode Pembayaran Melalui Midtrans",
    content:
      "Pembayaran donasi dan zakat diproses melalui Midtrans Snap yang mendukung transfer bank/Virtual Account, dompet digital/QRIS, dan metode lain yang aktif pada akun merchant Midtrans.",
    category: AIKnowledgeCategory.PEMBAYARAN,
    sourceReference: "Dokumentasi Integrasi Pembayaran Aplikasi",
    status: AIKnowledgeStatus.PUBLISHED,
    isDemo: true,
  },
  {
    id: "demo_aikb_03",
    title: "Arti Status Transaksi Donasi dan Zakat",
    content:
      "Status Menunggu (PENDING) berarti pembayaran belum selesai atau menunggu konfirmasi. Status Berhasil (PAID) berarti pembayaran terverifikasi. Status Gagal (FAILED), Kedaluwarsa (EXPIRED), atau Dibatalkan (CANCELLED) berarti transaksi tidak dilanjutkan dan tidak menambah total dana program.",
    category: AIKnowledgeCategory.PEMBAYARAN,
    sourceReference: "Panduan Status Transaksi Aplikasi",
    status: AIKnowledgeStatus.PUBLISHED,
    isDemo: true,
  },
  {
    id: "demo_aikb_04",
    title: "Mengapa Status Donasi Masih Menunggu",
    content:
      "Jika pembayaran baru saja dilakukan tetapi status masih Menunggu, tunggu beberapa saat hingga notifikasi webhook Midtrans diterima server, atau gunakan tombol periksa status di halaman status transaksi.",
    category: AIKnowledgeCategory.PEMBAYARAN,
    sourceReference: "Panduan Status Transaksi Aplikasi",
    status: AIKnowledgeStatus.PUBLISHED,
    isDemo: true,
  },
  {
    id: "demo_aikb_05",
    title: "Cara Melihat Riwayat Donasi dan Zakat",
    content:
      "Pengguna yang masuk ke akun dapat membuka menu Akun lalu Riwayat untuk melihat daftar transaksi donasi dan zakat beserta filter status. Bagi donatur tamu tanpa akun, simpan tautan atau nomor order transaksi untuk memantau statusnya.",
    category: AIKnowledgeCategory.APLIKASI,
    sourceReference: "Panduan Menu Akun Aplikasi",
    status: AIKnowledgeStatus.PUBLISHED,
    isDemo: true,
  },
  {
    id: "demo_aikb_06",
    title: "Cara Menggunakan Kalkulator Zakat",
    content:
      "Buka menu Hitung Zakat dari Beranda atau drawer navigasi, pilih jenis zakat (Penghasilan, Maal, atau Fitrah), lalu masukkan data nominal sesuai kolom yang tersedia. Sistem menghitung kewajiban menggunakan konfigurasi nisab dan tarif yang ditetapkan admin.",
    category: AIKnowledgeCategory.APLIKASI,
    sourceReference: "Panduan Kalkulator Zakat Aplikasi",
    status: AIKnowledgeStatus.PUBLISHED,
    isDemo: true,
  },
  {
    id: "demo_aikb_07",
    title: "Pemisahan Pencatatan Dana Zakat dan Donasi",
    content:
      "Di sistem Fund & Zakat, transaksi zakat dicatat di buku besar dana Zakat secara terpisah dari donasi program umum dan tidak digabungkan ke target pengumpulan program donasi biasa.",
    category: AIKnowledgeCategory.ZAKAT,
    sourceReference: "Kebijakan Pencatatan Keuangan Aplikasi",
    status: AIKnowledgeStatus.PUBLISHED,
    isDemo: true,
  },
  {
    id: "demo_aikb_08",
    title: "Alur Verifikasi Organizer dan Pengajuan Program",
    content:
      "Calon pengelola program melengkapi profil organizer dan mengunggah dokumen pendukung yang bersifat privat. Setelah admin menyetujui verifikasi organizer, pengelola dapat membuat program draft dan mengajukannya untuk ditinjau sebelum terbit publik.",
    category: AIKnowledgeCategory.LEMBAGA,
    sourceReference: "Panduan Organizer Aplikasi",
    status: AIKnowledgeStatus.PUBLISHED,
    isDemo: true,
  },
  {
    id: "demo_aikb_09",
    title: "Cara Mengajukan Diri Menjadi Fundraiser",
    content:
      "Pengguna yang sudah masuk akun dapat membuka halaman Akun lalu Pengajuan Fundraiser, mengisi motivasi, dan mengirim pengajuan untuk ditinjau admin. Setelah disetujui, fundraiser memperoleh tautan referral unik per program (tanpa sistem komisi).",
    category: AIKnowledgeCategory.APLIKASI,
    sourceReference: "Panduan Fundraiser Aplikasi",
    status: AIKnowledgeStatus.PUBLISHED,
    isDemo: true,
  },
  {
    id: "demo_aikb_10",
    title: "Donasi Anonim, Moderasi Doa, dan Laporan Penyaluran",
    content:
      "Donatur dapat memilih tampil sebagai Hamba Allah agar nama aslinya disembunyikan di daftar publik. Doa donatur hanya tampil setelah pembayaran berhasil dan disetujui moderator admin. Laporan penyaluran yang sudah diterbitkan admin dapat dilihat pada tab Laporan di detail program.",
    category: AIKnowledgeCategory.DONASI,
    sourceReference: "Panduan Transparansi & Moderasi Aplikasi",
    status: AIKnowledgeStatus.PUBLISHED,
    isDemo: true,
  },
  // Entri keagamaan tanpa sumber resmi wajib berstatus DRAFT (tidak dipakai AI)
  {
    id: "demo_aikb_11",
    title: "[DRAFT] Pengertian Umum Zakat",
    content:
      "Perlu verifikasi sumber oleh lembaga. Ringkasan definisi zakat dan ketentuannya harus diisi dan diverifikasi oleh pihak berwenang lembaga sebelum dipublikasikan.",
    category: AIKnowledgeCategory.ZAKAT,
    sourceReference: null,
    status: AIKnowledgeStatus.DRAFT,
    isDemo: true,
  },
  {
    id: "demo_aikb_12",
    title: "[DRAFT] Pengertian Umum Sedekah dan Infak",
    content:
      "Perlu verifikasi sumber oleh lembaga. Penjelasan perbedaan istilah sedekah dan infak menunggu rujukan resmi lembaga.",
    category: AIKnowledgeCategory.SEDEKAH,
    sourceReference: null,
    status: AIKnowledgeStatus.DRAFT,
    isDemo: true,
  },
  {
    id: "demo_aikb_13",
    title: "[DRAFT] Pengertian Umum Wakaf",
    content:
      "Perlu verifikasi sumber oleh lembaga. Ketentuan umum wakaf dan pengelolaannya perlu ditinjau dan dilengkapi rujukan resmi lembaga.",
    category: AIKnowledgeCategory.WAKAF,
    sourceReference: null,
    status: AIKnowledgeStatus.DRAFT,
    isDemo: true,
  },
  {
    id: "demo_aikb_14",
    title: "[DRAFT] Syarat Umum Wajib Zakat Maal",
    content:
      "Perlu verifikasi sumber oleh lembaga. Penjelasan syarat nisab, kepemilikan penuh, dan haul wajib diisi berdasarkan rujukan resmi lembaga.",
    category: AIKnowledgeCategory.ZAKAT,
    sourceReference: null,
    status: AIKnowledgeStatus.DRAFT,
    isDemo: true,
  },
];

export const DEMO_AI_FAQS: DemoAIFaqSpec[] = [
  {
    id: "demo_aifaq_01",
    question: "Apakah bisa berdonasi tanpa login atau membuat akun?",
    answer:
      "Bisa. Anda cukup memilih program, mengisi form donasi dengan nama serta email atau nomor WhatsApp, lalu membayar melalui Midtrans Snap.",
    category: AIKnowledgeCategory.DONASI,
    sourceReference: "Panduan Fitur Aplikasi Fund & Zakat",
    status: AIKnowledgeStatus.PUBLISHED,
    sortOrder: 1,
    isDemo: true,
  },
  {
    id: "demo_aifaq_02",
    question: "Bagaimana cara menghubungi admin lembaga?",
    answer:
      "Anda dapat melihat informasi kontak resmi (email atau tautan WhatsApp bila tersedia) di halaman Tentang Kami atau melalui menu di halaman Akun.",
    category: AIKnowledgeCategory.LEMBAGA,
    sourceReference: "Panduan Kontak Layanan Aplikasi",
    status: AIKnowledgeStatus.PUBLISHED,
    sortOrder: 2,
    isDemo: true,
  },
  {
    id: "demo_aifaq_03",
    question: "Bagaimana laporan penyaluran dana dipublikasikan?",
    answer:
      "Setelah pencairan disetujui dan penyaluran dicatat, admin menerbitkan laporan penyaluran resmi pada halaman detail program di tab Laporan beserta periode dan total dana tersalurkan.",
    category: AIKnowledgeCategory.LEMBAGA,
    sourceReference: "Panduan Transparansi Penyaluran Aplikasi",
    status: AIKnowledgeStatus.PUBLISHED,
    sortOrder: 3,
    isDemo: true,
  },
  {
    id: "demo_aifaq_04",
    question: "[DRAFT] Kapan seseorang wajib menunaikan zakat penghasilan?",
    answer:
      "Perlu verifikasi sumber oleh lembaga sebelum dipublikasikan ke pengguna.",
    category: AIKnowledgeCategory.ZAKAT,
    sourceReference: null,
    status: AIKnowledgeStatus.DRAFT,
    sortOrder: 4,
    isDemo: true,
  },
];

export async function seedAIKnowledge(
  prisma: PrismaClient,
  adminId: string,
): Promise<void> {
  for (const item of DEMO_AI_KNOWLEDGE) {
    await prisma.aIKnowledgeBase.upsert({
      where: { id: item.id },
      update: {
        title: item.title,
        content: item.content,
        category: item.category,
        sourceReference: item.sourceReference,
        status: item.status,
        isDemo: item.isDemo,
        createdById: adminId,
      },
      create: {
        id: item.id,
        title: item.title,
        content: item.content,
        category: item.category,
        sourceReference: item.sourceReference,
        status: item.status,
        isDemo: item.isDemo,
        createdById: adminId,
      },
    });
  }

  for (const faq of DEMO_AI_FAQS) {
    await prisma.aIFAQ.upsert({
      where: { id: faq.id },
      update: {
        question: faq.question,
        answer: faq.answer,
        category: faq.category,
        sourceReference: faq.sourceReference,
        status: faq.status,
        sortOrder: faq.sortOrder,
        isDemo: faq.isDemo,
      },
      create: faq,
    });
  }
}
