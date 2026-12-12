import { FundraiserApplicationStatus, Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  applyAsFundraiser,
  type FundraiserApplicationRecord,
  type FundraiserApplyRepository,
} from "@/features/fundraisers/services/apply";
import {
  approveFundraiserApplication,
  rejectFundraiserApplication,
  type ReviewFundraiserRepository,
} from "@/features/fundraisers/services/review-application";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("fundraiser application & admin review", () => {
  it("prevents duplicate PENDING apps, enforces cooldown after rejection, and never downgrades ORGANIZER/ADMIN roles", async () => {
    let hasProfile = false;
    let latestApp: FundraiserApplicationRecord | null = null;
    let applicantRole: Role = Role.ORGANIZER;
    const notifications: string[] = [];

    const applyRepo: FundraiserApplyRepository = {
      hasFundraiserProfile: async () => hasProfile,
      findLatestApplication: async () => latestApp,
      createApplicationInTx: async (input) => {
        latestApp = {
          id: `app_${Date.now()}`,
          userId: input.userId,
          motivation: input.motivation,
          socialMediaUrl: input.socialMediaUrl,
          status: FundraiserApplicationStatus.PENDING,
          rejectionReason: null,
          reviewedAt: null,
          createdAt: new Date("2026-12-01T00:00:00Z"),
        };
        return latestApp;
      },
    };

    const first = await applyAsFundraiser(
      "user_org",
      { motivation: "Saya ingin membantu menyebarkan kampanye zakat dan wakaf ke komunitas kampus." },
      {},
      { repo: applyRepo },
    );
    expect(first.ok).toBe(true);

    const dupPending = await applyAsFundraiser(
      "user_org",
      { motivation: "Pengajuan kedua saat masih pending seharusnya ditolak." },
      {},
      { repo: applyRepo },
    );
    expect(dupPending.ok).toBe(false);
    if (!dupPending.ok) expect(dupPending.statusCode).toBe(409);

    const reviewRepo: ReviewFundraiserRepository = {
      findApplicationById: async () =>
        latestApp
          ? {
              id: latestApp.id,
              userId: latestApp.userId,
              status: latestApp.status,
              userName: "Hafiz",
              userEmail: "hafiz@example.com",
              userRole: applicantRole,
              hasProfile,
            }
          : null,
      referralCodeExists: async () => false,
      approveInTx: async (input) => {
        if (latestApp) latestApp.status = FundraiserApplicationStatus.APPROVED;
        applicantRole = input.nextRole;
        hasProfile = true;
        notifications.push("APPROVED");
      },
      rejectInTx: async (input) => {
        if (latestApp) {
          latestApp.status = FundraiserApplicationStatus.REJECTED;
          latestApp.rejectionReason = input.reason;
          latestApp.reviewedAt = input.reviewedAt;
        }
        notifications.push("REJECTED");
      },
    };

    // Non-admin ditolak.
    const nonAdmin = await rejectFundraiserApplication(
      { id: "u2", role: Role.USER },
      latestApp!.id,
      "Alasan penolakan panjang",
      {},
      { repo: reviewRepo },
    );
    expect(nonAdmin.ok).toBe(false);
    if (!nonAdmin.ok) expect(nonAdmin.statusCode).toBe(403);

    // Tolak terlebih dahulu lalu cek cooldown.
    const rejected = await rejectFundraiserApplication(
      { id: "admin_1", role: Role.ADMIN },
      latestApp!.id,
      "Motivasi masih terlalu singkat dan belum jelas.",
      {},
      { repo: reviewRepo, now: () => new Date("2026-12-02T00:00:00Z") },
    );
    expect(rejected.ok).toBe(true);

    const tooSoon = await applyAsFundraiser(
      "user_org",
      { motivation: "Mencoba mendaftar ulang dua hari setelah ditolak." },
      {},
      { repo: applyRepo, now: () => new Date("2026-12-04T00:00:00Z") },
    );
    expect(tooSoon.ok).toBe(false);
    if (!tooSoon.ok) expect(tooSoon.statusCode).toBe(429);

    // Setelah lewat 7 hari cooldown, bisa ajukan ulang.
    const reapplied = await applyAsFundraiser(
      "user_org",
      { motivation: "Saya aktif mengelola komunitas sosial masjid setempat." },
      {},
      { repo: applyRepo, now: () => new Date("2026-12-10T00:00:00Z") },
    );
    expect(reapplied.ok).toBe(true);

    // Approve saat role masih ORGANIZER -> role tidak boleh turun ke FUNDRAISER.
    const approved = await approveFundraiserApplication(
      { id: "admin_1", role: Role.ADMIN },
      latestApp!.id,
      {},
      { repo: reviewRepo },
    );
    expect(approved.ok).toBe(true);
    expect(applicantRole).toBe(Role.ORGANIZER);
    expect(hasProfile).toBe(true);
    expect(notifications).toContain("APPROVED");
  });
});
