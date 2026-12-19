import { FundraiserApplicationStatus, ProgramStatus, Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const cookieGetMock = vi.hoisted(() => vi.fn<(name: string) => { value: string } | undefined>());
const headersMock = vi.hoisted(() => vi.fn(async () => new Headers({ "x-forwarded-for": "198.51.100.50" })));
const revalidatePathMock = vi.hoisted(() => vi.fn());
const getCurrentUserMock = vi.hoisted(() => vi.fn());

const prismaMock = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([]),
    fundraiserProfile: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    fundraiserApplication: {
      findFirst: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
    },
    fundraiserReferral: {
      update: vi.fn(),
    },
    user: {
      update: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    notification: {
      create: vi.fn(),
    },
  };
  return {
    tx,
    fundraiserProfile: {
      findUnique: vi.fn(),
    },
    fundraiserApplication: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    fundraiserReferral: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    program: {
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
  };
});

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: cookieGetMock })),
  headers: headersMock,
}));
vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));
vi.mock("@/lib/auth/guards", () => ({
  getCurrentUser: getCurrentUserMock,
}));
vi.mock("@/lib/db/prisma", () => ({ prisma: prismaMock }));

import { POST as trackReferralPost } from "@/app/api/referrals/track/route";
import { REFERRAL_COOKIE_MAX_AGE_SECONDS, REFERRAL_COOKIE_NAME } from "@/config/fundraiser";
import {
  applyFundraiserAction,
  approveFundraiserAction,
  createProgramReferralAction,
  moderatePersonalCampaignAction,
  rejectFundraiserAction,
  updatePersonalCampaignAction,
} from "@/features/fundraisers/actions/fundraiser-actions";
import { updatePersonalCampaign } from "@/features/fundraisers/services/personal-campaign";
import {
  findVerifiedProgramReferral,
  getOrCreateProgramReferral,
} from "@/features/fundraisers/services/track-referral";

const INITIAL = { status: "idle" as const };
const USER = { id: "user-1", role: Role.USER, name: "Budi", email: "budi@test.com" };
const ADMIN = { id: "admin-1", role: Role.ADMIN, name: "Admin", email: "admin@test.com" };

