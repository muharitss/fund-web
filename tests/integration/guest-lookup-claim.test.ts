import { DonationStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  claimGuestTransactions,
  createGuestClaimVerificationToken,
  type ClaimGuestRepository,
} from "@/features/donations/services/claim-guest-transactions";
import {
  lookupGuestTransaction,
  type GuestLookupRepository,
} from "@/features/donations/services/lookup-guest-transaction";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

describe("guest lookup & claim integration", () => {
  it("looks up donation and zakat by email or last 4 phone digits, rate limits, and hides PII on mismatch", async () => {
    const repo: GuestLookupRepository = {
      async findByOrderId(orderId) {
        if (orderId === "DON-20261216-ABCD123456") {
          return {
            kind: "DONATION",
            orderId,
            donorEmail: "guest@example.org",
            donorPhone: "+6281234567890",
            amount: "150000",
            status: DonationStatus.PAID,
            label: "Wakaf Sumur",
            createdAt: new Date("2026-12-16T01:00:00.000Z"),
            paidAt: new Date("2026-12-16T01:05:00.000Z"),
          };
        }
        return null;
      },
    };
    const rateLimitStore = new MemoryRateLimitStore();

    const okByPhone = await lookupGuestTransaction(
      { orderId: "don-20261216-abcd123456", contact: "7890" },
      "10.0.0.1",
      { repo, rateLimitStore },
    );
    expect(okByPhone.ok).toBe(true);
    if (okByPhone.ok) {
      expect(okByPhone.transaction.label).toBe("Wakaf Sumur");
      expect(okByPhone.transaction.receiptToken).toBeTruthy();
    }

    const okByEmail = await lookupGuestTransaction(
      { orderId: "DON-20261216-ABCD123456", contact: "GUEST@EXAMPLE.ORG" },
      "10.0.0.1",
      { repo, rateLimitStore },
    );
    expect(okByEmail.ok).toBe(true);

    const mismatch = await lookupGuestTransaction(
      { orderId: "DON-20261216-ABCD123456", contact: "wrong@example.org" },
      "10.0.0.1",
      { repo, rateLimitStore },
    );
    expect(mismatch).toEqual({
      ok: false,
      message: "Transaksi tidak ditemukan atau data verifikasi tidak cocok.",
    });

    const missing = await lookupGuestTransaction(
      { orderId: "DON-20261216-NOTFOUND99", contact: "7890" },
      "10.0.0.1",
      { repo, rateLimitStore },
    );
    expect(missing).toEqual(mismatch);

    // Exhaust rate limit (10 attempts max, 4 already used above)
    for (let i = 0; i < 6; i++) {
      await lookupGuestTransaction(
        { orderId: "DON-20261216-ABCD123456", contact: "7890" },
        "10.0.0.1",
        { repo, rateLimitStore },
      );
    }
    const throttled = await lookupGuestTransaction(
      { orderId: "DON-20261216-ABCD123456", contact: "7890" },
      "10.0.0.1",
      { repo, rateLimitStore },
    );
    expect(throttled.ok).toBe(false);
    if (!throttled.ok) {
      expect(throttled.message).toContain("Terlalu banyak percobaan");
    }
  });

  it("refuses unverified claim, claims only userId=null rows after email token verification, and never steals owned rows", async () => {
    const donations = [
      { id: "don-1", donorEmail: "ani@example.org", userId: null as string | null },
      { id: "don-2", donorEmail: "ani@example.org", userId: "other-user" },
    ];
    const zakat = [
      { id: "zkt-1", muzakkiEmail: "ANI@example.org", userId: null as string | null },
    ];
    const userState = {
      id: "user-ani",
      email: "ani@example.org",
      name: "Ani",
      emailVerified: null as Date | null,
      isActive: true,
    };
    const audits: string[] = [];

    const repo: ClaimGuestRepository = {
      async findUser(userId) {
        return userId === userState.id ? userState : null;
      },
      async countClaimableByEmail(email) {
        const lower = email.toLowerCase();
        return {
          donations: donations.filter(
            (d) => d.userId === null && d.donorEmail.toLowerCase() === lower,
          ).length,
          zakat: zakat.filter(
            (z) => z.userId === null && z.muzakkiEmail.toLowerCase() === lower,
          ).length,
        };
      },
      async claimByEmailTransaction({ userId, email, markEmailVerifiedAt }) {
        if (markEmailVerifiedAt && !userState.emailVerified) {
          userState.emailVerified = markEmailVerifiedAt;
        }
        const lower = email.toLowerCase();
        const claimedDonationIds = donations
          .filter((d) => d.userId === null && d.donorEmail.toLowerCase() === lower)
          .map((d) => {
            d.userId = userId;
            return d.id;
          });
        const claimedZakatIds = zakat
          .filter((z) => z.userId === null && z.muzakkiEmail.toLowerCase() === lower)
          .map((z) => {
            z.userId = userId;
            return z.id;
          });
        if (claimedDonationIds.length + claimedZakatIds.length > 0) {
          audits.push("GUEST_TRANSACTIONS_CLAIMED");
        }
        return { claimedDonationIds, claimedZakatIds };
      },
    };

    const rejected = await claimGuestTransactions(
      { userId: "user-ani", ip: "127.0.0.1" },
      { repo },
    );
    expect(rejected.ok).toBe(false);

    const token = createGuestClaimVerificationToken(
      "user-ani",
      "ani@example.org",
    );
    const claimed = await claimGuestTransactions(
      { userId: "user-ani", claimToken: token, ip: "127.0.0.1" },
      { repo },
    );
    expect(claimed.ok).toBe(true);
    if (claimed.ok) {
      expect(claimed.claimedDonations).toBe(1);
      expect(claimed.claimedZakat).toBe(1);
    }
    expect(donations[0]?.userId).toBe("user-ani");
    expect(donations[1]?.userId).toBe("other-user");
    expect(zakat[0]?.userId).toBe("user-ani");
    expect(userState.emailVerified).not.toBeNull();
    expect(audits).toEqual(["GUEST_TRANSACTIONS_CLAIMED"]);
  });
});
