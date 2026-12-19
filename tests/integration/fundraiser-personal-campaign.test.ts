import { ProgramStatus, Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  getPublicPersonalCampaign,
  moderatePersonalCampaign,
  updatePersonalCampaign,
  type PersonalCampaignRepository,
} from "@/features/fundraisers/services/personal-campaign";

const ADMIN_USER = {
  id: "admin-1",
  role: Role.ADMIN,
  name: "Admin",
  email: "admin@test.com",
};
const FUNDRAISER_USER = {
  id: "user-fund-1",
  role: Role.FUNDRAISER,
  name: "Relawan",
  email: "relawan@test.com",
};

function makeRepo(
  overrides: Partial<PersonalCampaignRepository> = {},
): PersonalCampaignRepository {
  return {
    findOwnedReferral: async (_id, userId) =>
      userId === FUNDRAISER_USER.id
        ? {
            id: "ref-1",
            code: "BUDI-1234",
            programSlug: "bantuan-pangan",
            fundraiserActive: true,
            isPublished: true,
            moderatedNote: null,
          }
        : null,
    updatePersonalCampaignInTx: async () => undefined,
    findReferralForModeration: async () => ({
      id: "ref-1",
      code: "BUDI-1234",
      programSlug: "bantuan-pangan",
      fundraiserUserId: FUNDRAISER_USER.id,
      isPublished: true,
    }),
    moderateInTx: async () => undefined,
    findPublicCampaign: async () => ({
      referralId: "ref-1",
      code: "BUDI-1234",
      customTitle: "Gerakan Seribu Pangan",
      personalStory: "Ayo bantu saudara kita bersama.",
      personalTarget: "2000000",
      isPublished: true,
      fundraiserDisplayName: "Budi Santoso",
      fundraiserActive: true,
      program: {
        id: "prog-1",
        slug: "bantuan-pangan",
        title: "Bantuan Pangan",
        summary: "Program bantuan pangan",
        coverImageUrl: "https://res.cloudinary.com/demo/image/upload/pangan.jpg",
        targetAmount: "10000000",
        collectedAmount: "3500000",
        status: ProgramStatus.ACTIVE,
        endDate: null,
        categoryName: "Sedekah",
        organizerName: "Yayasan Amanah",
      },
      paidAmount: "400000.00",
      paidCount: 2,
    }),
    ...overrides,
  };
}

