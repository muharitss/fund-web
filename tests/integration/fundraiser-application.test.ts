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
        if (latestApp?.status === FundraiserApplicationStatus.PENDING) {
          return {
            ok: false,
            statusCode: 409,
            message: "Pengajuan fundraiser Anda sedang menunggu tinjauan admin.",
          };
        }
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
        return { ok: true, application: latestApp };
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
        if (!latestApp || latestApp.status !== FundraiserApplicationStatus.PENDING) {
          return false;
        }
        latestApp.status = FundraiserApplicationStatus.APPROVED;
        applicantRole = input.nextRole;
        hasProfile = true;
        notifications.push("APPROVED");
        return true;
      },
      rejectInTx: async (input) => {
        if (!latestApp || latestApp.status !== FundraiserApplicationStatus.PENDING) {
          return false;
        }
        latestApp.status = FundraiserApplicationStatus.REJECTED;
        latestApp.rejectionReason = input.reason;
        latestApp.reviewedAt = input.reviewedAt;
        notifications.push("REJECTED");
        return true;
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

  it("handles concurrent submission and concurrent approve/reject with 409 conflict", async () => {
    const racedApplyRepo: FundraiserApplyRepository = {
      hasFundraiserProfile: async () => false,
      findLatestApplication: async () => null,
      createApplicationInTx: async () => ({
        ok: false,
        statusCode: 409,
        message: "Pengajuan fundraiser Anda sedang menunggu tinjauan admin.",
      }),
    };

    const racedApply = await applyAsFundraiser(
      "user_race",
      { motivation: "Mengirim dua kali dalam waktu bersamaan." },
      {},
      { repo: racedApplyRepo },
    );
    expect(racedApply.ok).toBe(false);
    if (!racedApply.ok) expect(racedApply.statusCode).toBe(409);

    let status: FundraiserApplicationStatus = FundraiserApplicationStatus.PENDING;
    let profileCreated = false;
    const reviewRepo: ReviewFundraiserRepository = {
      findApplicationById: async () => ({
        id: "app_race",
        userId: "user_race",
        status,
        userName: "Rani",
        userEmail: "rani@example.com",
        userRole: Role.USER,
        hasProfile: profileCreated,
      }),
      referralCodeExists: async () => false,
      approveInTx: async () => {
        if (status !== FundraiserApplicationStatus.PENDING) return false;
        status = FundraiserApplicationStatus.APPROVED;
        profileCreated = true;
        return true;
      },
      rejectInTx: async () => {
        if (status !== FundraiserApplicationStatus.PENDING) return false;
        status = FundraiserApplicationStatus.REJECTED;
        return true;
      },
    };

    const [approveRes, rejectRes] = await Promise.all([
      approveFundraiserApplication(
        { id: "admin_1", role: Role.ADMIN },
        "app_race",
        {},
        { repo: reviewRepo },
      ),
      rejectFundraiserApplication(
        { id: "admin_2", role: Role.ADMIN },
        "app_race",
        "Ditolak bersamaan dengan persetujuan.",
        {},
        { repo: reviewRepo },
      ),
    ]);

    const results = [approveRes, rejectRes];
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const failed = results.find((r) => !r.ok);
    expect(failed && !failed.ok ? failed.statusCode : null).toBe(409);
    if (approveRes.ok) {
      expect(status).toBe(FundraiserApplicationStatus.APPROVED);
      expect(profileCreated).toBe(true);
    } else {
      expect(status).toBe(FundraiserApplicationStatus.REJECTED);
      expect(profileCreated).toBe(false);
    }
  });
});
