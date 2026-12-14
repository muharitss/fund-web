import { ArticleStatus, type PrismaClient } from "@prisma/client";
import { sanitizeHtml } from "../../src/lib/utils/sanitize";
import { daysAgo, daysFromNow } from "./helpers";

export const DEMO_ARTICLE_CATEGORIES = [
  { slug: "edukasi-zakat", name: "Edukasi Zakat", sortOrder: 1 },
  { slug: "kisah-inspiratif", name: "Kisah Inspiratif", sortOrder: 2 },
  { slug: "laporan-program", name: "Laporan Program", sortOrder: 3 },
  { slug: "info-lembaga", name: "Info Lembaga", sortOrder: 4 },
  { slug: "panduan-aplikasi", name: "Panduan Aplikasi", sortOrder: 5 },
] as const;

export interface DemoArticleSpec {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImageUrl: string;
  categorySlug: string;
  status: ArticleStatus;
  isFeatured: boolean;
  authorName: string;
  publishedOffsetDays: number | null;
  sourceNote: string | null;
}

export const DEMO_ARTICLES: DemoArticleSpec[] = [
  {
    slug: "demo-panduan-berdonasi-dan-menunaikan-zakat-di-aplikasi",
    title: "[DEMO] Panduan Praktis Berdonasi dan Menunaikan Zakat di Aplikasi",
    excerpt:
      "Langkah singkat memilih program, mengisi nominal donasi tanpa wajib masuk akun, hingga memantau status transaksi.",
    content: `<h2>Langkah Mudah Berpartisipasi</h2>
<p>Artikel contoh ini merangkum alur praktis penggunaan platform bagi donatur maupun muzakki. Untuk ketentuan fikih secara rinci, silakan konsultasikan dengan amil atau rujukan resmi lembaga.</p>
<img src="https://res.cloudinary.com/muharits-cloud/image/upload/v1797259340/fund-zakat/articles/seed/donate.jpg" alt="Ilustrasi Panduan Aplikasi Demo" />
<h3>Ringkasan Alur Utama</h3>
<table>
  <thead>
    <tr><th>Fitur</th><th>Tanpa Login</th><th>Keterangan</th></tr>
  </thead>
  <tbody>
    <tr><td>Donasi Program</td><td>Ya</td><td>Pantau status lewat tautan order ID</td></tr>
    <tr><td>Kalkulator Zakat</td><td>Ya</td><td>Penghasilan, maal, dan fitrah</td></tr>
    <tr><td>Riwayat Tersimpan</td><td>Tidak</td><td>Masuk ke menu Akun untuk rekap</td></tr>
  </tbody>
</table>
<blockquote>Simpan nomor order transaksi untuk memeriksa pembaruan status pembayaran kapan saja.</blockquote>`,
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797259340/fund-zakat/articles/seed/donate.jpg",
    categorySlug: "panduan-aplikasi",
    status: ArticleStatus.PUBLISHED,
    isFeatured: true,
    authorName: "Tim Redaksi (Demo)",
    publishedOffsetDays: -3,
    sourceNote: "Konten panduan aplikasi internal (contoh demo).",
  },
  {
    slug: "demo-mengenal-pemisahan-pencatatan-zakat-dan-donasi",
    title: "[DEMO] Mengapa Pencatatan Dana Zakat dan Donasi Dipisahkan?",
    excerpt:
      "Penjelasan sistem pencatatan terpisah antara dana zakat dan infak/sedekah umum demi transparansi penyaluran.",
    content:
      "<p>Pada aplikasi ini, setiap transaksi zakat dicatat pada buku besar khusus kategori zakat dan tidak digabungkan ke total donasi program umum. Pengaturan parameter kalkulator diisi oleh pengelola lembaga, dan untuk pertanyaan fikih khusus pengguna dianjurkan berkonsultasi dengan amil.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797259335/fund-zakat/articles/seed/catat-uang.jpg",
    categorySlug: "edukasi-zakat",
    status: ArticleStatus.PUBLISHED,
    isFeatured: false,
    authorName: "Tim Redaksi (Demo)",
    publishedOffsetDays: -8,
    sourceNote: "Penjelasan mekanisme pencatatan sistem (contoh demo).",
  },
  {
    slug: "demo-cara-membaca-laporan-penyaluran-program",
    title: "[DEMO] Cara Membaca Laporan Penyaluran Program di Halaman Detail",
    excerpt:
      "Mengenal informasi periode penyaluran, total dana tersalurkan, dan ringkasan penerima manfaat pada tiap program.",
    content:
      "<p>Setiap program yang telah mengalami pencairan dan penyaluran akan menampilkan laporan penyaluran resmi dari admin pada tab Laporan di halaman detail program.</p><ul><li>Periksa rentang periode laporan</li><li>Cocokkan total tersalurkan dengan keterangan kegiatan</li></ul>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797259343/fund-zakat/articles/seed/laporan-keuangan.jpg",
    categorySlug: "laporan-program",
    status: ArticleStatus.PUBLISHED,
    isFeatured: false,
    authorName: "Raka Pradipta (Demo)",
    publishedOffsetDays: -14,
    sourceNote: null,
  },
  {
    slug: "demo-cerita-relawan-penggerak-rumah-baca-pesisir",
    title: "[DEMO] Cerita Relawan Fiktif Mengelola Rumah Baca Pesisir",
    excerpt:
      "Kisah inspiratif contoh tentang kerja sama warga dan relawan dalam menyediakan ruang belajar sore untuk anak-anak.",
    content:
      "<p><strong>Catatan:</strong> Ini adalah kisah inspiratif fiktif untuk demonstrasi tampilan halaman Kabar. Kerja sama sederhana antarwarga dapat membantu menghadirkan ruang baca yang nyaman bagi anak-anak sekitar.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797259344/fund-zakat/articles/seed/rak-buku.jpg",
    categorySlug: "kisah-inspiratif",
    status: ArticleStatus.PUBLISHED,
    isFeatured: false,
    authorName: "Nadia Kebaikan (Demo)",
    publishedOffsetDays: -20,
    sourceNote: null,
  },
  {
    slug: "demo-alur-verifikasi-organizer-dan-program-terbuka",
    title: "[DEMO] Mengenal Proses Verifikasi Organizer dan Program",
    excerpt:
      "Bagaimana pengelola program melewati pemeriksaan dokumen dan tinjauan admin sebelum program tampil ke publik.",
    content:
      "<p>Calon pengelola program melengkapi profil dan mengunggah dokumen pendukung secara privat. Setelah diverifikasi admin, barulah pengelola dapat mengajukan program untuk ditinjau sebelum diterbitkan.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797259338/fund-zakat/articles/seed/charity.jpg",
    categorySlug: "info-lembaga",
    status: ArticleStatus.PUBLISHED,
    isFeatured: false,
    authorName: "Tim Redaksi (Demo)",
    publishedOffsetDays: -28,
    sourceNote: null,
  },
  {
    slug: "demo-tips-menggunakan-kalkulator-zakat-penghasilan-dan-maal",
    title: "[DEMO] Tips Mengisi Kalkulator Zakat Penghasilan dan Maal",
    excerpt:
      "Panduan menyiapkan catatan penghasilan bulanan, aset simpanan, dan kewajiban jatuh tempo sebelum menghitung.",
    content:
      "<p>Sebelum mengisi kalkulator zakat, siapkan rincian penghasilan bersih atau daftar aset serta utang jatuh tempo. Parameter acuan pada kalkulator mengikuti konfigurasi aktif yang ditetapkan pengelola lembaga; untuk kepastian kondisi pribadi, konsultasikan dengan amil.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797259342/fund-zakat/articles/seed/kalkulator.jpg",
    categorySlug: "edukasi-zakat",
    status: ArticleStatus.PUBLISHED,
    isFeatured: false,
    authorName: "Tim Redaksi (Demo)",
    publishedOffsetDays: -36,
    sourceNote: "Panduan teknis penggunaan fitur kalkulator (contoh demo).",
  },
  {
    slug: "demo-manfaat-doa-donatur-dan-moderasi-konten",
    title: "[DEMO] Fitur Doa Donatur, Pilihan Anonim, dan Moderasi",
    excerpt:
      "Bagaimana pesan kebaikan dari donatur dikelola agar halaman program tetap aman, sopan, dan menjaga privasi.",
    content:
      "<p>Donatur dapat mencentang opsi tampil sebagai Hamba Allah agar nama aslinya tidak muncul di daftar publik. Doa yang dikirim juga melewati moderasi admin setelah pembayaran terkonfirmasi.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797259339/fund-zakat/articles/seed/doa.jpg",
    categorySlug: "panduan-aplikasi",
    status: ArticleStatus.PUBLISHED,
    isFeatured: false,
    authorName: "Tim Redaksi (Demo)",
    publishedOffsetDays: -45,
    sourceNote: null,
  },
  {
    slug: "demo-artikel-draft-ringkasan-kegiatan",
    title: "[DEMO DRAFT] Rancangan Ringkasan Kegiatan Triwulan",
    excerpt:
      "Artikel contoh berstatus DRAFT yang tidak boleh tampil di daftar publik.",
    content: "<p>Konten rancangan internal tim redaksi demo.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797259343/fund-zakat/articles/seed/laporan-keuangan.jpg",
    categorySlug: "info-lembaga",
    status: ArticleStatus.DRAFT,
    isFeatured: false,
    authorName: "Tim Redaksi (Demo)",
    publishedOffsetDays: null,
    sourceNote: null,
  },
  {
    slug: "demo-artikel-draft-evaluasi-fundraiser",
    title: "[DEMO DRAFT] Catatan Evaluasi Program Relawan Fundraiser",
    excerpt: "Artikel draft kedua untuk pengujian panel admin.",
    content: "<p>Draft evaluasi internal program relawan contoh.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797259338/fund-zakat/articles/seed/charity.jpg",
    categorySlug: "kisah-inspiratif",
    status: ArticleStatus.DRAFT,
    isFeatured: false,
    authorName: "Tim Redaksi (Demo)",
    publishedOffsetDays: null,
    sourceNote: null,
  },
  {
    slug: "demo-artikel-terjadwal-masa-depan",
    title: "[DEMO TERJADWAL] Pengumuman Agenda Penyaluran Bulan Depan",
    excerpt:
      "Artikel berstatus PUBLISHED dengan tanggal terbit di masa depan (tidak boleh tampil publik sebelum waktunya).",
    content:
      "<p>Artikel contoh terjadwal masa depan untuk memverifikasi filter jadwal publikasi di halaman Kabar.</p>",
    coverImageUrl:
      "https://res.cloudinary.com/muharits-cloud/image/upload/v1797259345/fund-zakat/articles/seed/zakat.webp",
    categorySlug: "laporan-program",
    status: ArticleStatus.PUBLISHED,
    isFeatured: false,
    authorName: "Tim Redaksi (Demo)",
    publishedOffsetDays: 14,
    sourceNote: null,
  },
];