function formDataOf(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

describe("fundraiser tracking route, services (prismaRepo), and server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cookieGetMock.mockReturnValue(undefined);
    headersMock.mockResolvedValue(new Headers({ "x-forwarded-for": "198.51.100.50" }));
    getCurrentUserMock.mockResolvedValue(USER);
  });

  it("POST /api/referrals/track sets httpOnly cookie on valid click, deduplicates cookie hit, and ignores invalid codes", async () => {
    const activeReferral = {
      id: "ref-1",
      code: "BUDI-1234",
      programId: "prog-1",
      fundraiserId: "fr-1",
      program: { slug: "wakaf-sumur", status: ProgramStatus.ACTIVE },
      fundraiser: { userId: "user-fr", isActive: true, user: { isActive: true } },
    };
    prismaMock.fundraiserReferral.findUnique.mockResolvedValueOnce(activeReferral);
    prismaMock.fundraiserReferral.update.mockResolvedValueOnce({ id: "ref-1", clickCount: 1 });

    const firstRes = await trackReferralPost(
      new Request("http://localhost:3000/api/referrals/track", {
        method: "POST",
        headers: {
          Origin: "http://localhost:3000",
          "Content-Type": "application/json",
          "x-forwarded-for": "203.0.113.1",
        },
        body: JSON.stringify({ ref: "budi-1234", programSlug: "wakaf-sumur" }),
      }),
    );
    expect(firstRes.status).toBe(200);
    expect(await firstRes.json()).toEqual({ tracked: true, counted: true });
    expect(prismaMock.fundraiserReferral.update).toHaveBeenCalledWith({
      where: { id: "ref-1" },
      data: { clickCount: { increment: 1 } },
    });

    const setCookie = firstRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${REFERRAL_COOKIE_NAME}=BUDI-1234`);
    expect(setCookie.toLowerCase()).toContain("httponly");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");
    expect(setCookie).toContain(`Max-Age=${REFERRAL_COOKIE_MAX_AGE_SECONDS}`);
    expect(setCookie).toContain("Path=/");

    // Repeat request with matching cookie does not increment clickCount.
    prismaMock.fundraiserReferral.findUnique.mockResolvedValueOnce(activeReferral);
    cookieGetMock.mockReturnValueOnce({ value: "BUDI-1234" });

    const dupRes = await trackReferralPost(
      new Request("http://localhost:3000/api/referrals/track", {
        method: "POST",
        headers: {
          Origin: "http://localhost:3000",
          "Content-Type": "application/json",
          "x-forwarded-for": "203.0.113.2",
        },
        body: JSON.stringify({ ref: "BUDI-1234", programSlug: "wakaf-sumur" }),
      }),
    );
    expect(dupRes.status).toBe(200);
    expect(await dupRes.json()).toEqual({ tracked: true, counted: false });
    expect(prismaMock.fundraiserReferral.update).toHaveBeenCalledTimes(1);

    // Unknown or mismatched slug returns tracked: false without setting cookie.
    prismaMock.fundraiserReferral.findUnique.mockResolvedValueOnce(null);
    const invalidRes = await trackReferralPost(
      new Request("http://localhost:3000/api/referrals/track", {
        method: "POST",
        headers: {
          Origin: "http://localhost:3000",
          "Content-Type": "application/json",
          "x-forwarded-for": "203.0.113.3",
        },
        body: JSON.stringify({ ref: "TIDAKADA", programSlug: "wakaf-sumur" }),
      }),
    );
    expect(invalidRes.status).toBe(200);
    expect(await invalidRes.json()).toEqual({ tracked: false });
    expect(invalidRes.headers.get("set-cookie")).toBeNull();
  });

  it("getOrCreateProgramReferral handles creation, double-click reuse, missing/inactive program, and inactive fundraiser", async () => {
    // Inactive / missing fundraiser
    prismaMock.fundraiserProfile.findUnique.mockResolvedValueOnce(null);
    expect(await getOrCreateProgramReferral("user-1", "prog-1")).toMatchObject({
      ok: false,
      statusCode: 403,
    });

    // Missing program
    prismaMock.fundraiserProfile.findUnique.mockResolvedValueOnce({
      id: "fr-1",
      referralCode: "BUDI2345",
      isActive: true,
      user: { isActive: true },
    });
    prismaMock.program.findUnique.mockResolvedValueOnce(null);
    expect(await getOrCreateProgramReferral("user-1", "prog-missing")).toMatchObject({
      ok: false,
      statusCode: 404,
    });

    // Non-active program
    prismaMock.fundraiserProfile.findUnique.mockResolvedValueOnce({
      id: "fr-1",
      referralCode: "BUDI2345",
      isActive: true,
      user: { isActive: true },
    });
    prismaMock.program.findUnique.mockResolvedValueOnce({
      id: "prog-draft",
      slug: "program-draft",
      status: ProgramStatus.DRAFT,
    });
    expect(await getOrCreateProgramReferral("user-1", "prog-draft")).toMatchObject({
      ok: false,
      statusCode: 400,
    });

    // Existing referral (double click)
    prismaMock.fundraiserProfile.findUnique.mockResolvedValueOnce({
      id: "fr-1",
      referralCode: "BUDI2345",
      isActive: true,
      user: { isActive: true },
    });
    prismaMock.program.findUnique.mockResolvedValueOnce({
      id: "prog-1",
      slug: "wakaf-sumur",
      status: ProgramStatus.ACTIVE,
    });
    prismaMock.fundraiserReferral.findUnique.mockResolvedValueOnce({
      id: "ref-existing",
      code: "BUDI2345-AAAA",
    });
    expect(await getOrCreateProgramReferral("user-1", "prog-1")).toEqual({
      ok: true,
      referralId: "ref-existing",
      code: "BUDI2345-AAAA",
      programSlug: "wakaf-sumur",
    });
    expect(prismaMock.fundraiserReferral.create).not.toHaveBeenCalled();

    // New referral creation
    prismaMock.fundraiserProfile.findUnique.mockResolvedValueOnce({
      id: "fr-1",
      referralCode: "BUDI2345",
      isActive: true,
      user: { isActive: true },
    });
    prismaMock.program.findUnique.mockResolvedValueOnce({
      id: "prog-1",
      slug: "wakaf-sumur",
      status: ProgramStatus.ACTIVE,
    });
    prismaMock.fundraiserReferral.findUnique
      .mockResolvedValueOnce(null) // existing check
      .mockResolvedValueOnce(null); // collision check
    prismaMock.fundraiserReferral.create.mockResolvedValueOnce({
      id: "ref-new",
      code: "BUDI2345-WXYZ",
    });
    expect(await getOrCreateProgramReferral("user-1", "prog-1")).toEqual({
      ok: true,
      referralId: "ref-new",
      code: "BUDI2345-WXYZ",
      programSlug: "wakaf-sumur",
    });
  });

  it("findVerifiedProgramReferral validates format, matching program, and active status", async () => {
    expect(await findVerifiedProgramReferral("x!", "prog-1")).toBeNull();
    expect(prismaMock.fundraiserReferral.findUnique).not.toHaveBeenCalled();

    prismaMock.fundraiserReferral.findUnique.mockResolvedValueOnce({
      code: "BUDI-1234",
      programId: "prog-other",
      fundraiser: { displayName: "Budi", isActive: true, user: { isActive: true } },
    });
    expect(await findVerifiedProgramReferral("budi-1234", "prog-1")).toBeNull();

    prismaMock.fundraiserReferral.findUnique.mockResolvedValueOnce({
      code: "BUDI-1234",
      programId: "prog-1",
      fundraiser: { displayName: "Budi Relawan", isActive: true, user: { isActive: true } },
    });
    expect(await findVerifiedProgramReferral(" budi-1234 ", "prog-1")).toEqual({
      code: "BUDI-1234",
      displayName: "Budi Relawan",
    });
  });

  it("updatePersonalCampaign blocks moderation bypass via prismaRepo and allows edits while unpublished", async () => {
    const moderatedRow = {
      id: "ref-1",
      code: "BUDI-1234",
      isPublished: false,
      moderatedNote: "Melanggar aturan narasi",
      program: { slug: "wakaf-sumur" },
      fundraiser: { userId: "user-1", isActive: true, user: { isActive: true } },
    };
    prismaMock.fundraiserReferral.findUnique.mockResolvedValueOnce(moderatedRow);
    const bypass = await updatePersonalCampaign("user-1", {
      referralId: "ref-1",
      customTitle: "Coba tayang lagi",
      personalStory: "Cerita",
      personalTarget: "500000",
      isPublished: true,
    });
    expect(bypass).toMatchObject({ ok: false, statusCode: 403 });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();

    prismaMock.fundraiserReferral.findUnique.mockResolvedValueOnce(moderatedRow);
    const revise = await updatePersonalCampaign("user-1", {
      referralId: "ref-1",
      customTitle: "Revisi judul",
      personalStory: "Cerita revisi",
      personalTarget: "500000",
      isPublished: false,
    });
    expect(revise).toEqual({
      ok: true,
      programSlug: "wakaf-sumur",
      code: "BUDI-1234",
    });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
  });

  it("returns expired session error instead of throwing when unauthenticated", async () => {
    getCurrentUserMock.mockResolvedValueOnce(null);
    expect(
      await applyFundraiserAction(
        INITIAL,
        formDataOf({ motivation: "Saya ingin membantu menyebarkan program kebaikan ini." }),
      ),
    ).toEqual({
      status: "error",
      message: "Sesi Anda telah berakhir. Silakan masuk kembali.",
    });

    getCurrentUserMock.mockResolvedValueOnce(null);
    expect(
      await createProgramReferralAction(INITIAL, formDataOf({ programId: "prog-1" })),
    ).toEqual({
      status: "error",
      message: "Sesi Anda telah berakhir. Silakan masuk kembali.",
    });

    getCurrentUserMock.mockResolvedValueOnce(null);
    expect(
      await updatePersonalCampaignAction(
        INITIAL,
        formDataOf({ referralId: "ref-1", customTitle: "Judul" }),
      ),
    ).toEqual({
      status: "error",
      message: "Sesi Anda telah berakhir. Silakan masuk kembali.",
    });
  });

  it("blocks ADMIN from applying as fundraiser without touching DB", async () => {
    getCurrentUserMock.mockResolvedValueOnce(ADMIN);
    const res = await applyFundraiserAction(
      INITIAL,
      formDataOf({
        motivation: "Admin tidak seharusnya mendaftar sebagai fundraiser.",
      }),
    );
    expect(res).toEqual({
      status: "error",
      message: "Akun admin platform tidak dapat mendaftar sebagai fundraiser.",
    });
    expect(prismaMock.fundraiserProfile.findUnique).not.toHaveBeenCalled();
    expect(prismaMock.fundraiserApplication.findFirst).not.toHaveBeenCalled();
  });

  it("covers all 6 fundraiser Server Actions", async () => {
    // 1. applyFundraiserAction — validation error & success
    prismaMock.fundraiserProfile.findUnique.mockResolvedValueOnce(null);
    prismaMock.fundraiserApplication.findFirst.mockResolvedValueOnce(null);
    const applyErr = await applyFundraiserAction(
      INITIAL,
      formDataOf({ motivation: "terlalu singkat", socialMediaUrl: "instagram.com/budi" }),
    );
    expect(applyErr.status).toBe("error");
    expect(applyErr.fieldErrors?.motivation).toBeTruthy();
    expect(applyErr.fieldErrors?.socialMediaUrl).toBeTruthy();

    prismaMock.fundraiserProfile.findUnique.mockResolvedValueOnce(null);
    prismaMock.fundraiserApplication.findFirst.mockResolvedValueOnce(null);
    prismaMock.tx.fundraiserProfile.findUnique.mockResolvedValueOnce(null);
    prismaMock.tx.fundraiserApplication.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    prismaMock.tx.fundraiserApplication.create.mockResolvedValueOnce({
      id: "app-1",
      userId: USER.id,
      motivation: "Saya ingin membantu menyebarkan program kebaikan ini.",
      socialMediaUrl: "https://instagram.com/budi",
      status: FundraiserApplicationStatus.PENDING,
      rejectionReason: null,
      reviewedAt: null,
      createdAt: new Date(),
    });
    const applyOk = await applyFundraiserAction(
      INITIAL,
      formDataOf({
        motivation: "Saya ingin membantu menyebarkan program kebaikan ini.",
        socialMediaUrl: "https://instagram.com/budi",
      }),
    );
    expect(applyOk.status).toBe("success");
    expect(revalidatePathMock).toHaveBeenCalledWith("/akun/fundraiser");
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/fundraiser");

    // 2. createProgramReferralAction — inactive error & success
    vi.clearAllMocks();
    prismaMock.fundraiserProfile.findUnique.mockResolvedValueOnce({
      id: "fr-1",
      referralCode: "BUDI2345",
      isActive: true,
      user: { isActive: true },
    });
    prismaMock.program.findUnique.mockResolvedValueOnce({
      id: "prog-sus",
      slug: "prog-sus",
      status: ProgramStatus.SUSPENDED,
    });
    const refErr = await createProgramReferralAction(INITIAL, formDataOf({ programId: "prog-sus" }));
    expect(refErr.status).toBe("error");

    prismaMock.fundraiserProfile.findUnique.mockResolvedValueOnce({
      id: "fr-1",
      referralCode: "BUDI2345",
      isActive: true,
      user: { isActive: true },
    });
    prismaMock.program.findUnique.mockResolvedValueOnce({
      id: "prog-1",
      slug: "wakaf-sumur",
      status: ProgramStatus.ACTIVE,
    });
    prismaMock.fundraiserReferral.findUnique.mockResolvedValueOnce({
      id: "ref-1",
      code: "BUDI2345-AAAA",
    });
    const refOk = await createProgramReferralAction(INITIAL, formDataOf({ programId: "prog-1" }));
    expect(refOk.status).toBe("success");
    expect(revalidatePathMock).toHaveBeenCalledWith("/akun/fundraiser");

    // 3. approveFundraiserAction — non-admin & admin success
    vi.clearAllMocks();
    getCurrentUserMock.mockResolvedValueOnce(USER);
    const approveDenied = await approveFundraiserAction(
      INITIAL,
      formDataOf({ applicationId: "app-1" }),
    );
    expect(approveDenied.status).toBe("error");

    getCurrentUserMock.mockResolvedValueOnce(ADMIN);
    prismaMock.fundraiserApplication.findUnique.mockResolvedValueOnce({
      id: "app-1",
      userId: USER.id,
      status: FundraiserApplicationStatus.PENDING,
      user: { name: "Budi", email: "budi@test.com", role: Role.USER, fundraiserProfile: null },
    });
    prismaMock.fundraiserProfile.findUnique.mockResolvedValueOnce(null);
    prismaMock.tx.fundraiserApplication.updateMany.mockResolvedValueOnce({ count: 1 });
    prismaMock.tx.fundraiserProfile.findUnique.mockResolvedValueOnce(null);
    const approveOk = await approveFundraiserAction(
      INITIAL,
      formDataOf({ applicationId: "app-1" }),
    );
    expect(approveOk.status).toBe("success");
    expect(prismaMock.tx.notification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ actionUrl: "/akun/fundraiser" }),
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/fundraiser");
    expect(revalidatePathMock).toHaveBeenCalledWith("/akun/fundraiser");
    expect(revalidatePathMock).toHaveBeenCalledWith("/akun");

    // 4. rejectFundraiserAction — non-admin, short reason, & admin success
    vi.clearAllMocks();
    getCurrentUserMock.mockResolvedValueOnce(USER);
    expect(
      (await rejectFundraiserAction(INITIAL, formDataOf({ applicationId: "app-1", rejectionReason: "Alasan penolakan cukup panjang" }))).status,
    ).toBe("error");

    getCurrentUserMock.mockResolvedValueOnce(ADMIN);
    expect(
      (await rejectFundraiserAction(INITIAL, formDataOf({ applicationId: "app-1", rejectionReason: "pendek" }))).status,
    ).toBe("error");

    getCurrentUserMock.mockResolvedValueOnce(ADMIN);
    prismaMock.fundraiserApplication.findUnique.mockResolvedValueOnce({
      id: "app-1",
      userId: USER.id,
      status: FundraiserApplicationStatus.PENDING,
      user: { name: "Budi", email: "budi@test.com", role: Role.USER, fundraiserProfile: null },
    });
    prismaMock.tx.fundraiserApplication.updateMany.mockResolvedValueOnce({ count: 1 });
    const rejectOk = await rejectFundraiserAction(
      INITIAL,
      formDataOf({ applicationId: "app-1", rejectionReason: "Motivasi masih belum cukup jelas." }),
    );
    expect(rejectOk.status).toBe("success");
    expect(prismaMock.tx.notification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ actionUrl: "/akun/fundraiser" }),
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/fundraiser");

    // 5. updatePersonalCampaignAction — moderation bypass & success
    vi.clearAllMocks();
    prismaMock.fundraiserReferral.findUnique.mockResolvedValueOnce({
      id: "ref-1",
      code: "BUDI-1234",
      isPublished: false,
      moderatedNote: "Diblokir admin",
      program: { slug: "wakaf-sumur" },
      fundraiser: { userId: USER.id, isActive: true, user: { isActive: true } },
    });
    const updBypass = await updatePersonalCampaignAction(
      INITIAL,
      formDataOf({ referralId: "ref-1", customTitle: "Test", isPublished: "on" }),
    );
    expect(updBypass.status).toBe("error");

    prismaMock.fundraiserReferral.findUnique.mockResolvedValueOnce({
      id: "ref-1",
      code: "BUDI-1234",
      isPublished: true,
      moderatedNote: null,
      program: { slug: "wakaf-sumur" },
      fundraiser: { userId: USER.id, isActive: true, user: { isActive: true } },
    });
    const updOk = await updatePersonalCampaignAction(
      INITIAL,
      formDataOf({
        referralId: "ref-1",
        customTitle: "Bantu Wakaf Sumur",
        personalStory: "Ayo patungan wakaf sumur.",
        personalTarget: "1000000",
        isPublished: "on",
      }),
    );
    expect(updOk.status).toBe("success");
    expect(revalidatePathMock).toHaveBeenCalledWith("/program/wakaf-sumur/f/BUDI-1234");

    // 6. moderatePersonalCampaignAction — non-admin & admin success
    vi.clearAllMocks();
    getCurrentUserMock.mockResolvedValueOnce(USER);
    expect(
      (await moderatePersonalCampaignAction(INITIAL, formDataOf({ referralId: "ref-1", isPublished: "false", moderatedNote: "Melanggar" }))).status,
    ).toBe("error");

    getCurrentUserMock.mockResolvedValueOnce(ADMIN);
    prismaMock.fundraiserReferral.findUnique.mockResolvedValueOnce({
      id: "ref-1",
      code: "BUDI-1234",
      isPublished: true,
      program: { slug: "wakaf-sumur" },
      fundraiser: { userId: USER.id },
    });
    const modOk = await moderatePersonalCampaignAction(
      INITIAL,
      formDataOf({
        referralId: "ref-1",
        isPublished: "false",
        moderatedNote: "Narasi belum akurat sesuai laporan program.",
      }),
    );
    expect(modOk.status).toBe("success");
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/fundraiser");
    expect(revalidatePathMock).toHaveBeenCalledWith("/akun/fundraiser");
    expect(revalidatePathMock).toHaveBeenCalledWith("/program/wakaf-sumur/f/BUDI-1234");
  });
});