describe("Fundraiser Personal Campaign (Peer-to-Peer)", () => {
  it("sanitizes personal title & story and blocks non-owner edits", async () => {
    const updatePersonalCampaignInTx = vi.fn().mockResolvedValue(undefined);
    const repo = makeRepo({ updatePersonalCampaignInTx });

    const forbidden = await updatePersonalCampaign(
      "other-user",
      {
        referralId: "ref-1",
        customTitle: "Judul",
        personalStory: "Cerita",
        personalTarget: "500000",
        isPublished: true,
      },
      {},
      { repo },
    );
    expect(forbidden).toMatchObject({ ok: false, statusCode: 403 });

    const updated = await updatePersonalCampaign(
      FUNDRAISER_USER.id,
      {
        referralId: "ref-1",
        customTitle: "<b>Mari Berbagi</b>",
        personalStory: "Ajak teman <script>alert(1)</script> berdonasi.",
        personalTarget: "2500000",
        isPublished: true,
      },
      { ip: "127.0.0.1" },
      { repo },
    );
    expect(updated).toEqual({
      ok: true,
      programSlug: "bantuan-pangan",
      code: "BUDI-1234",
    });
    const saved = updatePersonalCampaignInTx.mock.calls[0]?.[0];
    expect(saved?.customTitle).toBe("Mari Berbagi");
    expect(saved?.personalStory).not.toContain("<script>");
    expect(saved?.personalStory).toContain("Ajak teman");
  });

  it("aggregates PAID donations for public campaign and hides unpublished campaigns", async () => {
    const repo = makeRepo();
    const dto = await getPublicPersonalCampaign("bantuan-pangan", "budi-1234", repo);
    expect(dto).not.toBeNull();
    expect(dto?.attributedPaidAmount).toBe("400000");
    expect(dto?.attributedDonorCount).toBe(2);
    expect(JSON.stringify(dto)).not.toContain("commission");

    const hiddenRepo = makeRepo({
      findPublicCampaign: async () => ({
        ...(await repo.findPublicCampaign("bantuan-pangan", "BUDI-1234"))!,
        isPublished: false,
      }),
    });
    const hidden = await getPublicPersonalCampaign("bantuan-pangan", "BUDI-1234", hiddenRepo);
    expect(hidden).toBeNull();
  });

  it("allows ADMIN only to moderate personal campaigns", async () => {
    const moderateInTx = vi.fn().mockResolvedValue(undefined);
    const repo = makeRepo({ moderateInTx });

    const forbidden = await moderatePersonalCampaign(
      FUNDRAISER_USER,
      { referralId: "ref-1", isPublished: false, moderatedNote: "Konten tidak valid" },
      {},
      { repo },
    );
    expect(forbidden).toMatchObject({ ok: false, statusCode: 403 });

    const moderated = await moderatePersonalCampaign(
      ADMIN_USER,
      { referralId: "ref-1", isPublished: false, moderatedNote: "Narasi tidak sesuai fakta program." },
      {},
      { repo },
    );
    expect(moderated).toEqual({
      ok: true,
      programSlug: "bantuan-pangan",
      code: "BUDI-1234",
    });
    expect(moderateInTx).toHaveBeenCalledTimes(1);
  });

  it("blocks fundraiser from re-publishing an admin-moderated campaign", async () => {
    const updatePersonalCampaignInTx = vi.fn().mockResolvedValue(undefined);
    const blockedRepo = makeRepo({
      findOwnedReferral: async (_id, userId) =>
        userId === FUNDRAISER_USER.id
          ? {
              id: "ref-1",
              code: "BUDI-1234",
              programSlug: "bantuan-pangan",
              fundraiserActive: true,
              isPublished: false,
              moderatedNote: "Narasi menyesatkan",
            }
          : null,
      updatePersonalCampaignInTx,
    });

    const rejected = await updatePersonalCampaign(
      FUNDRAISER_USER.id,
      {
        referralId: "ref-1",
        customTitle: "Judul Baru",
        personalStory: "Cerita revisi",
        personalTarget: "500000",
        isPublished: true,
      },
      {},
      { repo: blockedRepo },
    );
    expect(rejected).toMatchObject({ ok: false, statusCode: 403 });
    expect(updatePersonalCampaignInTx).not.toHaveBeenCalled();

    const revised = await updatePersonalCampaign(
      FUNDRAISER_USER.id,
      {
        referralId: "ref-1",
        customTitle: "Judul Baru",
        personalStory: "Cerita revisi",
        personalTarget: "500000",
        isPublished: false,
      },
      {},
      { repo: blockedRepo },
    );
    expect(revised).toEqual({
      ok: true,
      programSlug: "bantuan-pangan",
      code: "BUDI-1234",
    });
    expect(updatePersonalCampaignInTx).toHaveBeenCalledWith(
      expect.objectContaining({ isPublished: false }),
    );

    const selfUnpublishedRepo = makeRepo({
      findOwnedReferral: async (_id, userId) =>
        userId === FUNDRAISER_USER.id
          ? {
              id: "ref-1",
              code: "BUDI-1234",
              programSlug: "bantuan-pangan",
              fundraiserActive: true,
              isPublished: false,
              moderatedNote: null,
            }
          : null,
    });

    const republished = await updatePersonalCampaign(
      FUNDRAISER_USER.id,
      {
        referralId: "ref-1",
        customTitle: "Judul",
        personalStory: "Cerita",
        personalTarget: "500000",
        isPublished: true,
      },
      {},
      { repo: selfUnpublishedRepo },
    );
    expect(republished).toEqual({
      ok: true,
      programSlug: "bantuan-pangan",
      code: "BUDI-1234",
    });
  });
});
