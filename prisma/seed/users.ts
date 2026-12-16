import {
  AdminSubRole,
  OrganizerType,
  Role,
  VerificationStatus,
  type PrismaClient,
} from "@prisma/client";
import { hashPassword } from "../../src/lib/auth/password";
import { daysAgo, getDemoPassword } from "./helpers";

export interface DemoUserSpec {
  key: string;
  email: string;
  name: string;
  role: Role;
  phone?: string;
  address?: string;
  bio?: string;
  organizer?: {
    type: OrganizerType;
    name: string;
    description: string;
    phone: string;
    address: string;
    websiteUrl?: string;
    verificationStatus: VerificationStatus;
  };
  fundraiser?: {
    displayName: string;
    referralCode: string;
  };
}

export const DEMO_USERS: DemoUserSpec[] = [
  {
    key: "admin",
    email: "admin@demo.fundzakat.test",
    name: "Admin Demo Fund & Zakat",
    role: Role.ADMIN,
  },
  {
    key: "donatur1",
    email: "donatur1@demo.fundzakat.test",
    name: "Ahmad Pratama (Demo)",
    role: Role.USER,
    phone: "081200000101",
    address: "Jl. Contoh Melati No. 1, Kota Contoh",
    bio: "Akun donatur demo untuk pengujian riwayat transaksi.",
  },
  {
    key: "donatur2",
    email: "donatur2@demo.fundzakat.test",
    name: "Siti Aminah (Demo)",
    role: Role.USER,
    phone: "081200000102",
    address: "Jl. Contoh Kenanga No. 2, Kota Contoh",
    bio: "Akun donatur demo untuk pengujian profil & zakat.",
  },
  {
    key: "donatur3",
    email: "donatur3@demo.fundzakat.test",
    name: "Budi Santoso (Demo)",
    role: Role.USER,
    phone: "081200000103",
    address: "Jl. Contoh Anggrek No. 3, Kota Contoh",
    bio: "Akun donatur demo.",
  },
  {
    key: "donatur4",
    email: "donatur4@demo.fundzakat.test",
    name: "Dewi Lestari (Demo)",
    role: Role.USER,
    phone: "081200000104",
    address: "Jl. Contoh Mawar No. 4, Kota Contoh",
    bio: "Akun donatur demo dengan pengajuan fundraiser pending.",
  },
  {
    key: "donatur5",
    email: "donatur5@demo.fundzakat.test",
    name: "Hasan Basri (Demo)",
    role: Role.USER,
    phone: "081200000105",
    address: "Jl. Contoh Cempaka No. 5, Kota Contoh",
    bio: "Akun donatur demo dengan pengajuan fundraiser ditolak.",
  },
  {
    key: "organizer1",
    email: "organizer1@demo.fundzakat.test",
    name: "Pengelola Cahaya Contoh (Demo)",
    role: Role.ORGANIZER,
    organizer: {
      type: OrganizerType.INSTITUTION,
      name: "Lembaga Demo Cahaya Harapan",
      description:
        "Profil lembaga fiktif untuk demonstrasi pengelolaan program pendidikan, Al-Qur'an, dan sosial.",
      phone: "081200000201",
      address: "Jl. Contoh Kebajikan No. 11, Kota Demo",
      websiteUrl: "https://example.com/organizer-demo-1",
      verificationStatus: VerificationStatus.APPROVED,
    },
  },
  {
    key: "organizer2",
    email: "organizer2@demo.fundzakat.test",
    name: "Pengelola Peduli Contoh (Demo)",
    role: Role.ORGANIZER,
    organizer: {
      type: OrganizerType.INSTITUTION,
      name: "Komunitas Demo Berbagi Bersama",
      description:
        "Profil komunitas fiktif untuk demonstrasi program wakaf sarana umum dan ketahanan pangan.",
      phone: "081200000202",
      address: "Jl. Contoh Gotong Royong No. 22, Kota Demo",
      websiteUrl: "https://example.com/organizer-demo-2",
      verificationStatus: VerificationStatus.APPROVED,
    },
  },
  {
    key: "organizer3",
    email: "organizer3@demo.fundzakat.test",
    name: "Pengelola Rintisan Contoh (Demo)",
    role: Role.ORGANIZER,
    organizer: {
      type: OrganizerType.INDIVIDUAL,
      name: "Relawan Demo Rintisan (Menunggu Verifikasi)",
      description:
        "Profil organizer fiktif berstatus SUBMITTED untuk menguji alur review verifikasi oleh admin.",
      phone: "081200000203",
      address: "Jl. Contoh Perintis No. 33, Kota Demo",
      verificationStatus: VerificationStatus.SUBMITTED,
    },
  },
  {
    key: "fundraiser1",
    email: "fundraiser1@demo.fundzakat.test",
    name: "Rina Relawan (Demo)",
    role: Role.FUNDRAISER,
    phone: "081200000301",
    fundraiser: {
      displayName: "Rina Relawan (Demo)",
      referralCode: "DEMOFR01",
    },
  },
  {
    key: "fundraiser2",
    email: "fundraiser2@demo.fundzakat.test",
    name: "Fajar Penggerak (Demo)",
    role: Role.FUNDRAISER,
    phone: "081200000302",
    fundraiser: {
      displayName: "Fajar Penggerak (Demo)",
      referralCode: "DEMOFR02",
    },
  },
  {
    key: "fundraiser3",
    email: "fundraiser3@demo.fundzakat.test",
    name: "Nadia Kebaikan (Demo)",
    role: Role.FUNDRAISER,
    phone: "081200000303",
    fundraiser: {
      displayName: "Nadia Kebaikan (Demo)",
      referralCode: "DEMOFR03",
    },
  },
];

