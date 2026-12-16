import { PrayerStatus, ProgramStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  createDonation,
  type CreateDonationRepository,
  type DonationPackageRecord,
} from "@/features/donations/services/create-donation";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("donation package checkout integration", () => {
  it("computes amount on server from active package, ignores tampered client amount, and preserves snapshot when price changes", async () => {
    const packages = new Map<string, DonationPackageRecord & { programId: string; isActive: boolean }>([
      [
        "pkg_mushaf",
        {
          id: "pkg_mushaf",
          programId: "prog_1",
          title: "Paket 1 Mushaf",
          unitLabel: "mushaf",
          unitAmount: { toString: () => "100000.00" },
          isActive: true,
        },
      ],
    ]);

    const storedDonations: Array<{
      id: string;
      orderId: string;
      amount: number;
      packageId?: string | null;
      packageQuantity?: number | null;
      packageSnapshot?: unknown;
    }> = [];

    const repo: CreateDonationRepository = {
      async findProgramById(programId) {
        return programId === "prog_1"
          ? { id: "prog_1", status: ProgramStatus.ACTIVE, endDate: null }
          : null;
      },
      async findActivePackageForProgram(programId, packageId) {
        const pkg = packages.get(packageId);
        if (!pkg || pkg.programId !== programId || !pkg.isActive) return null;
        return pkg;
      },
      async findByIdempotencyKey() {
        return null;
      },
      async createPendingDonation(input) {
        const row = {
          id: `don_${storedDonations.length + 1}`,
          orderId: input.orderId,
          amount: input.amount,
          packageId: input.packageId,
          packageQuantity: input.packageQuantity,
          packageSnapshot: input.packageSnapshot,
        };
        storedDonations.push(row);
        return { id: row.id, orderId: row.orderId };
      },
    };

    // Client mencoba manipulasi amount jadi 10.000 padahal memilih 3 x 100.000
    const res = await createDonation(
      {
        programId: "prog_1",
        packageId: "pkg_mushaf",
        packageQuantity: 3,
        amount: 10_000,
        donorName: "Siti Aminah",
        donorEmail: "siti@example.com",
        isAnonymous: false,
      },
      { clientIp: "127.0.0.1", idempotencyKey: "pkg-idem-0001" },
      { repo, rateLimitStore: new MemoryRateLimitStore() },
    );

    expect(res.ok).toBe(true);
    expect(storedDonations).toHaveLength(1);
    expect(storedDonations[0]?.amount).toBe(300_000);
    expect(storedDonations[0]?.packageId).toBe("pkg_mushaf");
    expect(storedDonations[0]?.packageQuantity).toBe(3);
    expect(storedDonations[0]?.packageSnapshot).toEqual({
      id: "pkg_mushaf",
      title: "Paket 1 Mushaf",
      unitLabel: "mushaf",
      unitAmount: "100000",
      quantity: 3,
      totalAmount: "300000",
    });

    // Ubah harga paket di masa depan: histori snapshot lama tetap Rp 100.000/unit
    packages.set("pkg_mushaf", {
      id: "pkg_mushaf",
      programId: "prog_1",
      title: "Paket 1 Mushaf",
      unitLabel: "mushaf",
      unitAmount: { toString: () => "150000.00" },
      isActive: true,
    });
    expect((storedDonations[0]?.packageSnapshot as { unitAmount: string }).unitAmount).toBe("100000");

    // Paket nonaktif / milik program lain harus ditolak
    const wrongProgram = await createDonation(
      {
        programId: "prog_1",
        packageId: "pkg_other",
        packageQuantity: 1,
        donorName: "Budi",
        donorPhone: "081234567890",
        isAnonymous: false,
      },
      { clientIp: "127.0.0.2" },
      { repo, rateLimitStore: new MemoryRateLimitStore() },
    );
    expect(wrongProgram.ok).toBe(false);
    if (!wrongProgram.ok) {
      expect(wrongProgram.statusCode).toBe(422);
    }

    // Nominal bebas tetap berjalan normal tanpa packageId
    const customAmountRes = await createDonation(
      {
        programId: "prog_1",
        amount: 75_000,
        donorName: "Budi",
        donorPhone: "081234567890",
        isAnonymous: true,
        message: "Semoga berkah",
      },
      { clientIp: "127.0.0.3" },
      { repo, rateLimitStore: new MemoryRateLimitStore() },
    );
    expect(customAmountRes.ok).toBe(true);
    expect(storedDonations[1]?.amount).toBe(75_000);
    expect(storedDonations[1]?.packageId ?? null).toBeNull();
    void PrayerStatus.PENDING;
  });
});
