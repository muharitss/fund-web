import {
  ArticleStatus,
  PrayerStatus,
  PrismaClient,
  ProgramCategoryType,
  ProgramStatus,
} from "@prisma/client";

/** Seed minimal khusus development (data demo, diganti seed lengkap di phase-9). */
async function main() {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_PROD_SEED !== "true"
  ) {
    console.error(
      "Seed dev minimal ditolak pada NODE_ENV=production tanpa ALLOW_PROD_SEED=true.",
    );
    process.exit(1);
  }

  const prisma = new PrismaClient();
  const now = new Date();
  const daysFromNow = (days: number) =>
    new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const daysAgo = (days: number) =>
    new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

  try {
    const categories = await Promise.all([
      prisma.programCategory.upsert({
        where: { slug: "al-quran" },
        update: { name: "Al-Qur'an", type: ProgramCategoryType.AL_QURAN, sortOrder: 1 },
        create: {
          slug: "al-quran",
          name: "Al-Qur'an",
          type: ProgramCategoryType.AL_QURAN,
          sortOrder: 1,
        },
      }),
      prisma.programCategory.upsert({
        where: { slug: "sedekah" },
        update: { name: "Sedekah", type: ProgramCategoryType.SEDEKAH, sortOrder: 2 },
        create: {
          slug: "sedekah",
          name: "Sedekah",
          type: ProgramCategoryType.SEDEKAH,
          sortOrder: 2,
        },
      }),
      prisma.programCategory.upsert({
        where: { slug: "wakaf" },
        update: { name: "Wakaf", type: ProgramCategoryType.WAKAF, sortOrder: 3 },
        create: {
          slug: "wakaf",
          name: "Wakaf",
          type: ProgramCategoryType.WAKAF,
          sortOrder: 3,
        },
      }),
      prisma.programCategory.upsert({
        where: { slug: "zakat" },
        update: { name: "Zakat", type: ProgramCategoryType.ZAKAT, sortOrder: 4 },
        create: {
          slug: "zakat",
          name: "Zakat",
          type: ProgramCategoryType.ZAKAT,
          sortOrder: 4,
        },
      }),
    ]);

    const categoryMap = new Map(categories.map((c) => [c.type, c.id]));

    const demoPrograms = [
      {
        slug: "demo-mushaf-pelosok-nusantara",
        title: "[Demo] Wakaf Mushaf Al-Qur'an untuk Pelosok Nusantara",
        summary: "Penyaluran mushaf Al-Qur'an layak baca bagi santri dan majelis taklim di daerah terpencil.",
        description:
          "<p>Data demo untuk pengujian tampilan program. Dana digunakan untuk pengadaan dan distribusi mushaf Al-Qur'an standar Rasm Utsmani ke berbagai TPQ di daerah pelosok.</p><ul><li>Target distribusi 500 mushaf</li><li>Laporan penyaluran berkala</li></ul>",
        coverImageUrl: "/images/placeholder-cover.svg",
        targetAmount: "50000000.00",
        collectedAmount: "28500000.00",
        donorCount: 42,
        status: ProgramStatus.ACTIVE,
        isFeatured: true,
        startDate: daysAgo(14),
        endDate: daysFromNow(30),
        categoryId: categoryMap.get(ProgramCategoryType.AL_QURAN)!,
        publishedAt: daysAgo(14),
      },
      {
        slug: "demo-sedekah-pangan-yatim",
        title: "[Demo] Sedekah Paket Pangan Keluarga & Anak Yatim",
        summary: "Bantuan paket sembako bulanan untuk keluarga prasejahtera dan anak yatim binaan.",
        description:
          "<p>Data demo program sedekah pangan. Setiap paket berisi beras, minyak goreng, telur, dan kebutuhan pokok lainnya.</p>",
        coverImageUrl: "/images/placeholder-cover.svg",
        targetAmount: "30000000.00",
        collectedAmount: "19250000.00",
        donorCount: 31,
        status: ProgramStatus.ACTIVE,
        isFeatured: true,
        startDate: daysAgo(10),
        endDate: daysFromNow(18),
        categoryId: categoryMap.get(ProgramCategoryType.SEDEKAH)!,
        publishedAt: daysAgo(10),
      },
      {
        slug: "demo-wakaf-sumur-air-bersih",
        title: "[Demo] Wakaf Sumur Air Bersih Desa Kekeringan",
        summary: "Pembangunan sumber air bersih dan tempat wudhu layak bagi warga desa rawan kekeringan.",
        description:
          "<p>Data demo wakaf produktif fasilitas air bersih agar warga dan jamaah masjid mendapatkan pasokan air sepanjang tahun.</p>",
        coverImageUrl: "/images/placeholder-cover.svg",
        targetAmount: "75000000.00",
        collectedAmount: "41000000.00",
        donorCount: 55,
        status: ProgramStatus.ACTIVE,
        isFeatured: true,
        startDate: daysAgo(8),
        endDate: daysFromNow(45),
        categoryId: categoryMap.get(ProgramCategoryType.WAKAF)!,
        publishedAt: daysAgo(8),
      },
      {
        slug: "demo-beasiswa-tahfidz-zakat",
        title: "[Demo] Program Zakat Pendidikan Santri Dhuafa",
        summary: "Penyaluran dana zakat untuk biaya pendidikan dan pembinaan santri dari keluarga mustahik.",
        description:
          "<p>Data demo program kategori zakat yang disalurkan kepada asnaf fakir, miskin, dan fi sabilillah secara terstruktur.</p>",
        coverImageUrl: "/images/placeholder-cover.svg",
        targetAmount: "40000000.00",
        collectedAmount: "16000000.00",
        donorCount: 19,
        status: ProgramStatus.ACTIVE,
        isFeatured: false,
        startDate: daysAgo(5),
        endDate: daysFromNow(25),
        categoryId: categoryMap.get(ProgramCategoryType.ZAKAT)!,
        publishedAt: daysAgo(5),
      },
      {
        slug: "demo-sedekah-buka-puasa-sunnah",
        title: "[Demo] Sedekah Hidangan Buka Puasa Senin Kamis",
        summary: "Berbagi hidangan berbuka puasa sehat bagi santri penghafal Al-Qur'an.",
        description:
          "<p>Data demo program sedekah rutin tanpa batas waktu untuk mendukung aktivitas belajar santri.</p>",
        coverImageUrl: "/images/placeholder-cover.svg",
        targetAmount: "20000000.00",
        collectedAmount: "9500000.00",
        donorCount: 14,
        status: ProgramStatus.ACTIVE,
        isFeatured: false,
        startDate: daysAgo(3),
        endDate: null,
        categoryId: categoryMap.get(ProgramCategoryType.SEDEKAH)!,
        publishedAt: daysAgo(3),
      },
      {
        slug: "demo-renovasi-mushola-selesai",
        title: "[Demo] Renovasi Atap Mushola Kampung (Selesai)",
        summary: "Program perbaikan atap dan karpet mushola yang telah rampung dilaksanakan.",
        description:
          "<p>Data demo program berstatus selesai untuk pengujian filter dan halaman detail tanpa CTA donasi aktif.</p>",
        coverImageUrl: "/images/placeholder-cover.svg",
        targetAmount: "25000000.00",
        collectedAmount: "25000000.00",
        donorCount: 38,
        status: ProgramStatus.COMPLETED,
        isFeatured: false,
        startDate: daysAgo(60),
        endDate: daysAgo(15),
        categoryId: categoryMap.get(ProgramCategoryType.WAKAF)!,
        publishedAt: daysAgo(60),
      },
      {
        slug: "demo-draft-internal-program",
        title: "[Demo Draft] Program Internal Belum Dipublikasikan",
        summary: "Tidak boleh tampil pada halaman publik.",
        description: "<p>Draft internal untuk verifikasi filter status publik.</p>",
        coverImageUrl: "/images/placeholder-cover.svg",
        targetAmount: "10000000.00",
        collectedAmount: "0.00",
        donorCount: 0,
        status: ProgramStatus.DRAFT,
        isFeatured: false,
        startDate: daysAgo(1),
        endDate: daysFromNow(10),
        categoryId: categoryMap.get(ProgramCategoryType.SEDEKAH)!,
        publishedAt: null,
      },
    ];

    const savedPrograms = [];
    for (const item of demoPrograms) {
      const saved = await prisma.program.upsert({
        where: { slug: item.slug },
        update: item,
        create: item,
      });
      savedPrograms.push(saved);
    }

    const firstActive = savedPrograms[0];
    if (firstActive) {
      const existingUpdates = await prisma.programUpdate.count({
        where: { programId: firstActive.id },
      });
      if (existingUpdates === 0) {
        await prisma.programUpdate.createMany({
          data: [
            {
              programId: firstActive.id,
              title: "[Demo] Tahap Pertama Pengadaan 150 Mushaf",
              content:
                "<p>Alhamdulillah tahap awal pengadaan 150 mushaf telah selesai dikemas dan siap dikirim ke lokasi mitra.</p>",
              publishedAt: daysAgo(4),
            },
            {
              programId: firstActive.id,
              title: "[Demo] Pemetaan Lokasi TPQ Penerima Manfaat",
              content:
                "<p>Tim relawan telah memverifikasi 6 TPQ prioritas yang membutuhkan mushaf baru.</p>",
              publishedAt: daysAgo(9),
            },
          ],
        });
      }

      const existingPrayers = await prisma.donationPrayer.count({
        where: { programId: firstActive.id },
      });
      if (existingPrayers === 0) {
        await prisma.donationPrayer.createMany({
          data: [
            {
              programId: firstActive.id,
              displayName: "Ahmad Fauzi",
              isAnonymous: false,
              message:
                "Semoga menjadi amal jariyah dan melahirkan generasi cinta Al-Qur'an.",
              status: PrayerStatus.APPROVED,
            },
            {
              programId: firstActive.id,
              displayName: "Siti Rahma",
              isAnonymous: true,
              message:
                "Semoga Allah mudahkan urusan seluruh donatur dan panitia penyaluran.",
              status: PrayerStatus.APPROVED,
            },
            {
              programId: firstActive.id,
              displayName: "Donatur Pending",
              isAnonymous: false,
              message: "Doa yang belum dimoderasi (tidak boleh tampil publik).",
              status: PrayerStatus.PENDING,
            },
          ],
        });
      }
    }

    const articleCategories = await Promise.all([
      prisma.articleCategory.upsert({
        where: { slug: "edukasi-zakat" },
        update: { name: "Edukasi Zakat" },
        create: { slug: "edukasi-zakat", name: "Edukasi Zakat" },
      }),
      prisma.articleCategory.upsert({
        where: { slug: "kabar-penyaluran" },
        update: { name: "Kabar Penyaluran" },
        create: { slug: "kabar-penyaluran", name: "Kabar Penyaluran" },
      }),
      prisma.articleCategory.upsert({
        where: { slug: "inspirasi-sedekah" },
        update: { name: "Inspirasi Sedekah" },
        create: { slug: "inspirasi-sedekah", name: "Inspirasi Sedekah" },
      }),
      prisma.articleCategory.upsert({
        where: { slug: "wakaf-produktif" },
        update: { name: "Wakaf Produktif" },
        create: { slug: "wakaf-produktif", name: "Wakaf Produktif" },
      }),
      prisma.articleCategory.upsert({
        where: { slug: "kegiatan-lembaga" },
        update: { name: "Kegiatan Lembaga" },
        create: { slug: "kegiatan-lembaga", name: "Kegiatan Lembaga" },
      }),
    ]);

    const demoArticles = [
      {
        slug: "demo-memahami-perbedaan-zakat-dan-sedekah",
        title: "[Demo] Memahami Perbedaan Zakat, Infak, dan Sedekah",
        excerpt:
          "Panduan ringkas mengenai ketentuan dasar zakat wajib dan keutamaan sedekah dalam keseharian.",
        content:
          "<h2>Mengapa Pencatatan Zakat dan Donasi Dipisah?</h2><p>Artikel demo ini menjelaskan secara singkat pentingnya memisahkan dana zakat yang memiliki ketentuan asnaf dengan dana infak maupun sedekah umum.</p><blockquote>Amanah penyaluran dimulai dari pencatatan yang tertib dan transparan.</blockquote>",
        coverImageUrl: "/images/placeholder-cover.svg",
        status: ArticleStatus.PUBLISHED,
        isFeatured: true,
        authorName: "Tim Edukasi Demo",
        categoryId: articleCategories[0].id,
        publishedAt: daysAgo(2),
      },
      {
        slug: "demo-laporan-penyaluran-mushaf-tahap-awal",
        title: "[Demo] Kabar Penyaluran Bantuan Pendidikan & Mushaf",
        excerpt:
          "Ringkasan penyaluran bantuan tahap awal ke beberapa titik mitra binaan di daerah.",
        content:
          "<p>Artikel demo ini berisi contoh laporan ringkas penyaluran program untuk kebutuhan pratinjau halaman Kabar.</p>",
        coverImageUrl: "/images/placeholder-cover.svg",
        status: ArticleStatus.PUBLISHED,
        isFeatured: false,
        authorName: "Tim Program Demo",
        categoryId: articleCategories[1].id,
        publishedAt: daysAgo(5),
      },
      {
        slug: "demo-keutamaan-wakaf-air-bersih",
        title: "[Demo] Wakaf Air Bersih sebagai Amal Jariyah Berkelanjutan",
        excerpt:
          "Manfaat jangka panjang fasilitas air bersih bagi ibadah dan kesehatan masyarakat.",
        content:
          "<p>Artikel demo seputar wakaf sarana air bersih untuk kebutuhan majelis dan warga sekitar.</p>",
        coverImageUrl: "/images/placeholder-cover.svg",
        status: ArticleStatus.PUBLISHED,
        isFeatured: false,
        authorName: "Redaksi Demo",
        categoryId: articleCategories[3].id,
        publishedAt: daysAgo(7),
      },
      {
        slug: "demo-artikel-draft-belum-terbit",
        title: "[Demo Draft] Artikel Belum Terbit",
        excerpt: "Draft artikel untuk memastikan filter publik aman.",
        content: "<p>Tidak boleh muncul di daftar publik.</p>",
        coverImageUrl: "/images/placeholder-cover.svg",
        status: ArticleStatus.DRAFT,
        isFeatured: false,
        authorName: "Admin Demo",
        categoryId: articleCategories[4].id,
        publishedAt: null,
      },
    ];

    for (const article of demoArticles) {
      await prisma.article.upsert({
        where: { slug: article.slug },
        update: article,
        create: article,
      });
    }

    const demoSettings: Array<{ key: string; value: object | string }> = [
      { key: "org.name", value: "Fund & Zakat (Demo)" },
      {
        key: "org.description",
        value:
          "Platform demo penghimpunan dan penyaluran donasi, sedekah, wakaf, serta zakat secara amanah dan transparan.",
      },
      {
        key: "org.address",
        value: "Jl. Contoh Filantropi No. 10, Jakarta Selatan (Alamat Demo)",
      },
      { key: "contact.whatsapp", value: "6281200000000" },
      { key: "contact.email", value: "halo@example.org" },
      {
        key: "legal.items",
        value: [
          {
            label: "Izin Operasional Lembaga (Contoh)",
            number: "DEMO-001/2026",
            isPlaceholder: true,
          },
        ],
      },
    ];

    for (const setting of demoSettings) {
      await prisma.siteSetting.upsert({
        where: { key: setting.key },
        update: { value: setting.value },
        create: { key: setting.key, value: setting.value },
      });
    }

    console.info("Seed dev minimal selesai (data demo Phase 2).");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Gagal menjalankan seed dev minimal:", error);
  process.exit(1);
});