export interface SeededUsersResult {
  adminId: string;
  usersByKey: Record<string, { id: string; email: string; role: Role; name: string }>;
  organizersByKey: Record<string, { id: string; userId: string; status: VerificationStatus }>;
  fundraisersByKey: Record<string, { id: string; userId: string; referralCode: string }>;
}

export async function seedUsers(
  prisma: PrismaClient,
  anchor: Date,
  passwordOverride?: string,
): Promise<SeededUsersResult> {
  const passwordHash = await hashPassword(passwordOverride ?? getDemoPassword());
  const usersByKey: SeededUsersResult["usersByKey"] = {};
  const organizersByKey: SeededUsersResult["organizersByKey"] = {};
  const fundraisersByKey: SeededUsersResult["fundraisersByKey"] = {};

  for (const spec of DEMO_USERS) {
    const user = await prisma.user.upsert({
      where: { email: spec.email },
      update: {
        name: spec.name,
        role: spec.role,
        adminSubRole: spec.role === Role.ADMIN ? AdminSubRole.SUPER_ADMIN : null,
        passwordHash,
        isActive: true,
        emailVerified: daysAgo(anchor, 90),
      },
      create: {
        email: spec.email,
        name: spec.name,
        role: spec.role,
        adminSubRole: spec.role === Role.ADMIN ? AdminSubRole.SUPER_ADMIN : null,
        passwordHash,
        isActive: true,
        emailVerified: daysAgo(anchor, 90),
      },
      select: { id: true, email: true, role: true, name: true },
    });

    usersByKey[spec.key] = {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name ?? spec.name,
    };

    if (spec.phone || spec.address || spec.bio) {
      await prisma.userProfile.upsert({
        where: { userId: user.id },
        update: {
          phone: spec.phone ?? null,
          address: spec.address ?? null,
          bio: spec.bio ?? null,
        },
        create: {
          userId: user.id,
          phone: spec.phone ?? null,
          address: spec.address ?? null,
          bio: spec.bio ?? null,
        },
      });
    }
  }

  const adminId = usersByKey.admin!.id;

  for (const spec of DEMO_USERS) {
    const user = usersByKey[spec.key]!;
    if (spec.organizer) {
      const isApproved =
        spec.organizer.verificationStatus === VerificationStatus.APPROVED;
      const org = await prisma.organizerProfile.upsert({
        where: { userId: user.id },
        update: {
          type: spec.organizer.type,
          name: spec.organizer.name,
          description: spec.organizer.description,
          phone: spec.organizer.phone,
          address: spec.organizer.address,
          websiteUrl: spec.organizer.websiteUrl ?? null,
          logoUrl: "/images/seed/logo-demo.svg",
          verificationStatus: spec.organizer.verificationStatus,
          verifiedAt: isApproved ? daysAgo(anchor, 60) : null,
          verifiedById: isApproved ? adminId : null,
        },
        create: {
          userId: user.id,
          type: spec.organizer.type,
          name: spec.organizer.name,
          description: spec.organizer.description,
          phone: spec.organizer.phone,
          address: spec.organizer.address,
          websiteUrl: spec.organizer.websiteUrl ?? null,
          logoUrl: "/images/seed/logo-demo.svg",
          verificationStatus: spec.organizer.verificationStatus,
          verifiedAt: isApproved ? daysAgo(anchor, 60) : null,
          verifiedById: isApproved ? adminId : null,
        },
        select: { id: true, userId: true, verificationStatus: true },
      });
      organizersByKey[spec.key] = {
        id: org.id,
        userId: org.userId,
        status: org.verificationStatus,
      };
    }

    if (spec.fundraiser) {
      const fp = await prisma.fundraiserProfile.upsert({
        where: { userId: user.id },
        update: {
          displayName: spec.fundraiser.displayName,
          referralCode: spec.fundraiser.referralCode,
          isActive: true,
        },
        create: {
          userId: user.id,
          displayName: spec.fundraiser.displayName,
          referralCode: spec.fundraiser.referralCode,
          isActive: true,
        },
        select: { id: true, userId: true, referralCode: true },
      });
      fundraisersByKey[spec.key] = fp;
    }
  }

  return { adminId, usersByKey, organizersByKey, fundraisersByKey };
}