export async function seedArticles(
  prisma: PrismaClient,
  anchor: Date,
): Promise<void> {
  const categoryIdBySlug: Record<string, string> = {};

  for (const cat of DEMO_ARTICLE_CATEGORIES) {
    const saved = await prisma.articleCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, sortOrder: cat.sortOrder },
      create: {
        slug: cat.slug,
        name: cat.name,
        sortOrder: cat.sortOrder,
      },
      select: { id: true, slug: true },
    });
    categoryIdBySlug[saved.slug] = saved.id;
  }

  for (const spec of DEMO_ARTICLES) {
    const categoryId = categoryIdBySlug[spec.categorySlug]!;
    const sanitizedContent = sanitizeHtml(spec.content);
    const publishedAt =
      spec.publishedOffsetDays === null
        ? null
        : spec.publishedOffsetDays <= 0
          ? daysAgo(anchor, Math.abs(spec.publishedOffsetDays))
          : daysFromNow(anchor, spec.publishedOffsetDays);

    await prisma.article.upsert({
      where: { slug: spec.slug },
      update: {
        title: spec.title,
        excerpt: spec.excerpt,
        content: sanitizedContent,
        coverImageUrl: spec.coverImageUrl,
        status: spec.status,
        isFeatured: spec.isFeatured,
        isArchived: false,
        sourceNote: spec.sourceNote,
        authorName: spec.authorName,
        categoryId,
        publishedAt,
      },
      create: {
        slug: spec.slug,
        title: spec.title,
        excerpt: spec.excerpt,
        content: sanitizedContent,
        coverImageUrl: spec.coverImageUrl,
        status: spec.status,
        isFeatured: spec.isFeatured,
        isArchived: false,
        sourceNote: spec.sourceNote,
        authorName: spec.authorName,
        categoryId,
        publishedAt,
      },
    });
  }
}
